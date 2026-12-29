import { ChildProcess, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { EASYOBS_META } from "@kawsar/shared";
import { getEasyObsDataDir } from "@kawsar/shared/node";

export interface WatchdogOptions {
  command?: string;
  args?: string[];
  dataDir?: string;
  port?: number;
  healthIntervalMs?: number;
  maxConsecutiveFailures?: number;
  backoffBaseMs?: number;
  maxBackoffMs?: number;
}

/**
 * Cross-platform Watchdog Process Supervisor for easyOBS (F-PROD-04).
 * Works identically on Windows PC and Linux: spawns the broadcast server,
 * polls `/api/v1/health`, automatically restarts with exponential backoff on
 * crash or hang, and logs structured recovery records to `watchdog_events.jsonl`.
 * Exact On-Air graphics state is restored automatically from SQLite (`kawsar_easyobs.db`).
 */
export class WatchdogSupervisor {
  private readonly command: string;
  private readonly args: string[];
  private readonly dataDir: string;
  private readonly port: number;
  private readonly healthIntervalMs: number;
  private readonly maxConsecutiveFailures: number;
  private readonly backoffBaseMs: number;
  private readonly maxBackoffMs: number;

  private child: ChildProcess | null = null;
  private healthTimer: ReturnType<typeof setInterval> | null = null;
  private restartTimer: ReturnType<typeof setTimeout> | null = null;
  private stopping = false;
  private restartCount = 0;
  private consecutiveHealthFailures = 0;

  constructor(options: WatchdogOptions = {}) {
    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    this.command = options.command ?? process.execPath;
    this.args = options.args ?? [path.join(__dirname, "main.js")];
    this.dataDir = options.dataDir ?? getEasyObsDataDir();
    this.port = options.port ?? Number(process.env["EASYOBS_PORT"] ?? EASYOBS_META.defaultPort);
    this.healthIntervalMs = options.healthIntervalMs ?? 5000;
    this.maxConsecutiveFailures = options.maxConsecutiveFailures ?? 3;
    this.backoffBaseMs = options.backoffBaseMs ?? 1000;
    this.maxBackoffMs = options.maxBackoffMs ?? 10000;
    fs.mkdirSync(this.dataDir, { recursive: true });
  }

  getRestartCount(): number {
    return this.restartCount;
  }

  start(): void {
    this.stopping = false;
    this.logEvent("watchdog:start", `Supervising ${EASYOBS_META.appName} v${EASYOBS_META.version} on port ${this.port}`);
    this.spawnChild();
    this.startHealthLoop();
  }

  stop(): void {
    this.stopping = true;
    if (this.healthTimer) {
      clearInterval(this.healthTimer);
      this.healthTimer = null;
    }
    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
    if (this.child && !this.child.killed) {
      this.child.kill("SIGTERM");
    }
    this.logEvent("watchdog:stop", "Graceful shutdown completed");
  }

  private spawnChild(): void {
    if (this.stopping) return;
    const child = spawn(this.command, this.args, {
      stdio: "inherit",
      shell: false,
      env: {
        ...process.env,
        EASYOBS_PORT: String(this.port),
        KAWSAR_EASYOBS_WATCHDOG: "1",
        KAWSAR_EASYOBS_RESTART_COUNT: String(this.restartCount)
      }
    });
    this.child = child;
    this.consecutiveHealthFailures = 0;

    child.on("exit", (code, signal) => {
      if (this.stopping) return;
      this.restartCount += 1;
      const delayMs = Math.min(
        this.backoffBaseMs * Math.pow(2, Math.min(this.restartCount - 1, 4)),
        this.maxBackoffMs
      );
      this.logEvent(
        "watchdog:restart",
        `Server exited unexpectedly (code=${code ?? "null"}, signal=${signal ?? "none"}). Auto-restarting in ${delayMs}ms (restart #${this.restartCount})`
      );
      this.restartTimer = setTimeout(() => {
        this.spawnChild();
      }, delayMs);
    });
  }

  private startHealthLoop(): void {
    if (this.healthTimer) clearInterval(this.healthTimer);
    this.healthTimer = setInterval(async () => {
      if (this.stopping || !this.child || this.child.killed) return;
      try {
        const res = await fetch(`http://127.0.0.1:${this.port}/api/v1/health`, {
          signal: AbortSignal.timeout(2500)
        });
        if (res.ok) {
          this.consecutiveHealthFailures = 0;
          return;
        }
        this.consecutiveHealthFailures += 1;
      } catch {
        this.consecutiveHealthFailures += 1;
      }

      if (this.consecutiveHealthFailures >= this.maxConsecutiveFailures) {
        this.logEvent(
          "watchdog:unresponsive",
          `Health probe failed ${this.consecutiveHealthFailures} times consecutively — forcing server restart`
        );
        this.consecutiveHealthFailures = 0;
        this.child?.kill("SIGTERM");
      }
    }, this.healthIntervalMs);
    this.healthTimer.unref();
  }

  private logEvent(event: string, detail: string): void {
    const file = path.join(this.dataDir, "watchdog_events.jsonl");
    const entry = JSON.stringify({ ts: Date.now(), event, detail });
    try {
      fs.appendFileSync(file, `${entry}\n`, "utf8");
    } catch {
      // Ignore disk write failure during shutdown
    }
  }
}

const isDirectEntry =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectEntry) {
  const supervisor = new WatchdogSupervisor();
  supervisor.start();

  const shutdown = () => {
    supervisor.stop();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}
