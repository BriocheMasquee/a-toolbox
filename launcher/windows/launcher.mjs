#!/usr/bin/env node
// Portable A-Translator launcher for Windows and Linux (Node.js 22 or newer): starts the Alchemy desktop app with a local
// debugging port and injects the translator, exactly like the macOS "Alchemy Launcher.app".
//
//   node launcher.mjs [--dry-run]      --dry-run : only say what would be done
//
// Log: <data folder>/launcher.log (Windows %APPDATA%\Alchemy Launcher, Linux ~/.local/share/alchemy-launcher).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { makeAdapter } from "./platform.mjs";
import { runLauncher } from "./flow.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const dry = process.argv.includes("--dry-run");

if (typeof WebSocket !== "function") {
  console.error("Node.js 22 ou plus récent est requis (https://nodejs.org).");
  process.exit(1);
}

const logFile = dry ? null : (() => {
  const a = makeAdapter();
  try { fs.mkdirSync(a.dataDir, { recursive: true }); } catch (_) {}
  return path.join(a.dataDir, "launcher.log");
})();
const log = (m) => {
  const line = `[${new Date().toISOString().replace("T", " ").slice(0, 19)}] ${m}`;
  console.log(line);
  if (logFile) { try { fs.appendFileSync(logFile, line + "\n"); } catch (_) {} }
};

const a = makeAdapter({ log });
if (dry) {
  const bin = a.findBin();
  log(`dry-run : système=${a.platform}, Node ${process.version}, dossier de données=${a.dataDir}`);
  log(bin ? `Alchemy trouvé : ${bin}` : "Alchemy introuvable (voir alchemy-path.txt / ATX_ALCHEMY_BIN)");
  log("script : " + path.join(here, "a-translator.user.js") + (fs.existsSync(path.join(here, "a-translator.user.js")) ? " (présent)" : " (ABSENT)"));
  process.exit(bin ? 0 : 1);
}

const runInjector = (port) => new Promise((resolve) => {
  const child = spawn(process.execPath, [path.join(here, "inject.mjs"), String(port), path.join(here, "a-translator.user.js")], { stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
  const forward = (d) => String(d).split(/\r?\n/).filter(Boolean).forEach((l) => log(l));
  child.stdout.on("data", forward);
  child.stderr.on("data", forward);
  child.on("exit", (code) => resolve(code));
  child.on("error", (e) => { log("injecteur : " + e.message); resolve(1); });
});

log("=== démarrage ===");
const code = await runLauncher({ a, runInjector, log });
process.exit(code);
