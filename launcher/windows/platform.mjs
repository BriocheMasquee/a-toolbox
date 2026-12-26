// Operating-system adapter of the portable launcher (Windows, Linux, and macOS for testing): find the Alchemy program,
// know whether it runs and with which options, close it, ask the user, notify, start it with a local debugging port.
// Every call to the system goes through injectable functions so that the command lines can be unit-tested anywhere.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFile, spawn } from "node:child_process";

export function dataDirFor(platform = process.platform, env = process.env, home = os.homedir()) {
  if (env.ATX_DATA_DIR) return env.ATX_DATA_DIR; // (tests, or a custom location)
  if (platform === "win32") return path.win32.join(env.APPDATA || path.win32.join(home, "AppData", "Roaming"), "Alchemy Launcher");
  if (platform === "darwin") return path.join(home, "Library", "Application Support", "Alchemy Launcher");
  return path.join(env.XDG_DATA_HOME || path.join(home, ".local", "share"), "alchemy-launcher");
}

// Places where the Alchemy program usually lives. A "*" stands for one folder or file name part (the newest is used).
export function candidatePaths(platform, env = process.env, home = os.homedir()) {
  if (platform === "win32") {
    const local = env.LOCALAPPDATA || path.win32.join(home, "AppData", "Local");
    const pf = env.ProgramFiles || "C:\\Program Files";
    const pf86 = env["ProgramFiles(x86)"] || "C:\\Program Files (x86)";
    const j = (...a) => path.win32.join(...a);
    return [j(local, "Programs", "Alchemy", "Alchemy.exe"), j(local, "Programs", "alchemy", "Alchemy.exe"), j(local, "Alchemy", "Alchemy.exe"),
      j(local, "Alchemy", "app-*", "Alchemy.exe"), j(pf, "Alchemy", "Alchemy.exe"), j(pf86, "Alchemy", "Alchemy.exe")];
  }
  if (platform === "darwin") return ["/Applications/Alchemy.app/Contents/MacOS/Alchemy", path.join(home, "Applications", "Alchemy.app", "Contents", "MacOS", "Alchemy")];
  return ["/opt/Alchemy/alchemy", "/opt/alchemy/alchemy", "/usr/bin/alchemy", "/usr/local/bin/alchemy", "/snap/bin/alchemy",
    path.join(home, ".local", "bin", "alchemy"), path.join(home, "Applications", "Alchemy*.AppImage"), path.join(home, "Applications", "alchemy*.AppImage")];
}

function expandGlob(p, platform, fsApi) {
  if (!p.includes("*")) return [p];
  const sep = platform === "win32" ? "\\" : "/";
  const pj = platform === "win32" ? path.win32 : path;
  const parts = p.split(sep);
  let bases = [parts[0] === "" ? sep : parts[0] + sep];
  for (let i = platform === "win32" ? 1 : 1; i < parts.length; i++) {
    const seg = parts[i];
    const next = [];
    for (const b of bases) {
      if (!seg.includes("*")) { next.push(pj.join(b, seg)); continue; }
      let names = [];
      try { names = fsApi.readdirSync(b); } catch (_) {}
      const re = new RegExp("^" + seg.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") + "$", "i");
      names.filter((n) => re.test(n)).sort((a, c) => c.localeCompare(a, undefined, { numeric: true })).forEach((n) => next.push(pj.join(b, n)));
    }
    bases = next;
  }
  return bases;
}

export function findAlchemyBin({ platform = process.platform, env = process.env, home = os.homedir(), fsApi = fs, dataDir } = {}) {
  const isFile = (p) => { try { return fsApi.statSync(p).isFile(); } catch (_) { return false; } };
  if (env.ATX_ALCHEMY_BIN && isFile(env.ATX_ALCHEMY_BIN)) return env.ATX_ALCHEMY_BIN;
  const pj = platform === "win32" ? path.win32 : path;
  try {
    const saved = fsApi.readFileSync(pj.join(dataDir || dataDirFor(platform, env, home), "alchemy-path.txt"), "utf8").trim().replace(/^"|"$/g, "");
    if (saved && isFile(saved)) return saved;
  } catch (_) {}
  for (const c of candidatePaths(platform, env, home)) for (const p of expandGlob(c, platform, fsApi)) if (isFile(p)) return p;
  return null;
}

const psQuote = (s) => "'" + String(s).replace(/'/g, "''") + "'";
const hasDebugOption = (cmd) => /--remote-debugging-(port=|pipe)/.test(cmd);
const isMainProcess = (cmd) => !/\s--type=/.test(" " + cmd); // Electron helper processes carry --type=renderer / gpu-process / utility…

function defaultRun(cmd, args, { timeout = 20000 } = {}) {
  return new Promise((resolve) => {
    execFile(cmd, args, { timeout, windowsHide: true, maxBuffer: 8 * 1024 * 1024 }, (err, stdout, stderr) => {
      resolve({ code: err ? (typeof err.code === "number" ? err.code : 1) : 0, stdout: String(stdout || ""), stderr: String(stderr || ""), error: err || null });
    });
  });
}

/** @returns an adapter with: findBin, isRunning, runningWithoutDebug, quit, ask, alert, notify, start */
export function makeAdapter({ platform = process.platform, env = process.env, home = os.homedir(), fsApi = fs, run = defaultRun, spawnFn = spawn, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), log = () => {} } = {}) {
  const dataDir = dataDirFor(platform, env, home);

  const isRunning = async () => {
    if (platform === "win32") {
      const r = await run("tasklist", ["/FI", "IMAGENAME eq Alchemy.exe", "/NH", "/FO", "CSV"]);
      return /"Alchemy\.exe"/i.test(r.stdout);
    }
    const r = await run("pgrep", platform === "darwin" ? ["-x", "Alchemy"] : ["-x", "-i", "alchemy"]);
    return r.code === 0 && r.stdout.trim() !== "";
  };

  // Is there an Alchemy main process that was NOT started with the debugging option (Alchemy restarted by itself after an update)?
  const runningWithoutDebug = async () => {
    let commands = [];
    if (platform === "win32") {
      const r = await run("powershell", ["-NoProfile", "-NonInteractive", "-Command", "Get-CimInstance Win32_Process -Filter \"Name='Alchemy.exe'\" | ForEach-Object { [Console]::Out.WriteLine('CMD:' + ([string]$_.CommandLine)) }"]);
      // One "CMD:" line per process, written straight to the console stream: the normal PowerShell output can wrap long lines, and
      // the end of a helper's command line (without its --type=) would then look like an Alchemy started without the option.
      commands = r.stdout.split(/\r?\n/).filter((l) => l.startsWith("CMD:")).map((l) => l.slice(4).trim()).filter(Boolean);
    } else if (platform === "linux") {
      const r = await run("pgrep", ["-x", "-i", "alchemy"]);
      for (const pid of r.stdout.split(/\s+/).filter(Boolean)) {
        try { commands.push(String(fsApi.readFileSync(`/proc/${pid}/cmdline`, "utf8")).replace(/\0/g, " ").trim()); } catch (_) {}
      }
    } else {
      const r = await run("pgrep", ["-x", "Alchemy"]);
      for (const pid of r.stdout.split(/\s+/).filter(Boolean)) commands.push((await run("ps", ["-p", pid, "-o", "command="])).stdout.trim());
    }
    const found = commands.filter(isMainProcess).find((c) => !hasDebugOption(c));
    if (found) log("Alchemy sans la traduction : " + found.slice(0, 300));
    return !!found;
  };

  // Graceful close (no force), then wait up to 15 s.
  const quit = async () => {
    if (platform === "win32") await run("taskkill", ["/IM", "Alchemy.exe"]);
    else if (platform === "darwin") await run("osascript", ["-e", 'tell application "Alchemy" to quit']);
    else await run("pkill", ["-TERM", "-x", "-i", "alchemy"]);
    for (let i = 0; i < 30; i++) { if (!(await isRunning())) return true; await sleep(500); }
    return !(await isRunning());
  };

  const have = async (cmd) => (await run("sh", ["-c", `command -v ${cmd}`])).code === 0;

  // Yes / No question: true when the user answers yes. When no dialog tool exists the answer is "no" (nothing is closed).
  const ask = async (title, message, yesLabel, noLabel) => {
    if (platform === "win32") {
      const script = `Add-Type -AssemblyName PresentationFramework; $r = [System.Windows.MessageBox]::Show(${psQuote(message)}, ${psQuote(title)}, 'YesNo', 'Question'); if ($r -eq 'Yes') { exit 0 } else { exit 1 }`;
      return (await run("powershell", ["-NoProfile", "-NonInteractive", "-Command", script], { timeout: 330000 })).code === 0;
    }
    if (platform === "darwin") {
      const r = await run("osascript", ["-e", `button returned of (display dialog ${JSON.stringify(message)} with title ${JSON.stringify(title)} buttons {${JSON.stringify(noLabel)}, ${JSON.stringify(yesLabel)}} default button 2 with icon note giving up after 300)`], { timeout: 330000 });
      return r.stdout.trim() === yesLabel;
    }
    if (await have("zenity")) return (await run("zenity", ["--question", "--title", title, "--text", message, "--ok-label", yesLabel, "--cancel-label", noLabel, "--width=420"], { timeout: 330000 })).code === 0;
    if (await have("kdialog")) return (await run("kdialog", ["--title", title, "--yes-label", yesLabel, "--no-label", noLabel, "--yesno", message], { timeout: 330000 })).code === 0;
    log("aucun outil de dialogue (zenity, kdialog) : réponse « non » par défaut");
    return false;
  };

  const alert = async (title, message) => {
    if (platform === "win32") await run("powershell", ["-NoProfile", "-NonInteractive", "-Command", `Add-Type -AssemblyName PresentationFramework; [void][System.Windows.MessageBox]::Show(${psQuote(message)}, ${psQuote(title)}, 'OK', 'Warning')`]);
    else if (platform === "darwin") await run("osascript", ["-e", `display dialog ${JSON.stringify(message)} with title ${JSON.stringify(title)} buttons {"OK"} default button 1 with icon caution`]);
    else if (await have("zenity")) await run("zenity", ["--warning", "--title", title, "--text", message, "--width=420"]);
    else if (await have("kdialog")) await run("kdialog", ["--title", title, "--sorry", message]);
    else log("ALERTE : " + message);
  };

  const notify = async (title, message) => {
    if (platform === "win32") {
      await run("powershell", ["-NoProfile", "-NonInteractive", "-Command", `Add-Type -AssemblyName System.Windows.Forms; $n = New-Object System.Windows.Forms.NotifyIcon; $n.Icon = [System.Drawing.SystemIcons]::Information; $n.Visible = $true; $n.ShowBalloonTip(5000, ${psQuote(title)}, ${psQuote(message)}, 'Info'); Start-Sleep -Seconds 6; $n.Dispose()`]);
    } else if (platform === "darwin") await run("osascript", ["-e", `display notification ${JSON.stringify(message)} with title ${JSON.stringify(title)}`]);
    else if (await have("notify-send")) await run("notify-send", [title, message]);
  };

  // Starts Alchemy with a local debugging port and lets it live on its own.
  const start = (bin, port) => new Promise((resolve, reject) => {
    const child = spawnFn(bin, [`--remote-debugging-port=${port}`], { detached: true, stdio: "ignore" });
    child.once("error", reject);
    child.once("spawn", () => { try { child.unref(); } catch (_) {} resolve(); });
  });

  return {
    platform, dataDir,
    findBin: () => findAlchemyBin({ platform, env, home, fsApi, dataDir }),
    isRunning, runningWithoutDebug, quit, ask, alert, notify, start
  };
}
