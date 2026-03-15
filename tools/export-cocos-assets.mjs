import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const clientRoot = path.join(root, "client");
const srcRoot = path.join(clientRoot, "src");
const assetsScriptsRoot = path.join(clientRoot, "assets", "scripts", "runtime");
const assetsScriptsConfigRoot = path.join(assetsScriptsRoot, "config");
const assetsConfigRoot = path.join(clientRoot, "assets", "resources", "config");

const sourceFolders = ["cocos", "core", "lib", "services", "types"];

fs.rmSync(assetsScriptsRoot, { recursive: true, force: true });
fs.mkdirSync(assetsScriptsRoot, { recursive: true });
fs.mkdirSync(assetsScriptsConfigRoot, { recursive: true });
fs.mkdirSync(assetsConfigRoot, { recursive: true });

for (const folder of sourceFolders) {
  copyDirectory(path.join(srcRoot, folder), path.join(assetsScriptsRoot, folder));
}

fs.rmSync(path.join(assetsScriptsRoot, "types", "cc.d.ts"), { force: true });

for (const file of fs.readdirSync(path.join(srcRoot, "config"))) {
  if (file.endsWith(".json")) {
    fs.copyFileSync(
      path.join(srcRoot, "config", file),
      path.join(assetsConfigRoot, file)
    );
    fs.copyFileSync(
      path.join(srcRoot, "config", file),
      path.join(assetsScriptsConfigRoot, file)
    );
  }
}

console.log("Exported Cocos-ready assets to client/assets.");

function copyDirectory(source, destination) {
  fs.mkdirSync(destination, { recursive: true });
  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    const sourcePath = path.join(source, entry.name);
    const destinationPath = path.join(destination, entry.name);
    if (entry.isDirectory()) {
      copyDirectory(sourcePath, destinationPath);
    } else {
      if (entry.name === "cc.d.ts") {
        continue;
      }

      if (entry.name.endsWith(".ts") || entry.name.endsWith(".d.ts")) {
        const sourceText = fs.readFileSync(sourcePath, "utf8");
        fs.writeFileSync(destinationPath, transformForCocos(sourceText), "utf8");
        continue;
      }

      fs.copyFileSync(sourcePath, destinationPath);
    }
  }
}

function transformForCocos(sourceText) {
  return sourceText
    .replace(/(from\s+["'](?:\.\.?\/[^"']+))\.js(["'])/g, "$1$2")
    .replace(/\s+with\s+\{\s*type:\s*["']json["']\s*\}/g, "");
}
