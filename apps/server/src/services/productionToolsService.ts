import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  CaptionsState,
  ClipBookmark,
  EASYOBS_META,
  ProductionToolsState,
  ProductionToolsStateSchema,
  RtmpDestination,
  SrtFallbackState,
  TeleprompterState,
  createDefaultProductionToolsState,
  sanitizeText
} from "@kawsar/shared";
import {
  MultiRtmpRelayController,
  exportVerticalReelClip,
  generateDemoSourceClip,
  isFfmpegInstalled
} from "@kawsar/media-worker";
import { EasyObsDatabase } from "../db/database.js";

export type ProductionChangeListener = (state: ProductionToolsState) => void;

function maskStreamKey(key: string): string {
  const trimmed = key.trim();
  if (!trimmed) return "";
  if (trimmed.length <= 6) return "••••••";
  return `${trimmed.slice(0, 3)}••••••${trimmed.slice(-3)}`;
}

export class ProductionToolsService {
  private readonly db: EasyObsDatabase;
  private readonly uploadsRoot: string;
  private brandId: string;
  private state: ProductionToolsState;
  private listeners = new Set<ProductionChangeListener>();
  private rtmpRelay = new MultiRtmpRelayController();

  constructor(
    db: EasyObsDatabase,
    uploadsRoot: string,
    initialBrandId = "kawsar_easyobs_default_brand"
  ) {
    this.db = db;
    this.uploadsRoot = uploadsRoot;
    this.brandId = initialBrandId;
    this.state = this.loadOrInit(initialBrandId);
  }

  onChange(listener: ProductionChangeListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getState(): ProductionToolsState {
    return this.state;
  }

  switchBrand(brandId: string): ProductionToolsState {
    this.brandId = brandId;
    this.state = this.loadOrInit(brandId);
    this.emit();
    return this.state;
  }

  // --- AI Live Bangla/English Captions (F-AI-01) ---

  updateCaptionsConfig(patch: Partial<CaptionsState>): ProductionToolsState {
    const next = structuredClone(this.state);
    next.captions = {
      ...next.captions,
      ...patch
    };
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();
    return this.state;
  }

  pushCaptionText(params: { text: string; isFinal?: boolean }): ProductionToolsState {
    const clean = sanitizeText(params.text, 360);
    const next = structuredClone(this.state);
    const now = Date.now();
    if (params.isFinal ?? true) {
      next.captions.currentText = clean;
      next.captions.interimText = "";
      next.captions.updatedAt = now;
      if (clean) {
        next.captions.history = [
          {
            id: `${EASYOBS_META.obsIdPrefix}cap_${crypto.randomBytes(4).toString("hex")}`,
            text: clean,
            ts: now
          },
          ...next.captions.history
        ].slice(0, 50);
      }
    } else {
      next.captions.interimText = clean;
      next.captions.updatedAt = now;
    }
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();
    return this.state;
  }

  clearCaption(): ProductionToolsState {
    const next = structuredClone(this.state);
    next.captions.currentText = "";
    next.captions.interimText = "";
    next.captions.updatedAt = 0;
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();
    return this.state;
  }

  // --- Mirrored Teleprompter (F-AI-03) ---

  updateTeleprompter(patch: Partial<TeleprompterState>): ProductionToolsState {
    const next = structuredClone(this.state);
    next.teleprompter = {
      ...next.teleprompter,
      ...patch,
      scrollCommandId:
        patch.scrollPositionPx !== undefined
          ? next.teleprompter.scrollCommandId + 1
          : next.teleprompter.scrollCommandId
    };
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();
    return this.state;
  }

  // --- 1-Click 9:16 Reels/Shorts Clip Maker (F-AI-02) ---

  async createVerticalClipBookmark(params: {
    label?: string;
    durationSec?: number;
    cropMode?: "center_crop" | "blur_pad";
    sourceVideoPath?: string;
    autoRenderNow?: boolean;
  }): Promise<{ bookmark: ClipBookmark; state: ProductionToolsState }> {
    const id = `${EASYOBS_META.obsIdPrefix}clip_${crypto.randomBytes(5).toString("hex")}`;
    const durationSec = Math.max(5, Math.min(180, Math.round(params.durationSec ?? 30)));
    const cropMode = params.cropMode ?? "center_crop";

    const bookmark: ClipBookmark = {
      id,
      label: sanitizeText(params.label || `লাইভ হাইলাইট (${new Date().toLocaleTimeString()})`, 100),
      durationSec,
      cropMode,
      status: params.autoRenderNow ? "processing" : "bookmarked",
      outputUrl: "",
      outputFilename: "",
      errorMessage: "",
      createdAt: Date.now()
    };

    const next = structuredClone(this.state);
    next.bookmarks = [bookmark, ...next.bookmarks].slice(0, 50);
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();

    if (params.autoRenderNow) {
      await this.renderBookmarkToVerticalReel(id, params.sourceVideoPath);
    }

    const updated = this.state.bookmarks.find((b) => b.id === id) ?? bookmark;
    return { bookmark: updated, state: this.state };
  }

  async renderBookmarkToVerticalReel(
    bookmarkId: string,
    explicitSourcePath?: string
  ): Promise<ProductionToolsState> {
    const idx = this.state.bookmarks.findIndex((b) => b.id === bookmarkId);
    if (idx < 0) return this.state;

    const clipsDir = path.join(this.uploadsRoot, "clips");
    fs.mkdirSync(clipsDir, { recursive: true });

    const setStatus = (patch: Partial<ClipBookmark>) => {
      const next = structuredClone(this.state);
      const item = next.bookmarks.find((b) => b.id === bookmarkId);
      if (item) Object.assign(item, patch);
      next.revision = this.state.revision + 1;
      this.state = next;
      this.persist();
      this.emit();
    };

    if (!isFfmpegInstalled()) {
      setStatus({ status: "error", errorMessage: "FFmpeg সিস্টেমে পাওয়া যায়নি" });
      return this.state;
    }

    setStatus({ status: "processing", errorMessage: "" });
    const target = this.state.bookmarks[idx]!;

    try {
      let inputPath = explicitSourcePath ?? "";
      // Check latest highlight clip if no explicit video path was supplied
      if (!inputPath || !fs.existsSync(inputPath)) {
        const hlDir = path.join(this.uploadsRoot, "highlights");
        if (fs.existsSync(hlDir)) {
          const files = fs
            .readdirSync(hlDir)
            .map((f) => path.join(hlDir, f))
            .filter((f) => fs.statSync(f).isFile())
            .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
          if (files[0]) inputPath = files[0];
        }
      }

      // If no recording exists yet, synthesize a clean 3s broadcast source clip to verify the 9:16 pipeline
      let tempGenerated = false;
      if (!inputPath || !fs.existsSync(inputPath)) {
        inputPath = path.join(clipsDir, `${bookmarkId}_demo_src.mp4`);
        await generateDemoSourceClip(inputPath, Math.min(4, target.durationSec));
        tempGenerated = true;
      }

      const outputFilename = `${bookmarkId}_reel_9x16.mp4`;
      const outputPath = path.join(clipsDir, outputFilename);

      await exportVerticalReelClip({
        inputPath,
        outputPath,
        tailSeconds: target.durationSec,
        durationSec: target.durationSec,
        cropMode: target.cropMode
      });

      if (tempGenerated && fs.existsSync(inputPath)) {
        fs.unlinkSync(inputPath);
      }

      setStatus({
        status: "ready",
        outputFilename,
        outputUrl: `/uploads/clips/${outputFilename}`,
        errorMessage: ""
      });
    } catch (err) {
      setStatus({
        status: "error",
        errorMessage: sanitizeText(
          err instanceof Error ? err.message : "Clip render failed",
          200
        )
      });
    }

    return this.state;
  }

  deleteBookmark(bookmarkId: string): ProductionToolsState {
    const next = structuredClone(this.state);
    next.bookmarks = next.bookmarks.filter((b) => b.id !== bookmarkId);
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();
    return this.state;
  }

  // --- Multi-Destination RTMP & Clean/Dirty Recording (F-OBS-02) ---

  upsertRtmpDestination(params: {
    id?: string;
    name: string;
    platform: "facebook" | "youtube" | "custom";
    rtmpUrl: string;
    streamKey?: string;
    enabled?: boolean;
  }): ProductionToolsState {
    const id =
      params.id?.trim() ||
      `${EASYOBS_META.obsIdPrefix}rtmp_${crypto.randomBytes(4).toString("hex")}`;

    if (params.streamKey !== undefined && params.streamKey.trim()) {
      this.db.db
        .prepare(
          "INSERT OR REPLACE INTO rtmp_secrets (dest_id, brand_id, stream_key, updated_at) VALUES (?, ?, ?, ?)"
        )
        .run(id, this.brandId, params.streamKey.trim(), Date.now());
    }

    const next = structuredClone(this.state);
    const existingIdx = next.rtmpDestinations.findIndex((d) => d.id === id);
    const prevMasked = existingIdx >= 0 ? next.rtmpDestinations[existingIdx]!.streamKeyMasked : "";

    const dest: RtmpDestination = {
      id,
      name: sanitizeText(params.name, 80),
      platform: params.platform,
      rtmpUrl: sanitizeText(params.rtmpUrl, 240),
      streamKeyMasked:
        params.streamKey && params.streamKey.trim()
          ? maskStreamKey(params.streamKey)
          : prevMasked,
      enabled: params.enabled ?? true
    };

    if (existingIdx >= 0) next.rtmpDestinations[existingIdx] = dest;
    else next.rtmpDestinations.push(dest);

    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();
    return this.state;
  }

  deleteRtmpDestination(destId: string): ProductionToolsState {
    this.db.db.prepare("DELETE FROM rtmp_secrets WHERE dest_id = ?").run(destId);
    const next = structuredClone(this.state);
    next.rtmpDestinations = next.rtmpDestinations.filter((d) => d.id !== destId);
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();
    return this.state;
  }

  setCleanDirtyMode(mode: "dirty_only" | "clean_and_dirty"): ProductionToolsState {
    const next = structuredClone(this.state);
    next.cleanDirtyRecordingMode = mode;
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();
    return this.state;
  }

  getActiveRtmpRelayCount(): number {
    return this.state.rtmpDestinations.filter((d) => d.enabled && d.streamKeyMasked).length;
  }

  // --- SRT Field Ingest & Automatic Fallback Slate (F-PROD-05) ---

  updateSrtState(patch: Partial<SrtFallbackState>): ProductionToolsState {
    const next = structuredClone(this.state);
    next.srt = {
      ...next.srt,
      ...patch,
      lastHeartbeatAt:
        patch.signalStatus === "connected" ? Date.now() : next.srt.lastHeartbeatAt
    };
    // Auto-enable fallback slate whenever SRT is enabled and signal drops to reconnecting
    if (patch.signalStatus === "reconnecting" && next.srt.enabled) {
      next.srt.fallbackSlateActive = true;
    } else if (patch.signalStatus === "connected") {
      next.srt.fallbackSlateActive = false;
    }
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();
    return this.state;
  }

  dispose(): void {
    this.rtmpRelay.stopRelay();
  }

  private loadOrInit(brandId: string): ProductionToolsState {
    const row = this.db.db
      .prepare("SELECT state_json FROM production_tools_state WHERE brand_id = ?")
      .get(brandId) as { state_json: string } | undefined;

    if (row?.state_json) {
      try {
        const parsed = ProductionToolsStateSchema.parse(JSON.parse(row.state_json));
        return { ...parsed, brandId };
      } catch {
        // Fallback cleanly
      }
    }
    const fresh = createDefaultProductionToolsState(brandId);
    this.state = fresh;
    this.persist();
    return fresh;
  }

  private persist(): void {
    this.db.db
      .prepare(
        "INSERT OR REPLACE INTO production_tools_state (brand_id, state_json, updated_at) VALUES (?, ?, ?)"
      )
      .run(this.brandId, JSON.stringify(this.state), Date.now());
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }
}
