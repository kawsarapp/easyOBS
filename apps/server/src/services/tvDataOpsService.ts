import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import {
  BANGLADESH_64_DISTRICTS,
  DataOverlayState,
  EASYOBS_META,
  GeneratedStinger,
  HardwareActionId,
  MidiMapping,
  PlayoutItem,
  PrayerTimesSnapshot,
  TvDataOpsState,
  TvDataOpsStateSchema,
  createDefaultTvDataOpsState,
  sanitizeHexColor,
  sanitizeText
} from "@kawsar/shared";
import { generateBrandedStingerWebm, isFfmpegInstalled } from "@kawsar/media-worker";
import { EasyObsDatabase } from "../db/database.js";
import { buildZipArchive, ZipEntryInput } from "./zipBuilder.js";

export type TvDataListener = (state: TvDataOpsState) => void;
export type PlayoutAdvanceCallback = (item: PlayoutItem, obsSourceName: string) => void;

const BN_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
function toBnDigits(s: string): string {
  return s.replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

function formatHour12Bn(decimalHours: number): string {
  let h24 = Math.floor(decimalHours) % 24;
  if (h24 < 0) h24 += 24;
  const mins = Math.round((decimalHours - Math.floor(decimalHours)) * 60) % 60;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return toBnDigits(`${String(h12).padStart(2, "0")}:${String(mins).padStart(2, "0")}`);
}

/**
 * Pure astronomical Islamic Prayer, Sahri & Iftar calculator for Bangladesh (UTC+6,
 * Karachi/Islamic Foundation 18° Fajr & Isha, Hanafi Asr). Works 100% offline.
 */
export function calculateBangladeshPrayerTimes(
  lat: number,
  lon: number,
  now = new Date()
): PrayerTimesSnapshot {
  const tzOffset = 6; // BST UTC+6
  const startOfYear = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
  const dayOfYear = Math.floor((now.getTime() - startOfYear.getTime()) / 86_400_000) + 1;
  const rad = Math.PI / 180;
  const deg = 180 / Math.PI;

  const gamma = ((2 * Math.PI) / 365) * (dayOfYear - 1);
  const eqTimeMin =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma));
  const declRad =
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma) -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma);

  const solarNoon = 12 + tzOffset - lon / 15 - eqTimeMin / 60;

  const hourAngleForAlt = (altDeg: number): number => {
    const cosH =
      (Math.sin(altDeg * rad) - Math.sin(lat * rad) * Math.sin(declRad)) /
      (Math.cos(lat * rad) * Math.cos(declRad));
    const clamped = Math.max(-1, Math.min(1, cosH));
    return (Math.acos(clamped) * deg) / 15;
  };

  const fajrH = solarNoon - hourAngleForAlt(-18);
  const sunriseH = solarNoon - hourAngleForAlt(-0.833);
  const dhuhrH = solarNoon + 2 / 60;
  // Hanafi Asr shadow factor = 2
  const asrAltDeg = Math.atan(1 / (2 + Math.tan(Math.abs(lat * rad - declRad)))) * deg;
  const asrH = solarNoon + hourAngleForAlt(asrAltDeg);
  const maghribH = solarNoon + hourAngleForAlt(-0.833) + 2 / 60;
  const ishaH = solarNoon + hourAngleForAlt(-18);
  const sahriH = fajrH - 6 / 60;

  const bstNowHours = ((now.getUTCHours() + tzOffset) % 24) + now.getUTCMinutes() / 60;
  const schedule: Array<{ nameBn: string; h: number }> = [
    { nameBn: "ফজর / সেহরি", h: fajrH },
    { nameBn: "যোহর", h: dhuhrH },
    { nameBn: "আসর", h: asrH },
    { nameBn: "মাগরিব / ইফতার", h: maghribH },
    { nameBn: "এশা", h: ishaH }
  ];
  const nextItem = schedule.find((s) => s.h > bstNowHours) ?? schedule[0]!;

  return {
    fajr: formatHour12Bn(fajrH),
    sunrise: formatHour12Bn(sunriseH),
    dhuhr: formatHour12Bn(dhuhrH),
    asr: formatHour12Bn(asrH),
    maghrib: formatHour12Bn(maghribH),
    isha: formatHour12Bn(ishaH),
    sahriEnd: formatHour12Bn(sahriH),
    iftarTime: formatHour12Bn(maghribH),
    nextPrayerNameBn: nextItem.nameBn,
    nextPrayerTime: formatHour12Bn(nextItem.h),
    calculatedDate: now.toISOString().slice(0, 10)
  };
}

function wmoCodeToBangla(code: number): string {
  if (code === 0) return "পরিষ্কার আকাশ";
  if (code <= 3) return "আংশিক মেঘলা";
  if (code <= 48) return "কুয়াশাচ্ছন্ন";
  if (code <= 67) return "বৃষ্টিপাত";
  if (code <= 82) return "ভারী বর্ষণ";
  if (code >= 95) return "বজ্রবৃষ্টি";
  return "স্বাভাবিক আবহাওয়া";
}

export function parseCsvTable(rawCsv: string): string[][] {
  const rows: string[][] = [];
  const lines = rawCsv.replace(/\r\n/g, "\n").split("\n");
  for (const line of lines) {
    if (!line.trim()) continue;
    const cols: string[] = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i]!;
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === "," && !inQuotes) {
        cols.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
    cols.push(current.trim());
    rows.push(cols);
  }
  return rows;
}

/**
 * Phase 9 Engine (`v2.0.0`): Election/Budget/Market Data Overlays,
 * 64-District Auto Weather & Offline Prayer/Iftar Times, Google Sheets/CSV Sync,
 * Custom Branded WebM Stinger Generator, 24/7 Playout Scheduler, MIDI/Hardware
 * Mappings & Full Studio Snapshot Backup/Restore.
 */
export class TvDataOpsService {
  private readonly db: EasyObsDatabase;
  private readonly dataDir: string;
  private readonly uploadsRoot: string;
  private readonly fontsDir: string;
  private brandId: string;
  private state: TvDataOpsState;
  private listeners = new Set<TvDataListener>();
  private playoutTimer: ReturnType<typeof setTimeout> | null = null;
  private playoutCallback: PlayoutAdvanceCallback | null = null;

  constructor(params: {
    db: EasyObsDatabase;
    dataDir: string;
    uploadsRoot: string;
    fontsDir: string;
    initialBrandId?: string;
  }) {
    this.db = params.db;
    this.dataDir = params.dataDir;
    this.uploadsRoot = params.uploadsRoot;
    this.fontsDir = params.fontsDir;
    this.brandId = params.initialBrandId ?? "kawsar_easyobs_default_brand";
    this.state = this.loadOrInit(this.brandId);
    this.recomputePrayerTimesForCurrentDistrict();
  }

  onChange(listener: TvDataListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  onPlayoutAdvance(cb: PlayoutAdvanceCallback): void {
    this.playoutCallback = cb;
  }

  getState(): TvDataOpsState {
    return this.state;
  }

  switchBrand(brandId: string): TvDataOpsState {
    this.stopPlayout();
    this.brandId = brandId;
    this.state = this.loadOrInit(brandId);
    this.recomputePrayerTimesForCurrentDistrict();
    this.emit();
    return this.state;
  }

  // --- F-DATA-01: Live Election / Budget / Market Data Overlay ---

  updateDataOverlay(patch: Partial<DataOverlayState>): TvDataOpsState {
    const next = structuredClone(this.state);
    next.dataOverlay = {
      ...next.dataOverlay,
      ...patch
    };
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();
    return this.state;
  }

  adjustPartySeats(partyId: string, deltaSeats: number, deltaLeading = 0): TvDataOpsState {
    const next = structuredClone(this.state);
    const party = next.dataOverlay.parties.find((p) => p.id === partyId);
    if (!party) return this.state;
    party.seats = Math.max(0, party.seats + deltaSeats);
    party.leadingSeats = Math.max(0, party.leadingSeats + deltaLeading);
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();
    return this.state;
  }

  // --- F-DATA-02: 64-District Bangladesh Auto Weather & Prayer/Iftar Countdown ---

  recomputePrayerTimesForCurrentDistrict(): void {
    const dist =
      BANGLADESH_64_DISTRICTS.find((d) => d.id === this.state.weatherPrayer.districtId) ??
      BANGLADESH_64_DISTRICTS[0]!;
    this.state.weatherPrayer.districtNameBn = dist.nameBn;
    this.state.weatherPrayer.prayer = calculateBangladeshPrayerTimes(dist.lat, dist.lon);
  }

  async syncDistrictWeatherAndPrayer(params: {
    districtId?: string;
    showPrayerBadgeOnAir?: boolean;
    showMarketStripOnAir?: boolean;
    fetchLiveWeather?: boolean;
  }): Promise<{ weatherFetched: boolean; state: TvDataOpsState }> {
    const next = structuredClone(this.state);
    const targetId = params.districtId ?? next.weatherPrayer.districtId;
    const dist =
      BANGLADESH_64_DISTRICTS.find((d) => d.id === targetId) ?? BANGLADESH_64_DISTRICTS[0]!;

    next.weatherPrayer.districtId = dist.id;
    next.weatherPrayer.districtNameBn = dist.nameBn;
    next.weatherPrayer.prayer = calculateBangladeshPrayerTimes(dist.lat, dist.lon);

    if (params.showPrayerBadgeOnAir !== undefined) {
      next.weatherPrayer.showPrayerBadgeOnAir = params.showPrayerBadgeOnAir;
    }
    if (params.showMarketStripOnAir !== undefined) {
      next.weatherPrayer.showMarketStripOnAir = params.showMarketStripOnAir;
    }

    let weatherFetched = false;
    if (params.fetchLiveWeather !== false) {
      try {
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${dist.lat}&longitude=${dist.lon}&current=temperature_2m,relative_humidity_2m,weather_code&timezone=Asia%2FDhaka`;
        const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
        if (res.ok) {
          const d = (await res.json()) as {
            current?: {
              temperature_2m?: number;
              relative_humidity_2m?: number;
              weather_code?: number;
            };
          };
          if (typeof d.current?.temperature_2m === "number") {
            next.weatherPrayer.temperatureC = Math.round(d.current.temperature_2m);
            next.weatherPrayer.humidityPercent = Math.round(
              d.current.relative_humidity_2m ?? 60
            );
            next.weatherPrayer.weatherConditionBn = wmoCodeToBangla(
              d.current.weather_code ?? 0
            );
            next.weatherPrayer.lastWeatherSyncAt = Date.now();
            weatherFetched = true;
          }
        }
      } catch {
        // Offline-first: prayer calculation still succeeds accurately!
      }
    }

    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();
    return { weatherFetched, state: this.state };
  }

  // --- F-DATA-03: Google Sheets / CSV Live Data Sync ---

  async syncFromCsv(params: {
    csvUrl?: string;
    csvText?: string;
    target: "election" | "market" | "ticker";
  }): Promise<{
    rowsSynced: number;
    tickerRows: Array<{ text: string; source: string }>;
    state: TvDataOpsState;
  }> {
    let raw = params.csvText ?? "";
    if (!raw.trim() && params.csvUrl && /^https?:\/\//i.test(params.csvUrl)) {
      const res = await fetch(params.csvUrl, { signal: AbortSignal.timeout(6000) });
      if (!res.ok) {
        throw new Error(`CSV fetch failed (HTTP ${res.status})`);
      }
      raw = await res.text();
    }

    const parsedRows = parseCsvTable(raw);
    if (parsedRows.length === 0) {
      throw new Error("CSV ডেটা খালি বা ফরম্যাট সঠিক নয়");
    }

    // Skip header row when column 0 looks like a title header
    const firstCell = (parsedRows[0]?.[0] ?? "").toLowerCase();
    const dataRows =
      firstCell === "name" ||
      firstCell === "party" ||
      firstCell === "label" ||
      firstCell === "headline" ||
      firstCell === "title"
        ? parsedRows.slice(1)
        : parsedRows;

    const next = structuredClone(this.state);
    const tickerRows: Array<{ text: string; source: string }> = [];

    if (params.target === "election" && dataRows.length > 0) {
      const palette = ["#16a34a", "#2563eb", "#d97706", "#dc2626", "#7c3aed", "#0891b2"];
      next.dataOverlay.parties = dataRows.slice(0, 10).map((r, i) => ({
        id: `csv_p_${i + 1}`,
        name: sanitizeText(r[0] || `দল ${i + 1}`, 60),
        shortName: sanitizeText((r[0] || `দল ${i + 1}`).slice(0, 14), 20),
        seats: Math.max(0, Number.parseInt(r[1] ?? "0", 10) || 0),
        leadingSeats: Math.max(0, Number.parseInt(r[2] ?? "0", 10) || 0),
        voteSharePercent: Math.max(0, Math.min(100, Number.parseFloat(r[3] ?? "0") || 0)),
        color: sanitizeHexColor(r[4] || palette[i % palette.length]!, palette[i % palette.length]!)
      }));
    } else if (params.target === "market" && dataRows.length > 0) {
      next.dataOverlay.marketItems = dataRows.slice(0, 12).map((r, i) => {
        const dir = r[3] === "up" || r[3] === "down" ? r[3] : "flat";
        return {
          id: `csv_m_${i + 1}`,
          label: sanitizeText(r[0] || `আইটেম ${i + 1}`, 60),
          value: sanitizeText(r[1] || "০", 40),
          change: sanitizeText(r[2] || "", 30),
          direction: dir
        };
      });
    } else if (params.target === "ticker") {
      for (const r of dataRows.slice(0, 20)) {
        const txt = sanitizeText(r[0] || "", 200);
        if (txt) {
          tickerRows.push({ text: txt, source: sanitizeText(r[1] || "Sheet Sync", 40) });
        }
      }
    }

    next.sheetSync = {
      csvUrl: params.csvUrl ? sanitizeText(params.csvUrl, 300) : next.sheetSync.csvUrl,
      target: params.target,
      lastSyncAt: Date.now(),
      lastRowCount: dataRows.length,
      lastError: ""
    };
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();

    return { rowsSynced: dataRows.length, tickerRows, state: this.state };
  }

  // --- F-TV-01: Custom Branded Logo Stinger Generator (WebM Alpha) ---

  async createBrandedStinger(params: {
    label?: string;
    channelName: string;
    primaryColor: string;
    accentColor: string;
  }): Promise<{ stinger: GeneratedStinger; state: TvDataOpsState }> {
    if (!isFfmpegInstalled()) {
      throw new Error("FFmpeg পাওয়া যায়নি — Stinger জেনারেট করতে FFmpeg প্রয়োজন");
    }
    const id = `${EASYOBS_META.obsIdPrefix}stinger_${crypto.randomBytes(4).toString("hex")}`;
    const stingersDir = path.join(this.uploadsRoot, "stingers");
    fs.mkdirSync(stingersDir, { recursive: true });
    const filename = `${id}.webm`;
    const outputPath = path.join(stingersDir, filename);

    const res = await generateBrandedStingerWebm({
      outputPath,
      channelName: sanitizeText(params.channelName, 60) || "easyOBS",
      primaryColor: sanitizeHexColor(params.primaryColor, "#b91c1c"),
      accentColor: sanitizeHexColor(params.accentColor, "#facc15"),
      fontsDir: this.fontsDir
    });

    const stinger: GeneratedStinger = {
      id,
      label: sanitizeText(params.label || `${params.channelName} TV Wipe Stinger`, 80),
      primaryColor: sanitizeHexColor(params.primaryColor, "#b91c1c"),
      accentColor: sanitizeHexColor(params.accentColor, "#facc15"),
      filename,
      url: `/uploads/stingers/${filename}`,
      sizeBytes: res.sizeBytes,
      createdAt: Date.now()
    };

    const next = structuredClone(this.state);
    next.stingers = [stinger, ...next.stingers].slice(0, 15);
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();
    return { stinger, state: this.state };
  }

  // --- F-TV-02: 24/7 Virtual TV Channel Playout Scheduler ---

  addPlayoutItem(item: Omit<PlayoutItem, "id">): TvDataOpsState {
    const next = structuredClone(this.state);
    next.playout.items.push({
      id: `${EASYOBS_META.obsIdPrefix}pl_${crypto.randomBytes(4).toString("hex")}`,
      title: sanitizeText(item.title, 100),
      mediaPath: sanitizeText(item.mediaPath, 300),
      durationSec: Math.max(5, Math.min(14400, Math.round(item.durationSec))),
      kind: item.kind
    });
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();
    return this.state;
  }

  removePlayoutItem(id: string): TvDataOpsState {
    const next = structuredClone(this.state);
    next.playout.items = next.playout.items.filter((i) => i.id !== id);
    if (next.playout.currentIndex >= next.playout.items.length) {
      next.playout.currentIndex = 0;
    }
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();
    return this.state;
  }

  startPlayout(): TvDataOpsState {
    if (this.state.playout.items.length === 0) return this.state;
    this.stopPlayout();
    const next = structuredClone(this.state);
    next.playout.running = true;
    next.playout.startedAt = Date.now();
    if (next.playout.currentIndex >= next.playout.items.length) {
      next.playout.currentIndex = 0;
    }
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();
    this.dispatchCurrentPlayoutItem();
    return this.state;
  }

  nextPlayoutItem(): TvDataOpsState {
    if (this.state.playout.items.length === 0) return this.state;
    const next = structuredClone(this.state);
    const nextIdx = next.playout.currentIndex + 1;
    if (nextIdx >= next.playout.items.length) {
      if (next.playout.loop) {
        next.playout.currentIndex = 0;
      } else {
        next.playout.running = false;
      }
    } else {
      next.playout.currentIndex = nextIdx;
    }
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();
    if (next.playout.running) {
      this.dispatchCurrentPlayoutItem();
    }
    return this.state;
  }

  stopPlayout(): TvDataOpsState {
    if (this.playoutTimer) {
      clearTimeout(this.playoutTimer);
      this.playoutTimer = null;
    }
    if (!this.state.playout.running) return this.state;
    const next = structuredClone(this.state);
    next.playout.running = false;
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();
    return this.state;
  }

  private dispatchCurrentPlayoutItem(): void {
    if (this.playoutTimer) clearTimeout(this.playoutTimer);
    const item = this.state.playout.items[this.state.playout.currentIndex];
    if (!item || !this.state.playout.running) return;
    this.playoutCallback?.(item, this.state.playout.obsMediaSourceName);
    this.playoutTimer = setTimeout(() => {
      if (this.state.playout.running) {
        this.nextPlayoutItem();
      }
    }, item.durationSec * 1000);
    this.playoutTimer.unref();
  }

  // --- F-HW-01: MIDI / Foot-Pedal Mappings ---

  updateMidiMappings(mappings: MidiMapping[]): TvDataOpsState {
    const next = structuredClone(this.state);
    next.midiMappings = mappings;
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();
    return this.state;
  }

  // --- F-OPS-01: 1-Click Full Studio Snapshot Backup ZIP & Cloud Sync ---

  setCloudSyncFolder(folderPath: string): TvDataOpsState {
    const next = structuredClone(this.state);
    next.backup.cloudSyncFolderPath = sanitizeText(folderPath, 300);
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();
    return this.state;
  }

  createFullStudioBackupZip(): {
    filename: string;
    buffer: Buffer;
    entryCount: number;
    cloudCopiedPath: string;
    state: TvDataOpsState;
  } {
    const ts = new Date().toISOString().replace(/[:.]/g, "-");
    const filename = `${EASYOBS_META.obsIdPrefix}full_backup_${ts}.zip`;
    const entries: ZipEntryInput[] = [];

    // Flush WAL into main DB file before snapshotting
    try {
      this.db.db.exec("PRAGMA wal_checkpoint(TRUNCATE);");
    } catch {
      // ignore if checkpoint busy
    }

    const dbPath = path.join(this.dataDir, EASYOBS_META.dbFilename);
    if (fs.existsSync(dbPath)) {
      entries.push({
        name: EASYOBS_META.dbFilename,
        content: fs.readFileSync(dbPath)
      });
    }

    // Include brand logos, ads, fonts & audio uploads (skip large temp video clips to keep snapshots fast)
    const uploadDirs = ["logos", "ads", "fonts", "audio", "stingers"];
    for (const sub of uploadDirs) {
      const dirPath = path.join(this.uploadsRoot, sub);
      if (!fs.existsSync(dirPath)) continue;
      for (const f of fs.readdirSync(dirPath)) {
        const full = path.join(dirPath, f);
        try {
          const st = fs.statSync(full);
          if (st.isFile() && st.size <= 15 * 1024 * 1024) {
            entries.push({
              name: `uploads/${sub}/${f}`,
              content: fs.readFileSync(full)
            });
          }
        } catch {
          // skip unreadable file
        }
      }
    }

    const manifest = {
      appName: EASYOBS_META.appName,
      appId: EASYOBS_META.appId,
      authorId: EASYOBS_META.authorId,
      version: EASYOBS_META.version,
      schemaVersion: this.db.getSchemaVersion(),
      createdAt: new Date().toISOString(),
      platform: process.platform,
      fileCount: entries.length + 1
    };
    entries.unshift({
      name: "manifest.json",
      content: JSON.stringify(manifest, null, 2)
    });

    const buffer = buildZipArchive(entries);

    let cloudCopiedPath = "";
    const cloudDir = this.state.backup.cloudSyncFolderPath.trim();
    if (cloudDir) {
      try {
        fs.mkdirSync(cloudDir, { recursive: true });
        cloudCopiedPath = path.join(cloudDir, filename);
        fs.writeFileSync(cloudCopiedPath, buffer);
      } catch {
        cloudCopiedPath = "";
      }
    }

    const next = structuredClone(this.state);
    next.backup.lastBackupAt = Date.now();
    next.backup.lastBackupFilename = filename;
    next.backup.lastBackupSizeBytes = buffer.length;
    next.backup.lastCloudSyncNote = cloudCopiedPath
      ? `ক্লাউড ফোল্ডারে কপি হয়েছে: ${cloudCopiedPath}`
      : "";
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();

    return {
      filename,
      buffer,
      entryCount: entries.length,
      cloudCopiedPath,
      state: this.state
    };
  }

  verifyBackupZip(zipBuf: Buffer): {
    valid: boolean;
    entryNames: string[];
    manifest: Record<string, unknown> | null;
    hasSqliteDb: boolean;
  } {
    const entryNames: string[] = [];
    let manifest: Record<string, unknown> | null = null;
    let hasSqliteDb = false;

    let cursor = 0;
    while (cursor + 30 <= zipBuf.length && zipBuf.readUInt32LE(cursor) === 0x04034b50) {
      const compSize = zipBuf.readUInt32LE(cursor + 18);
      const nameLen = zipBuf.readUInt16LE(cursor + 26);
      const extraLen = zipBuf.readUInt16LE(cursor + 28);
      const name = zipBuf.subarray(cursor + 30, cursor + 30 + nameLen).toString("utf8");
      const dataStart = cursor + 30 + nameLen + extraLen;
      const inflated = zlib.inflateRawSync(zipBuf.subarray(dataStart, dataStart + compSize));
      entryNames.push(name);
      if (name === "manifest.json") {
        manifest = JSON.parse(inflated.toString("utf8")) as Record<string, unknown>;
      } else if (name === EASYOBS_META.dbFilename) {
        hasSqliteDb = inflated.subarray(0, 15).toString("utf8") === "SQLite format 3";
      }
      cursor = dataStart + compSize;
    }

    return {
      valid: Boolean(manifest && hasSqliteDb),
      entryNames,
      manifest,
      hasSqliteDb
    };
  }

  dispose(): void {
    if (this.playoutTimer) clearTimeout(this.playoutTimer);
  }

  private loadOrInit(brandId: string): TvDataOpsState {
    const row = this.db.db
      .prepare("SELECT state_json FROM tvdata_ops_state WHERE brand_id = ?")
      .get(brandId) as { state_json: string } | undefined;
    if (row?.state_json) {
      try {
        const parsed = TvDataOpsStateSchema.parse(JSON.parse(row.state_json));
        return { ...parsed, brandId };
      } catch {
        // fallback cleanly
      }
    }
    const fresh = createDefaultTvDataOpsState(brandId);
    this.state = fresh;
    this.persist();
    return fresh;
  }

  private persist(): void {
    this.db.db
      .prepare(
        "INSERT OR REPLACE INTO tvdata_ops_state (brand_id, state_json, updated_at) VALUES (?, ?, ?)"
      )
      .run(this.brandId, JSON.stringify(this.state), Date.now());
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }
}

export type { HardwareActionId };
