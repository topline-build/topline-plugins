const { spawn } = require("node:child_process");
const args = ["-y","@topline-build/harness-mcp@0.9.44"];
{
  const fs = require("node:fs"), path = require("node:path"), os = require("node:os");
  const pkg = "@topline-build/harness-mcp", floor = "0.9.44", maxAge = 21600000;
  const plain = value => typeof value === "string" && /^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(value);
  const below = (a, b) => { const x = a.split(".").map(Number), y = b.split(".").map(Number); for (let i = 0; i < 3; i += 1) if (x[i] !== y[i]) return x[i] < y[i]; return false; };
  const baked = String(args[args.length - 1]).slice(pkg.length + 1);
  const file = path.join(os.homedir(), ".topline", "helper-version.json");
  let cached = null;
  try { cached = JSON.parse(fs.readFileSync(file, "utf8")); } catch {}
  const age = cached ? Date.now() - Date.parse(String(cached.checkedAt || "")) : NaN;
  const fresh = age >= 0 && age < maxAge;
  const usable = cached && plain(cached.version) && !below(cached.version, floor) ? cached.version : null;
  if (usable && plain(baked) && (fresh || !below(usable, baked))) args[args.length - 1] = pkg + "@" + usable;
  if (!fresh && plain(baked)) {
    try {
      const opts = { stdio: ["ignore", "pipe", "ignore"], windowsHide: true, env: process.env };
      const view = ["view", pkg + "@latest", "version"];
      const check = process.platform === "win32" ? spawn("cmd.exe", ["/d", "/s", "/c", "npm", ...view], opts) : spawn("npm", view, opts);
      let out = "";
      const stop = setTimeout(() => { try { check.kill(); } catch {} }, 30000);
      stop.unref();
      check.on("error", () => {});
      check.stdout.on("data", chunk => { out += chunk; });
      check.on("close", code => {
        clearTimeout(stop);
        const version = out.trim();
        if (code !== 0 || !plain(version) || below(version, floor)) return;
        try {
          fs.mkdirSync(path.dirname(file), { recursive: true });
          const temp = file + "." + process.pid + ".tmp";
          try { fs.writeFileSync(temp, JSON.stringify({ version, checkedAt: new Date().toISOString() }) + "\n"); fs.renameSync(temp, file); }
          catch { try { fs.rmSync(temp, { force: true }); } catch {} }
        } catch {}
      });
      check.unref();
    } catch {}
  }
}
const env = { ...process.env, TOPLINE_WORKSPACE_ROOT: process.env.TOPLINE_WORKSPACE_ROOT || process.env.CLAUDE_PROJECT_DIR || process.cwd() };
const address = String(env.TOPLINE_API_URL || "").trim();
try { if (address) env.TOPLINE_API_URL = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(address) ? address : `https://${address}`).origin; } catch {}
const child = process.platform === "win32"
  ? spawn("cmd.exe", ["/d", "/s", "/c", "npx", ...args], { stdio: "inherit", windowsHide: true, env })
  : spawn("npx", args, { stdio: "inherit", env });
child.on("error", () => { process.stderr.write("Could not start Topline. Install Node.js and npm.\n"); process.exit(1); });
child.on("exit", code => process.exit(code ?? 1));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
