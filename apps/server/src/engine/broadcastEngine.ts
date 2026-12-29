import crypto from "node:crypto";
import QRCode from "qrcode";
import {
  BrandSummary,
  BroadcastState,
  BroadcastStateSchema,
  EASYOBS_META,
  NewsroomPayload,
  NewsroomPayloadSchema,
  PanicMode,
  RundownCue,
  ThemeExport,
  ThemeExportSchema,
  TickerItem,
  createDefaultNewsroomPayload,
  sanitizeText
} from "@kawsar/shared";
import { EasyObsDatabase } from "../db/database.js";
import { AdProofAndSchedulerService, AdSlotKey } from "../services/adProofService.js";

export type StateChangeListener = (state: BroadcastState) => void;

const MAX_UNDO_HISTORY = 20;

export interface AuditLogEntry {
  id: number;
  actor: string;
  action: string;
  summary: string;
  createdAt: number;
}

export class BroadcastEngine {
  private readonly db: EasyObsDatabase;
  private readonly adService: AdProofAndSchedulerService;
  private brandId: string;
  private brandName: string;
  private state: BroadcastState;
  private listeners = new Set<StateChangeListener>();

  constructor(db: EasyObsDatabase, adService: AdProofAndSchedulerService) {
    this.db = db;
    this.adService = adService;
    const activeBrand = this.resolveActiveBrand();
    this.brandId = activeBrand.id;
    this.brandName = activeBrand.name;
    this.state = this.loadOrInitializeBrandState(this.brandId, this.brandName);
    this.reconcileAdsAndSchedules();
  }

  onChange(listener: StateChangeListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getState(): BroadcastState {
    return this.state;
  }

  getActiveBrandId(): string {
    return this.brandId;
  }

  getActiveBrandName(): string {
    return this.brandName;
  }

  // --- Multi-Channel Brand Switcher (F-OBS-04) ---

  listBrands(): BrandSummary[] {
    const rows = this.db.db
      .prepare("SELECT id, name, is_active, created_at FROM brands ORDER BY created_at ASC")
      .all() as Array<{
      id: string;
      name: string;
      is_active: number;
      created_at: number;
    }>;

    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      isActive: r.is_active === 1,
      createdAt: r.created_at
    }));
  }

  createBrand(name: string, actor: string = EASYOBS_META.authorId): BrandSummary {
    const cleanName = sanitizeText(name, 80) || "নতুন চ্যানেল";
    const id = `${EASYOBS_META.obsIdPrefix}brand_${crypto.randomBytes(5).toString("hex")}`;
    const now = Date.now();
    this.db.db
      .prepare("INSERT INTO brands (id, name, is_active, created_at) VALUES (?, ?, 0, ?)")
      .run(id, cleanName, now);
    this.recordAudit(actor, "brand:create", `Created channel brand "${cleanName}"`);
    return { id, name: cleanName, isActive: false, createdAt: now };
  }

  switchBrand(targetBrandId: string, actor: string = EASYOBS_META.authorId): BroadcastState | null {
    const row = this.db.db
      .prepare("SELECT id, name FROM brands WHERE id = ?")
      .get(targetBrandId) as { id: string; name: string } | undefined;
    if (!row) return null;

    this.db.db.prepare("UPDATE brands SET is_active = 0").run();
    this.db.db.prepare("UPDATE brands SET is_active = 1 WHERE id = ?").run(row.id);

    this.brandId = row.id;
    this.brandName = row.name;
    this.state = this.loadOrInitializeBrandState(row.id, row.name);
    this.reconcileAdsAndSchedules();
    this.recordAudit(actor, "brand:switch", `Switched active brand to "${row.name}"`);
    this.emit();
    return this.state;
  }

  deleteBrand(targetBrandId: string, actor: string = EASYOBS_META.authorId): boolean {
    if (targetBrandId === this.brandId) return false;
    const res = this.db.db.prepare("DELETE FROM brands WHERE id = ?").run(targetBrandId);
    if (Number(res.changes ?? 0) > 0) {
      this.db.db.prepare("DELETE FROM broadcast_state WHERE brand_id = ?").run(targetBrandId);
      this.db.db.prepare("DELETE FROM undo_history WHERE brand_id = ?").run(targetBrandId);
      this.recordAudit(actor, "brand:delete", `Deleted channel brand "${targetBrandId}"`);
      return true;
    }
    return false;
  }

  // --- Preview / On-Air / Undo / Panic State Machine ---

  async replacePreview(
    rawPayload: unknown,
    actor: string = EASYOBS_META.authorId
  ): Promise<BroadcastState> {
    const preview = NewsroomPayloadSchema.parse(rawPayload);

    // Auto-generate crisp QR data URL when QR overlay URL changes
    if (preview.qrOverlay.url) {
      const prevUrl = this.state.preview.qrOverlay.url;
      if (preview.qrOverlay.url !== prevUrl || !preview.qrOverlay.qrDataUrl) {
        preview.qrOverlay.qrDataUrl = await QRCode.toDataURL(preview.qrOverlay.url, {
          margin: 1,
          width: 240,
          color: { dark: "#0f172a", light: "#ffffff" }
        });
      }
    } else {
      preview.qrOverlay.qrDataUrl = "";
    }

    this.state = {
      ...this.state,
      preview,
      revision: this.state.revision + 1
    };
    this.persistState();
    this.recordAudit(
      actor,
      "preview:update",
      `Updated Preview (${preview.designId}, ${preview.aspectRatio})`
    );
    this.emit();
    return this.state;
  }

  pushLive(actor: string = EASYOBS_META.authorId): BroadcastState {
    const now = Date.now();
    this.db.db
      .prepare(
        "INSERT INTO undo_history (brand_id, on_air_json, created_at) VALUES (?, ?, ?)"
      )
      .run(this.brandId, JSON.stringify(this.state.onAir), now);

    this.db.db
      .prepare(
        `DELETE FROM undo_history
         WHERE brand_id = ?
           AND id NOT IN (
             SELECT id FROM undo_history WHERE brand_id = ? ORDER BY id DESC LIMIT ?
           )`
      )
      .run(this.brandId, this.brandId, MAX_UNDO_HISTORY);

    const nextOnAir: NewsroomPayload = {
      ...structuredClone(this.state.preview),
      lowerThird: {
        ...this.state.preview.lowerThird,
        shownAt: this.state.preview.lowerThird.visible ? now : 0
      },
      badges: {
        ...this.state.preview.badges,
        triggeredAt:
          this.state.preview.badges.justInEnabled ||
          this.state.preview.badges.breakingEnabled
            ? now
            : 0
      }
    };

    const undoDepth = this.countUndoDepth();
    this.state = {
      ...this.state,
      onAir: nextOnAir,
      onAirUpdatedAt: now,
      revision: this.state.revision + 1,
      undoDepth
    };
    this.persistState();
    this.reconcileAdsAndSchedules();
    this.recordAudit(
      actor,
      "live:push",
      `Pushed Preview to On-Air (${nextOnAir.designId}, "${nextOnAir.lowerThird.headline.slice(0, 48)}")`
    );
    this.emit();
    return this.state;
  }

  undoLive(actor: string = EASYOBS_META.authorId): BroadcastState {
    const row = this.db.db
      .prepare(
        "SELECT id, on_air_json FROM undo_history WHERE brand_id = ? ORDER BY id DESC LIMIT 1"
      )
      .get(this.brandId) as { id: number; on_air_json: string } | undefined;

    if (!row) {
      return this.state;
    }

    const previousOnAir = NewsroomPayloadSchema.parse(JSON.parse(row.on_air_json));
    this.db.db.prepare("DELETE FROM undo_history WHERE id = ?").run(row.id);

    this.state = {
      ...this.state,
      onAir: previousOnAir,
      onAirUpdatedAt: Date.now(),
      revision: this.state.revision + 1,
      undoDepth: this.countUndoDepth()
    };
    this.persistState();
    this.reconcileAdsAndSchedules();
    this.recordAudit(actor, "live:undo", "Reverted On-Air state to previous snapshot");
    this.emit();
    return this.state;
  }

  setPanicMode(
    panicMode: PanicMode,
    options?: { brbTitle?: string; brbSubtitle?: string; actor?: string }
  ): BroadcastState {
    const actor = options?.actor ?? EASYOBS_META.authorId;
    this.state = {
      ...this.state,
      panicMode,
      brbTitle:
        options?.brbTitle !== undefined
          ? sanitizeText(options.brbTitle, 120)
          : this.state.brbTitle,
      brbSubtitle:
        options?.brbSubtitle !== undefined
          ? sanitizeText(options.brbSubtitle, 200)
          : this.state.brbSubtitle,
      revision: this.state.revision + 1
    };
    this.persistState();
    this.adService.reconcileOnAir(this.brandId, this.state.onAir, this.state.panicMode);
    this.recordAudit(actor, "live:panic", `Panic mode set to "${panicMode}"`);
    this.emit();
    return this.state;
  }

  toggleLiveAdSlot(slotKey: AdSlotKey, enabled: boolean, actor = "ad_scheduler"): BroadcastState {
    const nextOnAir = structuredClone(this.state.onAir);
    if (slotKey === "lband") {
      nextOnAir.ads.lband.enabled = enabled;
    } else {
      nextOnAir.ads[slotKey].enabled = enabled;
    }
    this.state = {
      ...this.state,
      onAir: nextOnAir,
      revision: this.state.revision + 1
    };
    this.persistState();
    this.adService.reconcileOnAir(this.brandId, this.state.onAir, this.state.panicMode);
    this.recordAudit(actor, "ads:auto_toggle", `Ad slot "${slotKey}" set to ${enabled}`);
    this.emit();
    return this.state;
  }

  applyCueToPreview(cue: RundownCue, actor: string = EASYOBS_META.authorId): BroadcastState {
    const nextPreview = structuredClone(this.state.preview);
    if (cue.headline) {
      nextPreview.lowerThird.visible = true;
      nextPreview.lowerThird.headline = cue.headline;
    }
    nextPreview.lowerThird.subheadline = cue.subheadline;
    if (cue.reporterName) nextPreview.lowerThird.reporterName = cue.reporterName;
    if (cue.reporterRole) nextPreview.lowerThird.reporterRole = cue.reporterRole;

    nextPreview.badges.breakingEnabled = cue.breakingEnabled;
    if (cue.breakingText) nextPreview.badges.breakingText = cue.breakingText;

    nextPreview.infoCard.mode = cue.infoCardMode;
    if (cue.infoCardTitle) nextPreview.infoCard.title = cue.infoCardTitle;
    if (cue.infoCardQuote) nextPreview.infoCard.quoteText = cue.infoCardQuote;
    if (cue.infoCardAuthor) nextPreview.infoCard.quoteAuthor = cue.infoCardAuthor;
    if (cue.infoCardBullets.length > 0) nextPreview.infoCard.bullets = cue.infoCardBullets;

    // Optional cue ad slot toggle
    if (cue.adSlot !== "none") {
      if (cue.adSlot === "lband") {
        nextPreview.ads.lband.enabled = true;
      } else {
        nextPreview.ads[cue.adSlot].enabled = true;
      }
    }

    this.state = {
      ...this.state,
      preview: nextPreview,
      revision: this.state.revision + 1
    };
    this.persistState();
    this.recordAudit(actor, "rundown:cue", `Loaded rundown cue "${cue.title}" to Preview`);
    this.emit();
    return this.state;
  }

  exportThemeJson(): ThemeExport {
    const p = this.state.preview;
    return ThemeExportSchema.parse({
      schemaVersion: EASYOBS_META.schemaVersion,
      appId: EASYOBS_META.appId,
      author: EASYOBS_META.authorId,
      name: `${p.branding.channelName} Theme`,
      designId: p.designId,
      branding: p.branding,
      themeOverrides: p.themeOverrides
    });
  }

  importThemeJson(raw: unknown, actor: string = EASYOBS_META.authorId): BroadcastState {
    const parsed = ThemeExportSchema.parse(raw);
    const nextPreview = structuredClone(this.state.preview);
    nextPreview.designId = parsed.designId;
    nextPreview.branding = parsed.branding;
    nextPreview.themeOverrides = parsed.themeOverrides;

    this.state = {
      ...this.state,
      preview: nextPreview,
      revision: this.state.revision + 1
    };
    this.persistState();
    this.recordAudit(actor, "theme:import", `Imported custom theme "${parsed.name}"`);
    this.emit();
    return this.state;
  }

  applyRssItems(rssItems: TickerItem[]): BroadcastState {
    const cleanItems = rssItems.slice(0, 40);
    this.state = {
      ...this.state,
      preview: {
        ...this.state.preview,
        ticker: {
          ...this.state.preview.ticker,
          rssItems: cleanItems
        }
      },
      onAir: {
        ...this.state.onAir,
        ticker: {
          ...this.state.onAir.ticker,
          rssItems: cleanItems
        }
      },
      revision: this.state.revision + 1
    };
    this.persistState();
    this.emit();
    return this.state;
  }

  listAuditLogs(limit = 50, actionFilter?: string): AuditLogEntry[] {
    const rows = actionFilter
      ? (this.db.db
          .prepare(
            "SELECT id, actor, action, summary, created_at FROM audit_logs WHERE action LIKE ? ORDER BY id DESC LIMIT ?"
          )
          .all(`${actionFilter}%`, limit) as Array<{
          id: number;
          actor: string;
          action: string;
          summary: string;
          created_at: number;
        }>)
      : (this.db.db
          .prepare(
            "SELECT id, actor, action, summary, created_at FROM audit_logs ORDER BY id DESC LIMIT ?"
          )
          .all(limit) as Array<{
          id: number;
          actor: string;
          action: string;
          summary: string;
          created_at: number;
        }>);

    return rows.map((r) => ({
      id: r.id,
      actor: r.actor,
      action: r.action,
      summary: r.summary,
      createdAt: r.created_at
    }));
  }

  recordExternalAudit(actor: string, action: string, summary: string): void {
    this.recordAudit(actor, action, summary);
  }

  private reconcileAdsAndSchedules(): void {
    this.adService.reconcileOnAir(this.brandId, this.state.onAir, this.state.panicMode);
    this.adService.syncSchedules(this.state.onAir.ads.schedules, (slotKey, enabled) => {
      this.toggleLiveAdSlot(slotKey, enabled, "ad_scheduler");
    });
  }

  private resolveActiveBrand(): { id: string; name: string } {
    const active = this.db.db
      .prepare("SELECT id, name FROM brands WHERE is_active = 1 LIMIT 1")
      .get() as { id: string; name: string } | undefined;
    if (active) return active;

    const first = this.db.db
      .prepare("SELECT id, name FROM brands ORDER BY created_at ASC LIMIT 1")
      .get() as { id: string; name: string } | undefined;
    if (first) {
      this.db.db.prepare("UPDATE brands SET is_active = 1 WHERE id = ?").run(first.id);
      return first;
    }

    const id = "kawsar_easyobs_default_brand";
    const name = "easyOBS নিউজ ২৪";
    this.db.db
      .prepare("INSERT OR REPLACE INTO brands (id, name, is_active, created_at) VALUES (?, ?, 1, ?)")
      .run(id, name, Date.now());
    return { id, name };
  }

  private countUndoDepth(): number {
    const row = this.db.db
      .prepare("SELECT COUNT(*) as total FROM undo_history WHERE brand_id = ?")
      .get(this.brandId) as { total: number } | undefined;
    return Number(row?.total ?? 0);
  }

  private loadOrInitializeBrandState(brandId: string, brandName: string): BroadcastState {
    const row = this.db.db
      .prepare("SELECT state_json FROM broadcast_state WHERE brand_id = ?")
      .get(brandId) as { state_json: string } | undefined;

    if (row?.state_json) {
      try {
        const parsed = BroadcastStateSchema.parse(JSON.parse(row.state_json));
        return {
          ...parsed,
          brandId,
          brandName,
          undoDepth: this.countUndoDepth()
        };
      } catch {
        // Fall through to safe fresh defaults if stored JSON is corrupted
      }
    }

    const defaultPayload = createDefaultNewsroomPayload(brandName);
    const initial = BroadcastStateSchema.parse({
      schemaVersion: EASYOBS_META.schemaVersion,
      instanceId: `${EASYOBS_META.obsIdPrefix}studio_main`,
      ownerId: EASYOBS_META.authorId,
      brandId,
      brandName,
      preview: structuredClone(defaultPayload),
      onAir: structuredClone(defaultPayload),
      panicMode: "none",
      onAirUpdatedAt: Date.now(),
      revision: 1,
      undoDepth: 0
    });
    this.state = initial;
    this.persistState();
    return initial;
  }

  private persistState(): void {
    this.db.db
      .prepare(
        "INSERT OR REPLACE INTO broadcast_state (brand_id, state_json, updated_at) VALUES (?, ?, ?)"
      )
      .run(this.brandId, JSON.stringify(this.state), Date.now());
  }

  private recordAudit(actor: string, action: string, summary: string): void {
    this.db.db
      .prepare(
        "INSERT INTO audit_logs (actor, action, summary, created_at) VALUES (?, ?, ?, ?)"
      )
      .run(actor, action, summary, Date.now());
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }
}
