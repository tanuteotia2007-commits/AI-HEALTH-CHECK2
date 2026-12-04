// Runs the web app and the monitoring worker in one service (needed on Render's free plan,
// where background workers are not available). If either process exits, the other is stopped
// so the platform restarts the whole service and nothing stays half-running.
import { spawn } from "node:child_process";

const children = [
  spawn("npm", ["run", "start", "-w", "@observatory/worker"], { stdio: "inherit" }),
  spawn("npm", ["run", "start", "-w", "@observatory/web"], { stdio: "inherit" }),
];

function stopAll(code) {
  for (const child of children) {
    if (child.exitCode === null) child.kill("SIGTERM");
  }
  process.exit(code);
}

for (const child of children) {
  child.on("exit", (code) => {
    console.error(JSON.stringify({ level: "error", message: "process.exited", code }));
    stopAll(code ?? 1);
  });
}

process.on("SIGTERM", () => stopAll(0));
process.on("SIGINT", () => stopAll(0));
