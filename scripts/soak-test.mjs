#!/usr/bin/env node
/**
 * easyOBS Broadcast Stability & Memory-Leak Soak Test Harness (F-PROD-06)
 * Author: Kawsar (bd.kawsar.easyobs)
 *
 * Simulates high-frequency continuous newsroom + sports + social + AI caption traffic
 * against a real Fastify + SQLite server instance, measuring p95 API latency, heap growth,
 * and SQLite PRAGMA integrity_check.
 *
 * Usage:
 *   node scripts/soak-test.mjs --cycles=400
 *   node scripts/soak-test.mjs --hours=24 --interval-ms=250
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { createDefaultNewsroomPayload } from "../packages/shared/dist/index.js";
import { createEasyObsServer } from "../apps/server/dist/app.js";

function parseArg(name, fallback) {
  const found = process.argv.find((a) => a.startsWith(`--${name}=`));
  if (!found) return fallback;
  const num = Number(found.split("=")[1]);
  return Number.isFinite(num) && num > 0 ? num : fallback;
}

const targetCycles = parseArg("cycles", 300);
const hoursLimit = parseArg("hours", 0);
const intervalMs = parseArg("interval-ms", 0);

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "kawsar-easyobs-soak-"));
console.log(`[easyOBS Soak QA] Starting stability harness (cycles=${targetCycles}, hours=${hoursLimit || "fast"}, dir=${tmpDir})`);

const ctx = await createEasyObsServer({ dataDir: tmpDir, port: 0 });
const latenciesMs = [];

try {
  // Warm up 20 cycles before capturing baseline heap
  for (let w = 0; w < 20; w++) {
    const p = createDefaultNewsroomPayload();
    p.lowerThird.headline = `ওয়ার্মআপ শিরোনাম #${w}`;
    await ctx.app.inject({ method: "PUT", url: "/api/v1/state/preview", payload: p });
    await ctx.app.inject({ method: "POST", url: "/api/v1/state/push-live" });
  }

  const startHeapMb = process.memoryUsage().heapUsed / 1024 / 1024;
  const startTime = Date.now();
  const endTime = hoursLimit > 0 ? startTime + hoursLimit * 3600_000 : 0;

  let cycle = 0;
  while (hoursLimit > 0 ? Date.now() < endTime : cycle < targetCycles) {
    const t0 = performance.now();

    const p = createDefaultNewsroomPayload();
    p.designId = `design-${(cycle % 8) + 1}`;
    p.fpsMode = cycle % 2 === 0 ? 60 : 30;
    p.lowerThird.headline = `২৪-ঘণ্টা সোক টেস্ট বুলেটিন #${cycle} — কাওসার স্টুডিও`;
    await ctx.app.inject({ method: "PUT", url: "/api/v1/state/preview", payload: p });
    await ctx.app.inject({ method: "POST", url: "/api/v1/state/push-live" });

    if (cycle % 5 === 0) {
      await ctx.app.inject({
        method: "POST",
        url: "/api/v1/sports/cricket/ball",
        payload: { runs: (cycle % 6) + 1 }
      });
    }
    if (cycle % 7 === 0) {
      await ctx.app.inject({
        method: "POST",
        url: "/api/v1/social/comments/ingest",
        payload: {
          platform: "facebook",
          authorName: `দর্শক_${cycle}`,
          message: `দারুণ সম্প্রচার! #${cycle % 2 === 0 ? "A" : "B"}`
        }
      });
    }
    if (cycle % 10 === 0) {
      await ctx.app.inject({
        method: "POST",
        url: "/api/v1/captions/push",
        payload: { text: `অটো সাবটাইটেল লাইন #${cycle}`, isFinal: true }
      });
    }
    if (cycle % 25 === 0) {
      await ctx.app.inject({ method: "POST", url: "/api/v1/state/undo" });
    }

    latenciesMs.push(performance.now() - t0);
    cycle += 1;

    if (intervalMs > 0) {
      await new Promise((r) => setTimeout(r, intervalMs));
    }
  }

  const endHeapMb = process.memoryUsage().heapUsed / 1024 / 1024;
  const heapDeltaMb = Number((endHeapMb - startHeapMb).toFixed(2));
  const sorted = [...latenciesMs].sort((a, b) => a - b);
  const p50 = Number((sorted[Math.floor(sorted.length * 0.5)] ?? 0).toFixed(2));
  const p95 = Number((sorted[Math.floor(sorted.length * 0.95)] ?? 0).toFixed(2));
  const integrityRow = ctx.db.db.prepare("PRAGMA integrity_check").get();
  const integrityOk = integrityRow?.integrity_check === "ok";

  const report = {
    app: "easyOBS",
    version: "2.0.0",
    authorId: "kawsar",
    cyclesCompleted: cycle,
    elapsedSec: Number(((Date.now() - startTime) / 1000).toFixed(2)),
    startHeapMb: Number(startHeapMb.toFixed(2)),
    endHeapMb: Number(endHeapMb.toFixed(2)),
    heapDeltaMb,
    latencyP50Ms: p50,
    latencyP95Ms: p95,
    sqliteIntegrity: integrityOk ? "ok" : "failed",
    passed: integrityOk && heapDeltaMb < 60 && p95 < 250
  };

  console.log(JSON.stringify(report, null, 2));
  if (!report.passed) {
    process.exitCode = 1;
  }
} finally {
  await ctx.close();
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
