const fs = require("node:fs");
const path = require("node:path");

// pm2 keeps the cwd from the first start. Always run through the stable
// /home/deploy/upworknotify/app link so a reload follows the current release.
const root = process.env.UPWORK_APP_DIR || path.resolve(__dirname, "..");
let revision = "dev";
try {
  revision = fs.readFileSync(path.join(root, "REVISION"), "utf8").trim();
} catch {
  // a local checkout has no REVISION file
}

const env = {
  NODE_ENV: "production",
  APP_REVISION: revision,
  PORT: "3010",
};

module.exports = {
  apps: [
    {
      name: "upwork-notify-web",
      cwd: root,
      script: path.join(root, "node_modules/next/dist/bin/next"),
      args: "start --hostname 127.0.0.1 --port 3010",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      kill_timeout: 10000,
      env,
    },
    {
      name: "upwork-notify-worker",
      cwd: root,
      script: path.join(root, "dist/worker/index.cjs"),
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      kill_timeout: 10000,
      env,
    },
  ],
};
