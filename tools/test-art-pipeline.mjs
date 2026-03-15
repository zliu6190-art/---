import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { encodePng, readPngFile } from "./png-rgba.mjs";

const repoRoot = path.resolve(import.meta.dirname, "..");
const sourceClientRoot = path.join(repoRoot, "client");
const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "art-pipeline-"));
const tempClientRoot = path.join(tempRoot, "client");

try {
  createFixtureClient();
  process.env.ART_PIPELINE_CLIENT_ROOT = tempClientRoot;

  const prepareModule = await loadToolModule("art-prepare.mjs", "prepare");
  await prepareModule.main(["--scope", "all"]);
  assert.equal(countJobFiles(), 40, "Expected 40 generated art jobs.");

  const server = await createFakeComfyServer();

  try {
    const renderModule = await loadToolModule("art-render.mjs", "render");
    await renderModule.main([
      "--entity",
      "ranger",
      "--server",
      server.origin,
      "--checkpoint",
      "test-checkpoint.safetensors"
    ]);

    const processedImage = readPngFile(
      path.join(
        tempClientRoot,
        "art",
        "renders",
        "characters",
        "ranger",
        "candidate-01",
        "processed.png"
      )
    );
    assert.equal(processedImage.pixels[3], 0, "Expected chroma key to clear the image border.");

    const publishModule = await loadToolModule("art-publish.mjs", "publish");
    await publishModule.main(["--approve", "ranger:1"]);

    await publishModule.main(["--approve", "ranger:1"]);

    const manifest = JSON.parse(
      fs.readFileSync(
        path.join(tempClientRoot, "art", "manifests", "generated-assets.json"),
        "utf8"
      )
    );
    const manifestEntry = manifest.entries.find((entry) => entry.entityId === "ranger");
    assert.ok(manifestEntry, "Expected a manifest entry for ranger.");
    assert.equal(manifestEntry.sourceJobId, "characters:ranger:candidate-01");
    assert.equal(
      manifestEntry.approvedFile,
      "assets/sprites/generated/characters/ranger.png"
    );

    const renderMetadata = JSON.parse(
      fs.readFileSync(
        path.join(
          tempClientRoot,
          "art",
          "renders",
          "characters",
          "ranger",
          "candidate-01",
          "render.json"
        ),
        "utf8"
      )
    );
    assert.equal(renderMetadata.receivedProgress, true);
  } finally {
    await server.close();
  }

  console.log("Art pipeline smoke test passed.");
} finally {
  fs.rmSync(tempRoot, { recursive: true, force: true });
}

function createFixtureClient() {
  copyFile("src/config/characters.json");
  copyFile("src/config/monsters.json");
  copyFile("art/style-presets/dark-cartoon-2d-v1.json");
  copyFile("art/workflows/comfyui-dark-cartoon-2d-v1.json");
  copyFile("art/manifests/generated-assets.json");
}

function copyFile(relativePath) {
  const source = path.join(sourceClientRoot, relativePath);
  const destination = path.join(tempClientRoot, relativePath);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.copyFileSync(source, destination);
}

function countJobFiles() {
  const jobsRoot = path.join(tempClientRoot, "art", "jobs");
  let count = 0;

  for (const entityType of fs.readdirSync(jobsRoot, { withFileTypes: true })) {
    if (!entityType.isDirectory()) {
      continue;
    }

    for (const entityId of fs.readdirSync(path.join(jobsRoot, entityType.name), { withFileTypes: true })) {
      if (!entityId.isDirectory()) {
        continue;
      }

      count += fs
        .readdirSync(path.join(jobsRoot, entityType.name, entityId.name))
        .filter((entry) => entry.endsWith(".json")).length;
    }
  }

  return count;
}

async function loadToolModule(scriptName, cacheKey) {
  const moduleUrl = `${pathToFileURL(path.join(repoRoot, "tools", scriptName)).href}?test=${cacheKey}-${Date.now()}`;
  return await import(moduleUrl);
}

async function createFakeComfyServer() {
  const promptHistory = new Map();
  const imageBuffer = buildFixtureImage();
  const sockets = new Set();
  let promptCount = 0;

  const server = http.createServer(async (request, response) => {
    const url = new URL(request.url, "http://127.0.0.1");

    if (request.method === "POST" && url.pathname === "/prompt") {
      const body = await readBody(request);
      const payload = JSON.parse(body);
      const promptId = `fake-${++promptCount}`;

      promptHistory.set(promptId, {});

      response.setHeader("content-type", "application/json");
      response.end(
        JSON.stringify({
          prompt_id: promptId,
          number: promptCount,
          client_id: payload.client_id,
          node_errors: {}
        })
      );

      setTimeout(() => {
        broadcastJson(sockets, {
          type: "executing",
          data: {
            prompt_id: promptId,
            node: "8"
          }
        });
      }, 20);

      setTimeout(() => {
        promptHistory.set(promptId, {
          outputs: {
            "10": {
              images: [
                {
                  filename: `${promptId}.png`,
                  subfolder: "art/test",
                  type: "output"
                }
              ]
            }
          }
        });
        broadcastJson(sockets, {
          type: "executing",
          data: {
            prompt_id: promptId,
            node: null
          }
        });
      }, 80);

      return;
    }

    if (request.method === "GET" && url.pathname.startsWith("/history/")) {
      const promptId = url.pathname.split("/").at(-1);
      response.setHeader("content-type", "application/json");
      response.end(
        JSON.stringify({
          [promptId]: promptHistory.get(promptId) ?? {}
        })
      );
      return;
    }

    if (request.method === "GET" && url.pathname === "/view") {
      response.setHeader("content-type", "image/png");
      response.end(imageBuffer);
      return;
    }

    response.statusCode = 404;
    response.end("Not Found");
  });

  server.on("upgrade", (request, socket) => {
    const key = request.headers["sec-websocket-key"];
    if (!key) {
      socket.destroy();
      return;
    }

    const accept = crypto
      .createHash("sha1")
      .update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`)
      .digest("base64");

    socket.write(
      [
        "HTTP/1.1 101 Switching Protocols",
        "Upgrade: websocket",
        "Connection: Upgrade",
        `Sec-WebSocket-Accept: ${accept}`,
        "\r\n"
      ].join("\r\n")
    );

    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
    socket.on("end", () => sockets.delete(socket));
    socket.on("error", () => sockets.delete(socket));
  });

  await new Promise((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });

  const address = server.address();
  const origin = `http://127.0.0.1:${address.port}`;

  return {
    origin,
    async close() {
      for (const socket of sockets) {
        socket.destroy();
      }

      await new Promise((resolve) => server.close(resolve));
    }
  };
}

function buildFixtureImage() {
  const width = 8;
  const height = 8;
  const pixels = new Uint8Array(width * height * 4);

  for (let index = 0; index < width * height; index += 1) {
    const offset = index * 4;
    pixels[offset] = 32;
    pixels[offset + 1] = 252;
    pixels[offset + 2] = 32;
    pixels[offset + 3] = 255;
  }

  for (let y = 2; y <= 5; y += 1) {
    for (let x = 2; x <= 5; x += 1) {
      const offset = (y * width + x) * 4;
      pixels[offset] = 210;
      pixels[offset + 1] = 48;
      pixels[offset + 2] = 48;
      pixels[offset + 3] = 255;
    }
  }

  return encodePng({ width, height, pixels });
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    request.on("data", (chunk) => chunks.push(chunk));
    request.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    request.on("error", reject);
  });
}

function broadcastJson(sockets, payload) {
  const message = Buffer.from(JSON.stringify(payload), "utf8");
  const header =
    message.length < 126
      ? Buffer.from([0x81, message.length])
      : Buffer.from([0x81, 126, (message.length >> 8) & 0xff, message.length & 0xff]);
  const frame = Buffer.concat([header, message]);

  for (const socket of sockets) {
    socket.write(frame);
  }
}
