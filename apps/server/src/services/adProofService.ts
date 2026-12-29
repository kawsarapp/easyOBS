import {
  AdImpressionRecord,
  AdScheduleRule,
  NewsroomPayload,
  PanicMode
} from "@kawsar/shared";
import { EasyObsDatabase } from "../db/database.js";

export type AdSlotKey = "corner" | "side" | "bottom" | "fullscreen" | "lband";

interface ActiveImpression {
  impressionId: number;
  slotKey: AdSlotKey;
  adLabel: string;
  startedAt: number;
}

export interface ProofOfPlaySummary {
  brandId: string;
  totalImpressions: number;
  totalOnAirSeconds: number;
  bySlot: Array<{
    slotKey: string;
    adLabel: string;
    playCount: number;
    totalSeconds: number;
  }>;
  recent: AdImpressionRecord[];
}

/**
 * Tracks exact on-air durations for all 4 ad slots + L-Band (Proof-of-Play)
 * and runs automated ad rotation schedules cleanly.
 */
export class AdProofAndSchedulerService {
  private readonly db: EasyObsDatabase;
  private activeMap = new Map<AdSlotKey, ActiveImpression>();
  private currentBrandId = "kawsar_easyobs_default_brand";
  private scheduleTimers: Array<ReturnType<typeof setInterval>> = [];
  private hideTimers: Array<ReturnType<typeof setTimeout>> = [];

  constructor(db: EasyObsDatabase) {
    this.db = db;
  }

  /**
   * Reconciles active on-air ad slots whenever On-Air state or Panic mode changes.
   */
  reconcileOnAir(brandId: string, onAir: NewsroomPayload, panicMode: PanicMode): void {
    const now = Date.now();
    if (brandId !== this.currentBrandId) {
      this.closeAllActive(now);
      this.currentBrandId = brandId;
    }

    const desired: Array<{ key: AdSlotKey; active: boolean; label: string }> = [
      {
        key: "corner",
        active: panicMode === "none" && onAir.ads.corner.enabled && Boolean(onAir.ads.corner.assetUrl),
        label: onAir.ads.corner.label || "Corner Ad"
      },
      {
        key: "side",
        active: panicMode === "none" && onAir.ads.side.enabled && Boolean(onAir.ads.side.assetUrl),
        label: onAir.ads.side.label || "Side Ad"
      },
      {
        key: "bottom",
        active: panicMode === "none" && onAir.ads.bottom.enabled && Boolean(onAir.ads.bottom.assetUrl),
        label: onAir.ads.bottom.label || "Bottom Ad"
      },
      {
        key: "fullscreen",
        active:
          panicMode === "none" &&
          onAir.ads.fullscreen.enabled &&
          Boolean(onAir.ads.fullscreen.assetUrl),
        label: onAir.ads.fullscreen.label || "Fullscreen Ad"
      },
      {
        key: "lband",
        active: panicMode === "none" && onAir.ads.lband.enabled,
        label: onAir.ads.lband.label || "L-Band Sponsor"
      }
    ];

    for (const slot of desired) {
      const running = this.activeMap.get(slot.key);
      if (slot.active && !running) {
        const res = this.db.db
          .prepare(
            "INSERT INTO ad_impressions (brand_id, slot_key, ad_label, started_at, ended_at, duration_sec) VALUES (?, ?, ?, ?, NULL, 0)"
          )
          .run(brandId, slot.key, slot.label, now);
        this.activeMap.set(slot.key, {
          impressionId: Number(res.lastInsertRowid),
          slotKey: slot.key,
          adLabel: slot.label,
          startedAt: now
        });
      } else if (!slot.active && running) {
        this.closeImpression(running, now);
        this.activeMap.delete(slot.key);
      }
    }
  }

  /**
   * Configures automated periodic ad display timers.
   */
  syncSchedules(
    rules: readonly AdScheduleRule[],
    onToggleSlot: (slotKey: AdSlotKey, enabled: boolean) => void
  ): void {
    this.clearSchedules();
    for (const rule of rules) {
      if (!rule.enabled) continue;
      const intervalMs = Math.max(15_000, Math.round(rule.intervalMinutes * 60_000));
      const durationMs = Math.max(3_000, rule.durationSeconds * 1000);

      const timer = setInterval(() => {
        onToggleSlot(rule.slotKey, true);
        const hideTimer = setTimeout(() => {
          onToggleSlot(rule.slotKey, false);
        }, durationMs);
        this.hideTimers.push(hideTimer);
      }, intervalMs);

      this.scheduleTimers.push(timer);
    }
  }

  getSummary(brandId: string, limit = 100): ProofOfPlaySummary {
    const now = Date.now();
    const rows = this.db.db
      .prepare(
        "SELECT id, brand_id, slot_key, ad_label, started_at, ended_at, duration_sec FROM ad_impressions WHERE brand_id = ? ORDER BY started_at DESC LIMIT ?"
      )
      .all(brandId, limit) as Array<{
      id: number;
      brand_id: string;
      slot_key: string;
      ad_label: string;
      started_at: number;
      ended_at: number | null;
      duration_sec: number;
    }>;

    const recent: AdImpressionRecord[] = rows.map((r) => {
      const liveDuration =
        r.ended_at === null
          ? Number(((now - r.started_at) / 1000).toFixed(1))
          : Number(r.duration_sec.toFixed(1));
      return {
        id: r.id,
        brandId: r.brand_id,
        slotKey: r.slot_key,
        adLabel: r.ad_label,
        startedAt: r.started_at,
        endedAt: r.ended_at,
        durationSec: Math.max(0, liveDuration)
      };
    });

    const grouped = new Map<
      string,
      { slotKey: string; adLabel: string; playCount: number; totalSeconds: number }
    >();
    let totalOnAirSeconds = 0;

    for (const rec of recent) {
      totalOnAirSeconds += rec.durationSec;
      const k = `${rec.slotKey}::${rec.adLabel}`;
      const existing = grouped.get(k);
      if (existing) {
        existing.playCount += 1;
        existing.totalSeconds = Number((existing.totalSeconds + rec.durationSec).toFixed(1));
      } else {
        grouped.set(k, {
          slotKey: rec.slotKey,
          adLabel: rec.adLabel,
          playCount: 1,
          totalSeconds: rec.durationSec
        });
      }
    }

    return {
      brandId,
      totalImpressions: recent.length,
      totalOnAirSeconds: Number(totalOnAirSeconds.toFixed(1)),
      bySlot: Array.from(grouped.values()),
      recent
    };
  }

  exportCsv(brandId: string): string {
    const summary = this.getSummary(brandId, 500);
    const escapeCsv = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
    const header = [
      "ID",
      "Brand ID",
      "Slot",
      "Sponsor Label",
      "Started At (ISO)",
      "Ended At (ISO)",
      "Duration (sec)"
    ].join(",");
    const lines = summary.recent.map((r) =>
      [
        r.id,
        escapeCsv(r.brandId),
        escapeCsv(r.slotKey),
        escapeCsv(r.adLabel),
        escapeCsv(new Date(r.startedAt).toISOString()),
        escapeCsv(r.endedAt ? new Date(r.endedAt).toISOString() : "LIVE_NOW"),
        r.durationSec
      ].join(",")
    );
    return [header, ...lines].join("\n");
  }

  exportPrintableHtml(brandId: string, brandName: string): string {
    const summary = this.getSummary(brandId, 500);
    const rowsHtml = summary.bySlot
      .map(
        (s) =>
          `<tr><td>${s.slotKey}</td><td>${s.adLabel}</td><td>${s.playCount}</td><td>${s.totalSeconds}s</td></tr>`
      )
      .join("");
    const detailHtml = summary.recent
      .slice(0, 100)
      .map(
        (r) =>
          `<tr><td>#${r.id}</td><td>${r.slotKey}</td><td>${r.adLabel}</td><td>${new Date(r.startedAt).toLocaleString()}</td><td>${r.durationSec}s</td></tr>`
      )
      .join("");

    return `<!doctype html>
<html lang="bn">
<head>
  <meta charset="utf-8" />
  <title>easyOBS Proof-of-Play Report — ${brandName}</title>
  <style>
    body { font-family: system-ui, sans-serif; color: #0f172a; margin: 32px; }
    h1 { margin-bottom: 4px; }
    .meta { color: #475569; margin-bottom: 20px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
    th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; }
    th { background: #f1f5f9; }
    @media print { .no-print { display: none; } }
  </style>
</head>
<body>
  <button class="no-print" onclick="window.print()" style="padding:8px 14px;margin-bottom:16px;cursor:pointer;">প্রিন্ট / PDF সেভ করুন</button>
  <h1>easyOBS — Proof-of-Play Sponsor Report</h1>
  <div class="meta">Channel: <strong>${brandName}</strong> | Generated: ${new Date().toLocaleString()} | Total Impressions: ${summary.totalImpressions} | Total Air Time: ${summary.totalOnAirSeconds}s</div>
  <h2>স্লট অনুযায়ী সারসংক্ষেপ</h2>
  <table><thead><tr><th>Slot</th><th>Sponsor Label</th><th>Plays</th><th>Total On-Air (sec)</th></tr></thead><tbody>${rowsHtml || '<tr><td colspan="4">No impressions yet</td></tr>'}</tbody></table>
  <h2>বিস্তারিত এয়ার-লগ</h2>
  <table><thead><tr><th>ID</th><th>Slot</th><th>Label</th><th>Started At</th><th>Duration</th></tr></thead><tbody>${detailHtml || '<tr><td colspan="5">No records yet</td></tr>'}</tbody></table>
</body>
</html>`;
  }

  closeAllActive(now = Date.now()): void {
    for (const running of this.activeMap.values()) {
      this.closeImpression(running, now);
    }
    this.activeMap.clear();
  }

  clearSchedules(): void {
    for (const t of this.scheduleTimers) clearInterval(t);
    for (const t of this.hideTimers) clearTimeout(t);
    this.scheduleTimers = [];
    this.hideTimers = [];
  }

  dispose(): void {
    this.clearSchedules();
    this.closeAllActive();
  }

  private closeImpression(active: ActiveImpression, endedAt: number): void {
    const durationSec = Math.max(0.1, Number(((endedAt - active.startedAt) / 1000).toFixed(1)));
    this.db.db
      .prepare("UPDATE ad_impressions SET ended_at = ?, duration_sec = ? WHERE id = ?")
      .run(endedAt, durationSec, active.impressionId);
  }
}
