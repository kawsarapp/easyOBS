import crypto from "node:crypto";
import { EASYOBS_META, RundownCue, RundownCueSchema } from "@kawsar/shared";
import { EasyObsDatabase } from "../db/database.js";

export class RundownService {
  private readonly db: EasyObsDatabase;

  constructor(db: EasyObsDatabase) {
    this.db = db;
  }

  listCues(brandId: string): RundownCue[] {
    const rows = this.db.db
      .prepare(
        "SELECT cue_json FROM rundown_cues WHERE brand_id = ? ORDER BY sort_order ASC, updated_at ASC"
      )
      .all(brandId) as Array<{ cue_json: string }>;

    const result: RundownCue[] = [];
    for (const row of rows) {
      try {
        result.push(RundownCueSchema.parse(JSON.parse(row.cue_json)));
      } catch {
        // Skip corrupt entries gracefully
      }
    }
    return result;
  }

  createCue(brandId: string, raw: unknown): RundownCue {
    const input = typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>) : {};
    const id =
      typeof input["id"] === "string" && input["id"].trim()
        ? input["id"]
        : `${EASYOBS_META.obsIdPrefix}cue_${crypto.randomBytes(5).toString("hex")}`;

    const cue = RundownCueSchema.parse({ ...input, id });
    const countRow = this.db.db
      .prepare("SELECT COALESCE(MAX(sort_order), 0) as maxOrder FROM rundown_cues WHERE brand_id = ?")
      .get(brandId) as { maxOrder: number };

    this.db.db
      .prepare(
        "INSERT OR REPLACE INTO rundown_cues (id, brand_id, sort_order, cue_json, updated_at) VALUES (?, ?, ?, ?, ?)"
      )
      .run(cue.id, brandId, Number(countRow?.maxOrder ?? 0) + 1, JSON.stringify(cue), Date.now());

    return cue;
  }

  updateCue(brandId: string, cueId: string, raw: unknown): RundownCue | null {
    const existing = this.db.db
      .prepare("SELECT sort_order FROM rundown_cues WHERE id = ? AND brand_id = ?")
      .get(cueId, brandId) as { sort_order: number } | undefined;

    if (!existing) return null;

    const input = typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>) : {};
    const cue = RundownCueSchema.parse({ ...input, id: cueId });

    this.db.db
      .prepare("UPDATE rundown_cues SET cue_json = ?, updated_at = ? WHERE id = ? AND brand_id = ?")
      .run(JSON.stringify(cue), Date.now(), cueId, brandId);

    return cue;
  }

  markCueStatus(brandId: string, cueId: string, status: RundownCue["status"]): RundownCue | null {
    const cues = this.listCues(brandId);
    const target = cues.find((c) => c.id === cueId);
    if (!target) return null;

    if (status === "live") {
      // Mark previously live cues as done
      for (const c of cues) {
        if (c.status === "live" && c.id !== cueId) {
          this.updateCue(brandId, c.id, { ...c, status: "done" });
        }
      }
    }

    return this.updateCue(brandId, cueId, { ...target, status });
  }

  deleteCue(brandId: string, cueId: string): boolean {
    const res = this.db.db
      .prepare("DELETE FROM rundown_cues WHERE id = ? AND brand_id = ?")
      .run(cueId, brandId);
    return Number(res.changes ?? 0) > 0;
  }
}
