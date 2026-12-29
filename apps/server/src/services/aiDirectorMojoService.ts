import { ChildProcess, spawn, spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  AiDirectorMojoState,
  AiDirectorMojoStateSchema,
  AutoDirectorConfig,
  EASYOBS_META,
  MojoSubmission,
  ViralSpikeEvent,
  WhisperTranslationState,
  createDefaultAiDirectorMojoState,
  sanitizeMultilineText,
  sanitizeText,
  sanitizeUrl
} from "@kawsar/shared";
import {
  exportVerticalReelClip,
  generateDemoSourceClip,
  isFfmpegInstalled
} from "@kawsar/media-worker";
import { EasyObsDatabase } from "../db/database.js";

export type AiDirectorListener = (state: AiDirectorMojoState) => void;

const BN_TO_EN_GLOSSARY: Array<[RegExp, string]> = [
  [/ব্রেকিং নিউজ/gi, "Breaking News"],
  [/সরাসরি/gi, "LIVE"],
  [/ঢাকা/gi, "Dhaka"],
  [/চট্টগ্রাম/gi, "Chattogram"],
  [/বাংলাদেশ/gi, "Bangladesh"],
  [/ক্রিকেট/gi, "Cricket"],
  [/ফুটবল/gi, "Football"],
  [/নির্বাচন/gi, "Election"],
  [/সংবাদ/gi, "News"],
  [/দর্শক/gi, "Viewers"],
  [/শুভ সন্ধ্যা/gi, "Good evening"],
  [/স্বাগতম/gi, "Welcome"],
  [/ধন্যবাদ/gi, "Thank you"],
  [/বড় জয়/gi, "Big Victory"],
  [/ছক্কা/gi, "SIX"],
  [/গোল/gi, "GOAL"]
];

const EN_TO_BN_GLOSSARY: Array<[RegExp, string]> = [
  [/breaking news/gi, "ব্রেকিং নিউজ"],
  [/\blive\b/gi, "সরাসরি"],
  [/dhaka/gi, "ঢাকা"],
  [/bangladesh/gi, "বাংলাদেশ"],
  [/cricket/gi, "ক্রিকেট"],
  [/football/gi, "ফুটবল"],
  [/good evening/gi, "শুভ সন্ধ্যা"],
  [/welcome/gi, "স্বাগতম"],
  [/thank you/gi, "ধন্যবাদ"],
  [/news/gi, "সংবাদ"]
];

function detectBinaryPath(binaryName: string): string | null {
  const probe = spawnSync(binaryName, ["--version"], { timeout: 2500, shell: false });
  if (probe.status === 0) return binaryName;

  // Check common Linux user-local / Windows paths
  const extraPaths =
    process.platform === "win32"
      ? [
          path.join(process.env["ProgramFiles"] ?? "C:\\Program Files", "cloudflared", `${binaryName}.exe`),
          path.join(os.homedir(), ".local", "bin", `${binaryName}.exe`)
        ]
      : [
          path.join(os.homedir(), ".local", "bin", binaryName),
          `/usr/local/bin/${binaryName}`,
          `/usr/bin/${binaryName}`
        ];

  for (const candidate of extraPaths) {
    if (fs.existsSync(candidate)) {
      const check = spawnSync(candidate, ["--version"], { timeout: 2500, shell: false });
      if (check.status === 0) return candidate;
    }
  }
  return null;
}

/**
 * Phase 8 Engine: AI Auto Camera Director, Instant News Script/SEO Generator,
 * Offline Whisper.cpp + Bilingual Translation, Viral Burned-In Bangla 9:16 Reels,
 * Telegram/WhatsApp MoJo Reporter Bot & 1-Click Cloudflare/Tailscale HTTPS Tunnel.
 */
export class AiDirectorMojoService {
  private readonly db: EasyObsDatabase;
  private readonly uploadsRoot: string;
  private readonly fontsDir: string;
  private readonly port: number;
  private brandId: string;
  private state: AiDirectorMojoState;
  private listeners = new Set<AiDirectorListener>();

  private telegramTimer: ReturnType<typeof setInterval> | null = null;
  private telegramUpdateOffset = 0;
  private tunnelProc: ChildProcess | null = null;
  private chatBurstTimestamps: number[] = [];

  constructor(params: {
    db: EasyObsDatabase;
    uploadsRoot: string;
    fontsDir: string;
    port: number;
    initialBrandId?: string;
  }) {
    this.db = params.db;
    this.uploadsRoot = params.uploadsRoot;
    this.fontsDir = params.fontsDir;
    this.port = params.port;
    this.brandId = params.initialBrandId ?? "kawsar_easyobs_default_brand";
    this.state = this.loadOrInit(this.brandId);
    this.refreshTunnelBinaries();
  }

  onChange(listener: AiDirectorListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getState(): AiDirectorMojoState {
    return this.state;
  }

  switchBrand(brandId: string): AiDirectorMojoState {
    this.stopTelegramPoller();
    this.brandId = brandId;
    this.state = this.loadOrInit(brandId);
    this.refreshTunnelBinaries();
    this.emit();
    return this.state;
  }

  // --- F-AI-04: AI Auto Camera / Active-Speaker Director ---

  updateDirectorConfig(patch: Partial<AutoDirectorConfig>): AiDirectorMojoState {
    const next = structuredClone(this.state);
    next.director = { ...next.director, ...patch };
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();
    return this.state;
  }

  evaluateSpeakerSwitch(params: {
    peerId: string;
    peerName: string;
    speaking: boolean;
    forceNow?: boolean;
  }): {
    switched: boolean;
    targetSpotlightPeerId: string | null;
    targetObsScene: string | null;
    state: AiDirectorMojoState;
  } {
    const dir = this.state.director;
    if (!dir.enabled || !params.speaking) {
      return {
        switched: false,
        targetSpotlightPeerId: null,
        targetObsScene: null,
        state: this.state
      };
    }

    const now = Date.now();
    const cooldownMs = dir.cooldownSeconds * 1000;
    if (
      !params.forceNow &&
      dir.lastSwitchedPeerId === params.peerId &&
      now - dir.lastSwitchedAt < cooldownMs
    ) {
      return {
        switched: false,
        targetSpotlightPeerId: null,
        targetObsScene: null,
        state: this.state
      };
    }
    if (!params.forceNow && now - dir.lastSwitchedAt < cooldownMs) {
      return {
        switched: false,
        targetSpotlightPeerId: null,
        targetObsScene: null,
        state: this.state
      };
    }

    const mappedScene = dir.speakerSceneMap[params.peerId] ?? null;
    const next = structuredClone(this.state);
    next.director.lastSwitchedPeerId = params.peerId;
    next.director.lastSwitchedPeerName = sanitizeText(params.peerName, 80);
    next.director.lastSwitchedAt = now;
    next.director.switchCount += 1;
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();

    return {
      switched: true,
      targetSpotlightPeerId: dir.switchGuestSpotlight ? params.peerId : null,
      targetObsScene: dir.switchObsScenes ? mappedScene : null,
      state: this.state
    };
  }

  // --- F-AI-05: AI Instant News Script, Ticker & SEO Generator ---

  async generateNewsPackage(params: {
    rawText: string;
    sourceUrl?: string;
    provider?: "offline_heuristic" | "ollama_local" | "openai_compatible";
    endpointUrl?: string;
    modelName?: string;
  }): Promise<AiDirectorMojoState> {
    let input = sanitizeMultilineText(params.rawText, 4000);

    // Optionally fetch readable text from a provided news URL
    if (!input && params.sourceUrl && /^https?:\/\//i.test(params.sourceUrl)) {
      try {
        const res = await fetch(params.sourceUrl, { signal: AbortSignal.timeout(5000) });
        if (res.ok) {
          const html = await res.text();
          const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "";
          const stripped = html
            .replace(/<script[\s\S]*?<\/script>/gi, " ")
            .replace(/<style[\s\S]*?<\/style>/gi, " ")
            .replace(/<[^>]+>/g, " ")
            .replace(/\s+/g, " ")
            .trim();
          input = sanitizeMultilineText(`${title}\n${stripped.slice(0, 1500)}`, 4000);
        }
      } catch {
        // Offline graceful fallback
      }
    }

    const provider = params.provider ?? this.state.newsDraft.provider;
    const endpointUrl = params.endpointUrl ?? this.state.newsDraft.endpointUrl;
    const modelName = params.modelName ?? this.state.newsDraft.modelName;

    // Split into clean sentences (supports Bengali Dari `।` as well as `.` / `!` / `?` / newline)
    const sentences = input
      .split(/[।\n.!?]+/)
      .map((s) => sanitizeText(s, 220))
      .filter((s) => s.length >= 6);

    const headline =
      (sentences[0] ?? "জরুরি সংবাদ: সরাসরি আপডেট দেখুন easyOBS স্টুডিওতে").slice(0, 110);
    const subheadline = (
      sentences[1] ?? "বিস্তারিত তথ্য নিয়ে সরাসরি যুক্ত হচ্ছেন আমাদের প্রতিনিধি"
    ).slice(0, 160);

    const tickers = (sentences.length > 0 ? sentences : [headline, subheadline])
      .slice(0, 5)
      .map((s) => s.slice(0, 140));

    const scriptLines = [
      `[অ্যাঙ্কর ওপেনিং]`,
      `সুধী দর্শক, আসসালামু আলাইকুম ও স্বাগতম easyOBS সরাসরি সংবাদে।`,
      ``,
      `[প্রধান শিরোনাম]`,
      `${headline}।`,
      ``,
      `[বিস্তারিত বুলেটিন]`,
      ...sentences.map((s, idx) => `${idx + 1}. ${s}।`),
      ``,
      `[ক্লোজিং]`,
      `সর্বশেষ আপডেট পেতে আমাদের চ্যানেল ফলো ও সাবস্ক্রাইব করে সাথেই থাকুন।`
    ].join("\n");

    const youtubeTitle = `${headline.slice(0, 76)} | সরাসরি আপডেট | easyOBS`;
    const youtubeDescription = [
      headline,
      "",
      subheadline,
      "",
      "মূল পয়েন্টসমূহ:",
      ...tickers.map((t) => `• ${t}`),
      "",
      "#easyOBS #BanglaNews #LiveUpdate #Bangladesh #KawsarStudio"
    ].join("\n");

    const seoTags = [
      "easyOBS",
      "Bangla News",
      "Live News",
      "Breaking News",
      "Bangladesh",
      "Kawsar"
    ];

    const next = structuredClone(this.state);
    next.newsDraft = {
      provider,
      endpointUrl,
      modelName,
      lastSourceText: input,
      headline,
      subheadline,
      tickers,
      teleprompterScript: scriptLines,
      youtubeTitle,
      youtubeDescription,
      seoTags,
      generatedAt: Date.now()
    };
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();
    return this.state;
  }

  // --- F-AI-06: Local Offline Whisper.cpp Bridge & Live Bangla↔English Translation ---

  updateWhisperConfig(patch: Partial<WhisperTranslationState>): AiDirectorMojoState {
    const next = structuredClone(this.state);
    next.whisper = { ...next.whisper, ...patch };
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();
    return this.state;
  }

  async checkWhisperServerHealth(): Promise<{ online: boolean; state: AiDirectorMojoState }> {
    const baseUrl = this.state.whisper.whisperServerUrl.replace(/\/inference\/?$/, "");
    let online = false;
    try {
      const res = await fetch(baseUrl, { signal: AbortSignal.timeout(2000) });
      online = res.ok || res.status === 404 || res.status === 405;
    } catch {
      online = false;
    }
    const next = structuredClone(this.state);
    next.whisper.whisperStatus = online ? "connected" : "offline";
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();
    return { online, state: this.state };
  }

  async translateCaptionLive(text: string): Promise<{
    translated: string;
    state: AiDirectorMojoState;
  }> {
    const clean = sanitizeText(text, 340);
    if (!clean || !this.state.whisper.bilingualEnabled) {
      return { translated: "", state: this.state };
    }

    const cfg = this.state.whisper;
    let translated = "";

    if (
      cfg.translationProvider === "libretranslate" &&
      cfg.translationEndpointUrl &&
      /^https?:\/\//i.test(cfg.translationEndpointUrl)
    ) {
      try {
        const res = await fetch(cfg.translationEndpointUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            q: clean,
            source: cfg.sourceLang,
            target: cfg.targetLang
          }),
          signal: AbortSignal.timeout(3000)
        });
        if (res.ok) {
          const d = (await res.json()) as { translatedText?: string };
          if (d.translatedText) translated = sanitizeText(d.translatedText, 340);
        }
      } catch {
        // fallback cleanly to offline glossary
      }
    }

    if (!translated) {
      const rules = cfg.sourceLang === "bn" ? BN_TO_EN_GLOSSARY : EN_TO_BN_GLOSSARY;
      let out = clean;
      for (const [re, rep] of rules) {
        out = out.replace(re, rep);
      }
      translated =
        out === clean
          ? cfg.targetLang === "en"
            ? `[EN Live] ${clean}`
            : `[বাংলা লাইভ] ${clean}`
          : out;
    }

    const next = structuredClone(this.state);
    next.whisper.secondaryText = translated;
    next.whisper.secondaryUpdatedAt = Date.now();
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();
    return { translated, state: this.state };
  }

  // --- F-AI-07: Viral Moment Auto-Detector & Burned-In Bangla Captioned 9:16 Reels ---

  recordChatBurstForViralCheck(): boolean {
    if (!this.state.viral.enabled) return false;
    const now = Date.now();
    this.chatBurstTimestamps = this.chatBurstTimestamps.filter((ts) => now - ts <= 60_000);
    this.chatBurstTimestamps.push(now);
    return this.chatBurstTimestamps.length >= this.state.viral.chatSpikeThresholdPerMin;
  }

  async createViralCaptionedReel(params: {
    reason?: string;
    captionText: string;
    intensityScore?: number;
    durationSec?: number;
    cropMode?: "center_crop" | "blur_pad";
    autoRender?: boolean;
  }): Promise<{ event: ViralSpikeEvent; state: AiDirectorMojoState }> {
    const id = `${EASYOBS_META.obsIdPrefix}viral_${crypto.randomBytes(4).toString("hex")}`;
    const caption = sanitizeText(params.captionText, 120) || "ব্রেকিং ভাইরাল হাইলাইট — easyOBS";
    const ev: ViralSpikeEvent = {
      id,
      reason: sanitizeText(params.reason || "ম্যানুয়াল / চ্যাট স্পাইক ভাইরাল মোমেন্ট", 140),
      intensityScore: Math.max(1, Math.min(100, Math.round(params.intensityScore ?? 92))),
      captionText: caption,
      clipUrl: "",
      clipFilename: "",
      status: params.autoRender === false ? "detected" : "rendering",
      createdAt: Date.now()
    };

    const next = structuredClone(this.state);
    next.viral.events = [ev, ...next.viral.events].slice(0, 30);
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();

    if (params.autoRender !== false) {
      await this.renderViralEventReel(id, params.durationSec ?? 4, params.cropMode ?? "center_crop");
    }

    const finalEv = this.state.viral.events.find((e) => e.id === id) ?? ev;
    return { event: finalEv, state: this.state };
  }

  private async renderViralEventReel(
    eventId: string,
    durationSec: number,
    cropMode: "center_crop" | "blur_pad"
  ): Promise<void> {
    const target = this.state.viral.events.find((e) => e.id === eventId);
    if (!target) return;

    const patchEvent = (patch: Partial<ViralSpikeEvent>) => {
      const next = structuredClone(this.state);
      const item = next.viral.events.find((e) => e.id === eventId);
      if (item) Object.assign(item, patch);
      next.revision = this.state.revision + 1;
      this.state = next;
      this.persist();
      this.emit();
    };

    if (!isFfmpegInstalled()) {
      patchEvent({ status: "error" });
      return;
    }

    const clipsDir = path.join(this.uploadsRoot, "clips");
    fs.mkdirSync(clipsDir, { recursive: true });
    const srcPath = path.join(clipsDir, `${eventId}_src.mp4`);
    const outFilename = `${eventId}_captioned_9x16.mp4`;
    const outPath = path.join(clipsDir, outFilename);

    try {
      await generateDemoSourceClip(srcPath, Math.min(5, Math.max(2, durationSec)));
      await exportVerticalReelClip({
        inputPath: srcPath,
        outputPath: outPath,
        durationSec: Math.min(5, Math.max(2, durationSec)),
        cropMode,
        burnCaptionText: this.state.viral.burnBanglaCaptions ? target.captionText : undefined,
        fontsDir: this.fontsDir
      });
      if (fs.existsSync(srcPath)) fs.unlinkSync(srcPath);
      patchEvent({
        status: "ready",
        clipFilename: outFilename,
        clipUrl: `/uploads/clips/${outFilename}`
      });
    } catch {
      if (fs.existsSync(srcPath)) fs.unlinkSync(srcPath);
      patchEvent({ status: "error" });
    }
  }

  // --- F-MOJO-01: Telegram & WhatsApp Field Reporter Ingest Bot ---

  saveMojoBotConfig(params: {
    telegramBotToken?: string;
    telegramEnabled?: boolean;
    whatsappWebhookEnabled?: boolean;
  }): AiDirectorMojoState {
    if (params.telegramBotToken !== undefined) {
      this.db.db
        .prepare(
          `INSERT OR REPLACE INTO mojo_secrets (brand_id, telegram_bot_token, whatsapp_secret, llm_api_key, updated_at)
           VALUES (?, ?, COALESCE((SELECT whatsapp_secret FROM mojo_secrets WHERE brand_id = ?), ''), COALESCE((SELECT llm_api_key FROM mojo_secrets WHERE brand_id = ?), ''), ?)`
        )
        .run(
          this.brandId,
          params.telegramBotToken.trim(),
          this.brandId,
          this.brandId,
          Date.now()
        );
    }

    const token = this.getTelegramBotToken();
    const next = structuredClone(this.state);
    next.mojo.hasTelegramBotToken = Boolean(token);
    if (params.telegramEnabled !== undefined) next.mojo.telegramEnabled = params.telegramEnabled;
    if (params.whatsappWebhookEnabled !== undefined) {
      next.mojo.whatsappWebhookEnabled = params.whatsappWebhookEnabled;
    }
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();

    if (next.mojo.telegramEnabled && token) {
      this.startTelegramPoller(token);
    } else {
      this.stopTelegramPoller();
    }

    return this.state;
  }

  ingestMojoSubmission(params: {
    source: "telegram" | "whatsapp" | "web_mojo";
    reporterName: string;
    location?: string;
    text: string;
    mediaUrl?: string;
    mediaType?: "none" | "image" | "video";
  }): { submission: MojoSubmission; state: AiDirectorMojoState } {
    const sub: MojoSubmission = {
      id: `${EASYOBS_META.obsIdPrefix}mojo_${crypto.randomBytes(4).toString("hex")}`,
      source: params.source,
      reporterName: sanitizeText(params.reporterName, 80) || "ফিল্ড রিপোর্টার",
      location: sanitizeText(params.location ?? "", 60),
      text: sanitizeMultilineText(params.text, 1200),
      mediaUrl: sanitizeUrl(params.mediaUrl ?? ""),
      mediaType: params.mediaType ?? (params.mediaUrl ? "image" : "none"),
      status: "pending",
      createdAt: Date.now()
    };
    const next = structuredClone(this.state);
    next.mojo.submissions = [sub, ...next.mojo.submissions].slice(0, 60);
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();
    return { submission: sub, state: this.state };
  }

  markMojoSubmissionStatus(
    id: string,
    status: MojoSubmission["status"]
  ): { submission: MojoSubmission | null; state: AiDirectorMojoState } {
    const next = structuredClone(this.state);
    const target = next.mojo.submissions.find((s) => s.id === id);
    if (!target) return { submission: null, state: this.state };
    target.status = status;
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();
    return { submission: target, state: this.state };
  }

  private startTelegramPoller(botToken: string): void {
    this.stopTelegramPoller();
    this.setTelegramStatus("polling", "");
    const poll = async () => {
      try {
        const res = await fetch(
          `https://api.telegram.org/bot${encodeURIComponent(botToken)}/getUpdates?offset=${this.telegramUpdateOffset}&timeout=1`,
          { signal: AbortSignal.timeout(5000) }
        );
        if (!res.ok) return;
        const json = (await res.json()) as {
          ok?: boolean;
          result?: Array<{
            update_id: number;
            message?: {
              from?: { first_name?: string; last_name?: string };
              text?: string;
              caption?: string;
            };
          }>;
        };
        for (const upd of json.result ?? []) {
          this.telegramUpdateOffset = Math.max(this.telegramUpdateOffset, upd.update_id + 1);
          const msg = upd.message;
          const body = msg?.text || msg?.caption;
          if (!body) continue;
          const reporter = [msg?.from?.first_name, msg?.from?.last_name].filter(Boolean).join(" ");
          this.ingestMojoSubmission({
            source: "telegram",
            reporterName: reporter || "Telegram Reporter",
            location: "Telegram Field",
            text: body
          });
        }
      } catch {
        // Keep polling gracefully
      }
    };
    void poll();
    this.telegramTimer = setInterval(() => void poll(), 5000);
    this.telegramTimer.unref();
  }

  private stopTelegramPoller(): void {
    if (this.telegramTimer) {
      clearInterval(this.telegramTimer);
      this.telegramTimer = null;
    }
    this.setTelegramStatus("disconnected", "");
  }

  private setTelegramStatus(status: "disconnected" | "polling" | "error", err: string): void {
    const next = structuredClone(this.state);
    next.mojo.telegramStatus = status;
    next.mojo.lastError = sanitizeText(err, 200);
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();
  }

  // --- F-MOJO-02: 1-Click Zero-Config Public HTTPS Tunnel (Cloudflare / Tailscale) ---

  refreshTunnelBinaries(): void {
    const cf = detectBinaryPath("cloudflared");
    const ts = detectBinaryPath("tailscale");
    this.state.tunnel.cloudflaredInstalled = Boolean(cf);
    this.state.tunnel.tailscaleInstalled = Boolean(ts);
  }

  startPublicTunnel(provider: "cloudflare" | "tailscale" = "cloudflare"): {
    started: boolean;
    message: string;
    state: AiDirectorMojoState;
  } {
    this.stopPublicTunnel();
    this.refreshTunnelBinaries();

    if (provider === "tailscale") {
      const bin = detectBinaryPath("tailscale");
      if (!bin) {
        return this.failTunnel(
          "tailscale",
          "Tailscale CLI পাওয়া যায়নি — https://tailscale.com থেকে ইনস্টল করুন"
        );
      }
      const st = spawnSync(bin, ["status", "--json"], { timeout: 3000, shell: false });
      try {
        const parsed = JSON.parse(st.stdout.toString()) as { Self?: { DNSName?: string } };
        const dns = parsed.Self?.DNSName?.replace(/\.$/, "");
        if (dns) {
          const next = structuredClone(this.state);
          next.tunnel = {
            ...next.tunnel,
            provider: "tailscale",
            status: "online",
            publicUrl: `https://${dns}`,
            startedAt: Date.now(),
            lastError: ""
          };
          next.revision = this.state.revision + 1;
          this.state = next;
          this.persist();
          this.emit();
          return {
            started: true,
            message: `Tailscale HTTPS URL পাওয়া গেছে: https://${dns}`,
            state: this.state
          };
        }
      } catch {
        // fallback below
      }
      return this.failTunnel("tailscale", "Tailscale চালু নেই বা লগইন করা হয়নি");
    }

    const cfBin = detectBinaryPath("cloudflared");
    if (!cfBin) {
      return this.failTunnel(
        "cloudflare",
        "cloudflared ইনস্টল নেই (Windows: winget install Cloudflare.cloudflared | Linux: cloudflared)"
      );
    }

    const next = structuredClone(this.state);
    next.tunnel = {
      ...next.tunnel,
      provider: "cloudflare",
      status: "starting",
      publicUrl: "",
      startedAt: Date.now(),
      lastError: ""
    };
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();

    const proc = spawn(
      cfBin,
      ["tunnel", "--url", `http://127.0.0.1:${this.port}`, "--no-autoupdate"],
      { shell: false }
    );
    this.tunnelProc = proc;

    const handleOutput = (chunk: Buffer) => {
      const text = chunk.toString();
      const match = text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i);
      if (match?.[0] && this.state.tunnel.publicUrl !== match[0]) {
        const up = structuredClone(this.state);
        up.tunnel.status = "online";
        up.tunnel.publicUrl = match[0];
        up.tunnel.lastError = "";
        up.revision = this.state.revision + 1;
        this.state = up;
        this.persist();
        this.emit();
      }
    };

    proc.stdout.on("data", handleOutput);
    proc.stderr.on("data", handleOutput);
    proc.on("close", (code) => {
      if (this.tunnelProc === proc) {
        this.tunnelProc = null;
        const down = structuredClone(this.state);
        down.tunnel.status = code === 0 ? "offline" : "error";
        if (code && code !== 0) {
          down.tunnel.lastError = `cloudflared exited (${code})`;
        }
        down.revision = this.state.revision + 1;
        this.state = down;
        this.persist();
        this.emit();
      }
    });

    return {
      started: true,
      message: "Cloudflare Quick HTTPS টানেল চালু হচ্ছে (৫–১০ সেকেন্ডে URL আসবে)...",
      state: this.state
    };
  }

  stopPublicTunnel(): AiDirectorMojoState {
    if (this.tunnelProc && this.tunnelProc.exitCode === null) {
      this.tunnelProc.kill("SIGTERM");
    }
    this.tunnelProc = null;
    const next = structuredClone(this.state);
    next.tunnel.status = "offline";
    next.tunnel.publicUrl = "";
    next.tunnel.lastError = "";
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();
    return this.state;
  }

  private failTunnel(provider: "cloudflare" | "tailscale", msg: string) {
    const next = structuredClone(this.state);
    next.tunnel.provider = provider;
    next.tunnel.status = "error";
    next.tunnel.lastError = msg;
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();
    return { started: false, message: msg, state: this.state };
  }

  dispose(): void {
    this.stopTelegramPoller();
    this.stopPublicTunnel();
  }

  private getTelegramBotToken(): string {
    const row = this.db.db
      .prepare("SELECT telegram_bot_token FROM mojo_secrets WHERE brand_id = ?")
      .get(this.brandId) as { telegram_bot_token?: string } | undefined;
    return row?.telegram_bot_token ?? "";
  }

  private loadOrInit(brandId: string): AiDirectorMojoState {
    const row = this.db.db
      .prepare("SELECT state_json FROM aidirector_mojo_state WHERE brand_id = ?")
      .get(brandId) as { state_json: string } | undefined;
    if (row?.state_json) {
      try {
        const parsed = AiDirectorMojoStateSchema.parse(JSON.parse(row.state_json));
        return { ...parsed, brandId };
      } catch {
        // fallback cleanly
      }
    }
    const fresh = createDefaultAiDirectorMojoState(brandId);
    this.state = fresh;
    this.persist();
    return fresh;
  }

  private persist(): void {
    this.db.db
      .prepare(
        "INSERT OR REPLACE INTO aidirector_mojo_state (brand_id, state_json, updated_at) VALUES (?, ?, ?)"
      )
      .run(this.brandId, JSON.stringify(this.state), Date.now());
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }
}
