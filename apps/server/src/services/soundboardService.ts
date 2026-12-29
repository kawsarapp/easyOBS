import crypto from "node:crypto";
import {
  EASYOBS_META,
  SoundboardClip,
  SoundboardClipSchema,
  createDefaultSoundboardClips
} from "@kawsar/shared";
import { EasyObsDatabase } from "../db/database.js";

export class SoundboardService {
  private readonly db: EasyObsDatabase;

  constructor(db: EasyObsDatabase) {
    this.db = db;
  }

  listClips(brandId: string): SoundboardClip[] {
    const rows = this.db.db
      .prepare("SELECT clip_json FROM soundboard_clips WHERE brand_id = ? ORDER BY created_at ASC")
      .all(brandId) as Array<{ clip_json: string }>;

    if (rows.length === 0) {
      const defaults = createDefaultSoundboardClips();
      for (const clip of defaults) {
        const scopedClip = { ...clip, id: `${clip.id}_${brandId.slice(-6)}` };
        this.db.db
          .prepare(
            "INSERT OR IGNORE INTO soundboard_clips (id, brand_id, clip_json, created_at) VALUES (?, ?, ?, ?)"
          )
          .run(scopedClip.id, brandId, JSON.stringify(scopedClip), Date.now());
      }
      return this.listClipsRaw(brandId);
    }

    return this.listClipsRaw(brandId);
  }

  private listClipsRaw(brandId: string): SoundboardClip[] {
    const rows = this.db.db
      .prepare("SELECT clip_json FROM soundboard_clips WHERE brand_id = ? ORDER BY created_at ASC")
      .all(brandId) as Array<{ clip_json: string }>;

    const clips: SoundboardClip[] = [];
    for (const r of rows) {
      try {
        clips.push(SoundboardClipSchema.parse(JSON.parse(r.clip_json)));
      } catch {
        // Ignore malformed
      }
    }
    return clips;
  }

  addClip(brandId: string, raw: unknown): SoundboardClip {
    const input = typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>) : {};
    const id = `${EASYOBS_META.obsIdPrefix}sfx_${crypto.randomBytes(5).toString("hex")}`;
    const clip = SoundboardClipSchema.parse({ ...input, id });
    this.db.db
      .prepare(
        "INSERT INTO soundboard_clips (id, brand_id, clip_json, created_at) VALUES (?, ?, ?, ?)"
      )
      .run(clip.id, brandId, JSON.stringify(clip), Date.now());
    return clip;
  }

  getClip(brandId: string, clipId: string): SoundboardClip | null {
    const clips = this.listClips(brandId);
    return clips.find((c) => c.id === clipId) ?? null;
  }

  deleteClip(brandId: string, clipId: string): boolean {
    const res = this.db.db
      .prepare("DELETE FROM soundboard_clips WHERE id = ? AND brand_id = ?")
      .run(clipId, brandId);
    return Number(res.changes ?? 0) > 0;
  }
}
