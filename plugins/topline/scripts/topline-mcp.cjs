const { spawn } = require("node:child_process");
const args = ["-y","@topline-build/harness-mcp@0.9.53"];
let installed = null;
{
  const fs = require("node:fs"), path = require("node:path"), os = require("node:os");
  const pkg = "@topline-build/harness-mcp", floor = "0.9.44", maxAge = 21600000, retry = 21600000;
  const plain = value => typeof value === "string" && /^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(value);
  const below = (a, b) => { const x = a.split(".").map(Number), y = b.split(".").map(Number); for (let i = 0; i < 3; i += 1) if (x[i] !== y[i]) return x[i] < y[i]; return false; };
  const baked = String(args[args.length - 1]).slice(pkg.length + 1);
  const home = path.join(os.homedir(), ".topline"), helpers = path.join(home, "helpers");
  const file = path.join(home, "helper-version.json");
  let cached = null;
  try { cached = JSON.parse(fs.readFileSync(file, "utf8")); } catch {}
  const age = cached ? Date.now() - Date.parse(String(cached.checkedAt || "")) : NaN;
  const fresh = age >= 0 && age < maxAge;
  const usable = cached && plain(cached.version) && !below(cached.version, floor) ? cached.version : null;
  if (plain(baked)) {
    const target = usable && (fresh || !below(usable, baked)) ? usable : baked;
    args[args.length - 1] = pkg + "@" + target;
    const ready = version => {
      try {
        const folder = path.join(helpers, version), mark = JSON.parse(fs.readFileSync(path.join(folder, "ready.json"), "utf8"));
        const cli = path.resolve(folder, String(mark.cli || ""));
        const inside = path.relative(folder, cli);
        return mark.version === version && inside && !inside.startsWith("..") && !path.isAbsolute(inside) && fs.statSync(cli).isFile() ? cli : null;
      } catch { return null; }
    };
    let names = [];
    try { names = fs.readdirSync(helpers).filter(name => plain(name) && !below(name, floor) && !below(target, name)); } catch {}
    names.sort((a, b) => below(a, b) ? 1 : below(b, a) ? -1 : 0);
    for (const version of names) { const cli = ready(version); if (cli) { installed = { version, cli }; break; } }
    if (installed) { try { fs.writeFileSync(path.join(helpers, installed.version, "last-used"), new Date().toISOString() + "\n"); } catch {} }
    let failedRecently = false;
    try { failedRecently = Date.now() - fs.statSync(path.join(helpers, target + ".failed")).mtimeMs < retry; } catch {}
    if (!fresh || (installed?.version !== target && !failedRecently)) {
      try {
        fs.mkdirSync(home, { recursive: true });
        const job = JSON.stringify({ pkg, floor, home, target, check: !fresh, keep: [installed?.version, target].filter(Boolean) });
        const worker = spawn(process.execPath, ["-e", "const fs = require(\"node:fs\"), path = require(\"node:path\"), { spawnSync } = require(\"node:child_process\");\nconst job = JSON.parse(process.argv[process.argv.length - 1]);\nconst retry = 21600000, keepFor = 604800000, staleLock = 15 * 60 * 1000;\nconst plain = value => typeof value === \"string\" && /^\\d{1,4}\\.\\d{1,4}\\.\\d{1,4}$/.test(value);\nconst below = (a, b) => { const x = a.split(\".\").map(Number), y = b.split(\".\").map(Number); for (let i = 0; i < 3; i += 1) if (x[i] !== y[i]) return x[i] < y[i]; return false; };\nconst helpers = path.join(job.home, \"helpers\");\nconst npm = (argv, cwd, timeout) => spawnSync(process.platform === \"win32\" ? \"cmd.exe\" : \"npm\", process.platform === \"win32\" ? [\"/d\", \"/s\", \"/c\", \"npm\", ...argv] : argv,\n  { cwd, timeout, encoding: \"utf8\", windowsHide: true, stdio: [\"ignore\", \"pipe\", \"ignore\"], env: process.env });\nconst unique = () => process.pid + \"-\" + Math.random().toString(36).slice(2);\nlet want = job.target;\nif (job.check) {\n  const view = npm([\"view\", job.pkg + \"@latest\", \"version\"], job.home, 30000);\n  const version = String(view.stdout || \"\").trim();\n  if (view.status === 0 && plain(version) && !below(version, job.floor)) {\n    const file = path.join(job.home, \"helper-version.json\"), temp = file + \".\" + unique() + \".tmp\";\n    try { fs.writeFileSync(temp, JSON.stringify({ version, checkedAt: new Date().toISOString() }) + \"\\n\"); fs.renameSync(temp, file); }\n    catch { try { fs.rmSync(temp, { force: true }); } catch {} }\n    want = version;\n  }\n}\nconst isReady = version => { try { const mark = JSON.parse(fs.readFileSync(path.join(helpers, version, \"ready.json\"), \"utf8\")); return mark.version === version && fs.statSync(path.resolve(helpers, version, String(mark.cli || \"\"))).isFile(); } catch { return false; } };\nconst prepare = () => {\n  if (!plain(want) || below(want, job.floor) || isReady(want)) return;\n  fs.mkdirSync(helpers, { recursive: true });\n  const failed = path.join(helpers, want + \".failed\"), lock = path.join(helpers, want + \".lock\");\n  try { if (Date.now() - fs.statSync(failed).mtimeMs < retry) return; } catch {}\n  const take = () => { try { fs.closeSync(fs.openSync(lock, \"wx\")); return true; } catch { return false; } };\n  if (!take()) {\n    try {\n      if (Date.now() - fs.statSync(lock).mtimeMs < staleLock) return;\n      const aside = lock + \".\" + unique();\n      fs.renameSync(lock, aside);\n      if (Date.now() - fs.statSync(aside).mtimeMs < staleLock) { try { fs.renameSync(aside, lock); } catch {} return; }\n      fs.rmSync(aside, { force: true });\n    } catch { return; }\n    if (!take()) return;\n  }\n  const folder = path.join(helpers, want);\n  let ok = false;\n  try {\n    fs.rmSync(folder, { recursive: true, force: true });\n    fs.mkdirSync(folder, { recursive: true });\n    fs.writeFileSync(path.join(folder, \"package.json\"), \"{\\\"private\\\":true}\\n\");\n    const install = npm([\"install\", \"--prefix\", \".\", \"--no-save\", \"--no-package-lock\", \"--no-audit\", \"--no-fund\", \"--omit=dev\", \"--ignore-scripts\", \"--loglevel=error\", job.pkg + \"@\" + want], folder, 10 * 60 * 1000);\n    if (install.status === 0) {\n      const own = path.join(\"node_modules\", ...job.pkg.split(\"/\"));\n      const manifest = JSON.parse(fs.readFileSync(path.join(folder, own, \"package.json\"), \"utf8\"));\n      const bin = typeof manifest.bin === \"string\" ? manifest.bin : Object.values(manifest.bin || {})[0];\n      const cli = typeof bin === \"string\" ? path.join(own, bin) : \"\";\n      try { const now = new Date(); fs.utimesSync(lock, now, now); } catch {}\n      const said = cli && manifest.version === want ? spawnSync(process.execPath, [path.join(folder, cli), \"--version\"], { cwd: folder, timeout: 30000, encoding: \"utf8\", windowsHide: true, stdio: [\"ignore\", \"pipe\", \"ignore\"] }) : null;\n      if (said && said.status === 0 && String(said.stdout || \"\").trim() === want) {\n        const temp = path.join(folder, \"ready.json.\" + unique() + \".tmp\");\n        fs.writeFileSync(temp, JSON.stringify({ version: want, cli, readyAt: new Date().toISOString() }) + \"\\n\");\n        fs.renameSync(temp, path.join(folder, \"ready.json\"));\n        ok = true;\n      }\n    }\n  } catch {}\n  try {\n    if (ok) fs.rmSync(failed, { force: true });\n    else { fs.writeFileSync(failed, new Date().toISOString() + \"\\n\"); fs.rmSync(folder, { recursive: true, force: true }); }\n  } catch {}\n  try { fs.rmSync(lock, { force: true }); } catch {}\n};\ntry { prepare(); } catch {}\ntry {\n  const keep = new Set([...job.keep, want]);\n  for (const name of fs.readdirSync(helpers)) {\n    const folder = path.join(helpers, name);\n    if (name.startsWith(\".trash-\")) { try { fs.rmSync(folder, { recursive: true, force: true }); } catch {} continue; }\n    if (!plain(name) || keep.has(name)) continue;\n    let used = 0;\n    for (const mark of [\"last-used\", \"ready.json\", \"package.json\"]) { try { used = Math.max(used, fs.statSync(path.join(folder, mark)).mtimeMs); } catch {} }\n    if (!used || Date.now() - used < keepFor || fs.existsSync(path.join(helpers, name + \".lock\"))) continue;\n    try {\n      fs.rmSync(path.join(folder, \"ready.json\"), { force: true });\n      const trash = path.join(helpers, \".trash-\" + name + \"-\" + unique());\n      fs.renameSync(folder, trash);\n      fs.rmSync(trash, { recursive: true, force: true });\n    } catch {}\n  }\n} catch {}", job], { detached: true, stdio: "ignore", windowsHide: true, cwd: home, env: process.env });
        worker.on("error", () => {});
        worker.unref();
      } catch {}
    }
  }
}
const env = { ...process.env, TOPLINE_WORKSPACE_ROOT: process.env.TOPLINE_WORKSPACE_ROOT || process.env.CLAUDE_PROJECT_DIR || process.cwd() };
const address = String(env.TOPLINE_API_URL || "").trim();
try { if (address) env.TOPLINE_API_URL = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(address) ? address : `https://${address}`).origin; } catch {}
{
  const fs = require("node:fs"), path = require("node:path"), os = require("node:os");
  const missedAfter = 120000, reportsFrom = "0.9.52";
  const version = installed ? installed.version : String(args[args.length - 1]).replace(/^.*@/, "");
  const below = (a, b) => { const x = a.split(".").map(Number), y = b.split(".").map(Number); for (let i = 0; i < 3; i += 1) if (x[i] !== y[i]) return x[i] < y[i]; return false; };
  if (/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(version) && !below(version, reportsFrom)) {
    try {
      const dir = path.join(os.homedir(), ".topline", "launcher-starts");
      fs.mkdirSync(dir, { recursive: true });
      const now = Date.now();
      let missed = 0;
      for (const name of fs.readdirSync(dir)) {
        const at = /^(\d{13})-\d+\.json$/.exec(name);
        if (!at || now - Number(at[1]) < missedAfter) continue;
        try { fs.unlinkSync(path.join(dir, name)); missed += 1; } catch {}
      }
      const record = path.join(dir, now + "-" + process.pid + ".json");
      const how = installed ? "installed" : "npx";
      fs.writeFileSync(record, JSON.stringify({ path: how, version }) + "\n");
      Object.assign(env, { TOPLINE_LAUNCHER_START: record, TOPLINE_LAUNCHER_STARTED_AT: String(now), TOPLINE_LAUNCHER_PATH: how, TOPLINE_LAUNCHER_MISSED: String(missed) });
    } catch {}
  }
}
const child = installed ? spawn(process.execPath, [installed.cli], { stdio: "inherit", windowsHide: true, env })
  : process.platform === "win32"
  ? spawn("cmd.exe", ["/d", "/s", "/c", "npx", ...args], { stdio: "inherit", windowsHide: true, env })
  : spawn("npx", args, { stdio: "inherit", env });
child.on("error", () => { process.stderr.write("Could not start Topline. Install Node.js and npm.\n"); process.exit(1); });
child.on("exit", code => process.exit(code ?? 1));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
