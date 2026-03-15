import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  applyWorkflowTemplate,
  buildWorkflowVariables,
  clientRoot,
  ensureDir,
  jobId,
  loadRenderMetadata,
  loadStylePreset,
  loadWorkflowTemplate,
  normalizePath,
  parseArgs,
  processedRenderPath,
  rawRenderPath,
  renderDirectory,
  renderHistoryPath,
  renderedWorkflowPath,
  saveJob,
  saveRenderMetadata,
  selectJobs,
  writeJson
} from "./art-pipeline.mjs";
import { applyChromaKey, readPngFile, writePngFile } from "./png-rgba.mjs";

let args;
let serverUrl;
let stylePreset;
let workflowTemplate;

export async function main(argv = process.argv.slice(2)) {
  args = parseArgs(argv);
  const force = Boolean(args.force);
  const entityId = args.entity;
  serverUrl = new URL(args.server ?? process.env.COMFYUI_SERVER ?? "http://127.0.0.1:8188");
  stylePreset = loadStylePreset();
  workflowTemplate = loadWorkflowTemplate();

  if (!args.all && !entityId) {
    throw new Error('art:render requires either "--all" or "--entity <id>".');
  }

  const jobs = selectJobs({
    entityId
  });

  if (jobs.length === 0) {
    throw new Error("No prepared art jobs were found. Run art:prepare first.");
  }

  const tracker = await createWebSocketTracker(serverUrl);
  let renderedCount = 0;
  let skippedCount = 0;

  try {
    for (const job of jobs) {
      const metadata = loadRenderMetadata(job);
      const processedFile = processedRenderPath(job);

      if (!force && job.status === "published") {
        skippedCount += 1;
        continue;
      }

      if (!force && metadata?.status === "rendered" && fs.existsSync(processedFile)) {
        skippedCount += 1;
        continue;
      }

      await renderJob(job, tracker);
      renderedCount += 1;
    }
  } finally {
    tracker?.close();
  }

  console.log(
    [
      `Art render complete against ${serverUrl.origin}.`,
      `rendered=${renderedCount}`,
      `skipped=${skippedCount}`,
      `websocket=${tracker ? "connected" : "polling_only"}`
    ].join(" ")
  );
}

async function renderJob(job, trackerInstance) {
  ensureDir(renderDirectory(job));

  const submittedAt = new Date().toISOString();
  const variables = buildWorkflowVariables(job, stylePreset, {
    checkpoint: args.checkpoint
  });
  const prompt = applyWorkflowTemplate(workflowTemplate, variables);
  const workflowRecord = {
    workflowVersion: stylePreset.workflowVersion,
    clientId: trackerInstance?.clientId ?? null,
    variables,
    prompt
  };

  writeJson(renderedWorkflowPath(job), workflowRecord);

  saveJob({
    ...job,
    status: "submitted"
  });
  saveRenderMetadata(job, {
    status: "submitted",
    submittedAt,
    workflowFile: relativeToClient(renderedWorkflowPath(job))
  });

  const promptResponse = await postJson(serverUrl, "/prompt", {
    client_id: trackerInstance?.clientId ?? crypto.randomUUID(),
    prompt
  });
  const promptId = String(promptResponse.prompt_id);
  const waitResult = await waitForPromptCompletion(serverUrl, promptId, trackerInstance);
  const history = waitResult.history;
  const image = pickOutputImage(history, promptId);

  if (!image) {
    throw new Error(`ComfyUI prompt ${promptId} completed without an output image.`);
  }

  writeJson(renderHistoryPath(job), history);

  const imageBuffer = await downloadImage(serverUrl, image);
  fs.writeFileSync(rawRenderPath(job), imageBuffer);

  const processedImage = applyChromaKey(readPngFile(rawRenderPath(job)), {
    keyColor: stylePreset.alphaProcessing.keyColor,
    tolerance: stylePreset.alphaProcessing.tolerance,
    featherTolerance: stylePreset.alphaProcessing.featherTolerance
  });
  writePngFile(processedRenderPath(job), processedImage);

  saveRenderMetadata(job, {
    status: "rendered",
    submittedAt,
    completedAt: new Date().toISOString(),
    promptId,
    receivedProgress: waitResult.receivedProgress,
    output: image,
    rawFile: relativeToClient(rawRenderPath(job)),
    processedFile: relativeToClient(processedRenderPath(job)),
    historyFile: relativeToClient(renderHistoryPath(job)),
    workflowFile: relativeToClient(renderedWorkflowPath(job))
  });
  saveJob({
    ...job,
    status: "rendered"
  });

  console.log(
    `RENDERED ${jobId(job)} prompt=${promptId} progress=${waitResult.receivedProgress}`
  );
}

async function waitForPromptCompletion(baseUrl, promptId, trackerInstance) {
  const timeoutMs = Number(args.timeoutMs ?? stylePreset.rendering.timeoutMs);
  const pollIntervalMs = Number(args.pollMs ?? stylePreset.rendering.pollIntervalMs);
  const deadline = Date.now() + timeoutMs;
  let lastHistory = null;

  trackerInstance?.begin(promptId);

  while (Date.now() < deadline) {
    const snapshot = trackerInstance?.snapshot(promptId);
    if (snapshot?.error) {
      throw new Error(snapshot.error);
    }

    const history = await getJson(baseUrl, `/history/${promptId}`);
    lastHistory = history;

    if (historyHasRenderableOutput(history, promptId)) {
      return {
        receivedProgress: snapshot?.receivedProgress ?? false,
        history
      };
    }

    if (snapshot?.completed) {
      return {
        receivedProgress: snapshot.receivedProgress,
        history
      };
    }

    await delay(pollIntervalMs);
  }

  throw new Error(
    `Timed out waiting for ComfyUI prompt ${promptId}. Last history snapshot: ${JSON.stringify(lastHistory)}`
  );
}

function historyHasRenderableOutput(history, promptId) {
  const entry = extractHistoryEntry(history, promptId);
  if (!entry?.outputs) {
    return false;
  }

  return Object.values(entry.outputs).some(
    (output) => Array.isArray(output.images) && output.images.length > 0
  );
}

function pickOutputImage(history, promptId) {
  const entry = extractHistoryEntry(history, promptId);
  const outputs = entry?.outputs ?? {};

  for (const output of Object.values(outputs)) {
    if (Array.isArray(output.images) && output.images.length > 0) {
      return output.images[0];
    }
  }

  return null;
}

function extractHistoryEntry(history, promptId) {
  return history?.[promptId] ?? Object.values(history ?? {})[0] ?? null;
}

async function downloadImage(baseUrl, image) {
  const url = new URL("/view", baseUrl);
  url.searchParams.set("filename", image.filename);
  url.searchParams.set("subfolder", image.subfolder ?? "");
  url.searchParams.set("type", image.type ?? "output");

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to download rendered image: ${response.status} ${response.statusText}`);
  }

  return Buffer.from(await response.arrayBuffer());
}

async function postJson(baseUrl, route, body) {
  const response = await fetch(new URL(route, baseUrl), {
    method: "POST",
    headers: {
      "content-type": "application/json"
    },
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    throw new Error(`ComfyUI POST ${route} failed: ${response.status} ${response.statusText}`);
  }

  return response.json();
}

async function getJson(baseUrl, route) {
  const response = await fetch(new URL(route, baseUrl));

  if (!response.ok) {
    throw new Error(`ComfyUI GET ${route} failed: ${response.status} ${response.statusText}`);
  }

  return response.json();
}

async function createWebSocketTracker(baseUrl) {
  if (typeof WebSocket !== "function") {
    return null;
  }

  const clientId = crypto.randomUUID();
  const socketUrl = new URL("/ws", baseUrl);
  socketUrl.protocol = socketUrl.protocol === "https:" ? "wss:" : "ws:";
  socketUrl.searchParams.set("clientId", clientId);

  return await new Promise((resolve) => {
    const socket = new WebSocket(socketUrl);
    const promptStates = new Map();
    let settled = false;
    let currentPromptId = null;

    const settle = (value) => {
      if (settled) {
        return;
      }
      settled = true;
      resolve(value);
    };

    socket.addEventListener("open", () => {
      settle({
        clientId,
        begin(promptId) {
          currentPromptId = promptId;
          ensurePromptState(promptId);
        },
        snapshot(promptId) {
          return promptStates.get(promptId) ?? {
            receivedProgress: false,
            completed: false,
            error: null
          };
        },
        close() {
          socket.close();
        }
      });
    });

    socket.addEventListener("error", () => {
      settle(null);
    });

    socket.addEventListener("message", (event) => {
      if (typeof event.data !== "string") {
        return;
      }

      let payload;
      try {
        payload = JSON.parse(event.data);
      } catch {
        return;
      }

      const type = payload.type;
      const data = payload.data ?? {};
      const promptId = data.prompt_id ? String(data.prompt_id) : currentPromptId;

      if (!promptId) {
        return;
      }

      const state = ensurePromptState(promptId);

      if (["status", "progress", "executing", "executed", "execution_cached"].includes(type)) {
        state.receivedProgress = true;
      }

      if (type === "executing" && data.node == null) {
        state.completed = true;
      }

      if (type === "execution_error") {
        state.error = data.exception_message ?? data.error ?? "ComfyUI execution error.";
      }
    });

    setTimeout(() => settle(null), 1500);

    function ensurePromptState(promptId) {
      if (!promptStates.has(promptId)) {
        promptStates.set(promptId, {
          receivedProgress: false,
          completed: false,
          error: null
        });
      }

      return promptStates.get(promptId);
    }
  });
}

function delay(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function relativeToClient(targetPath) {
  return normalizePath(path.relative(clientRoot, targetPath));
}

const isEntrypoint =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntrypoint) {
  await main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
