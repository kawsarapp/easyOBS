import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { EASYOBS_META, FpsMode } from "@kawsar/shared";
import { isFfmpegInstalled } from "@kawsar/media-worker";

export interface WatchdogEvent {
  ts: number;
  event: string;
  detail: string;
}

export interface SystemPerformanceSnapshot {
  version: string;
  appId: string;
  authorId: string;
  platform: NodeJS.Platform;
  arch: string;
  hostname: string;
  nodeVersion: string;
  ffmpegAvailable: boolean;
  uptimeSeconds: number;
  fpsMode: FpsMode;
  performanceProfile: "gpu_60fps" | "lite_30fps";
  processMemory: {
    rssMb: number;
    heapUsedMb: number;
    heapTotalMb: number;
  };
  systemMemory: {
    totalMb: number;
    freeMb: number;
    usedPercent: number;
  };
  cpuCount: number;
  cpuModel: string;
  eventLoopLagMs: number;
  sqliteDbSizeKb: number;
  wsClientCount: number;
  watchdog: {
    supervised: boolean;
    restartCount: number;
    recentEvents: WatchdogEvent[];
  };
}

export class SystemHealthService {
  private readonly dataDir: string;
  private readonly startedAt = Date.now();
  private lastLagMs = 0;
  private lagTimer: ReturnType<typeof setInterval>;

  constructor(dataDir: string) {
    this.dataDir = dataDir;
    let expected = performance.now() + 1000;
    this.lagTimer = setInterval(() => {
      const now = performance.now();
      this.lastLagMs = Math.max(0, Number((now - expected).toFixed(2)));
      expected = now + 1000;
    }, 1000);
    this.lagTimer.unref();
  }

  getSnapshot(params: { fpsMode: FpsMode; wsClientCount: number }): SystemPerformanceSnapshot {
    const mem = process.memoryUsage();
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const dbPath = path.join(this.dataDir, EASYOBS_META.dbFilename);
    let sqliteDbSizeKb = 0;
    try {
      if (fs.existsSync(dbPath)) {
        sqliteDbSizeKb = Math.round(fs.statSync(dbPath).size / 1024);
      }
    } catch {
      // ignore stat failure
    }

    const watchdogEvents = this.readWatchdogEvents(12);
    const restartCount = Number(process.env["KAWSAR_EASYOBS_RESTART_COUNT"] ?? 0) ||
      watchdogEvents.filter((e) => e.event === "watchdog:restart").length;

    const cpus = os.cpus();

    return {
      version: EASYOBS_META.version,
      appId: EASYOBS_META.appId,
      authorId: EASYOBS_META.authorId,
      platform: process.platform,
      arch: process.arch,
      hostname: os.hostname(),
      nodeVersion: process.version,
      ffmpegAvailable: isFfmpegInstalled(),
      uptimeSeconds: Math.floor((Date.now() - this.startedAt) / 1000),
      fpsMode: params.fpsMode,
      performanceProfile: params.fpsMode === 30 ? "lite_30fps" : "gpu_60fps",
      processMemory: {
        rssMb: Number((mem.rss / 1024 / 1024).toFixed(1)),
        heapUsedMb: Number((mem.heapUsed / 1024 / 1024).toFixed(1)),
        heapTotalMb: Number((mem.heapTotal / 1024 / 1024).toFixed(1))
      },
      systemMemory: {
        totalMb: Math.round(totalMem / 1024 / 1024),
        freeMb: Math.round(freeMem / 1024 / 1024),
        usedPercent: Math.round(((totalMem - freeMem) / Math.max(1, totalMem)) * 100)
      },
      cpuCount: cpus.length,
      cpuModel: cpus[0]?.model ?? "Unknown CPU",
      eventLoopLagMs: this.lastLagMs,
      sqliteDbSizeKb,
      wsClientCount: params.wsClientCount,
      watchdog: {
        supervised: process.env["KAWSAR_EASYOBS_WATCHDOG"] === "1" || watchdogEvents.length > 0,
        restartCount,
        recentEvents: watchdogEvents
      }
    };
  }

  readWatchdogEvents(limit = 20): WatchdogEvent[] {
    const file = path.join(this.dataDir, "watchdog_events.jsonl");
    if (!fs.existsSync(file)) return [];
    try {
      const lines = fs
        .readFileSync(file, "utf8")
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean);
      return lines
        .slice(-limit)
        .reverse()
        .map((line) => {
          try {
            return JSON.parse(line) as WatchdogEvent;
          } catch {
            return { ts: Date.now(), event: "raw", detail: line };
          }
        });
    } catch {
      return [];
    }
  }

  dispose(): void {
    clearInterval(this.lagTimer);
  }
}
