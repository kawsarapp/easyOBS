import crypto from "node:crypto";
import {
  AutoModerationConfig,
  ConnectedPlatformAccount,
  DonationAlert,
  DonationAlertKind,
  EASYOBS_META,
  MultiPlatformState,
  MultiPlatformStateSchema,
  STREAM_PLATFORM_CATALOG,
  StreamPlatformId,
  UnifiedBroadcastMetadata,
  UnifiedChatMessage,
  createDefaultMultiPlatformState,
  sanitizeMultilineText,
  sanitizeText,
  sanitizeUrl
} from "@kawsar/shared";
import { MultiRtmpRelayController, isFfmpegInstalled } from "@kawsar/media-worker";
import { EasyObsDatabase } from "../db/database.js";

export type MultiPlatformListener = (state: MultiPlatformState) => void;
export type AlertChimeCallback = (alert: DonationAlert) => void;

const URL_IN_CHAT_RE = /(?:https?:\/\/|www\.|\b[a-z0-9-]+\.(?:com|net|org|xyz|ru|tk|ly|me)\/)/i;

function maskSecret(val: string): string {
  const t = val.trim();
  if (!t) return "";
  if (t.length <= 6) return "••••••";
  return `${t.slice(0, 3)}••••••${t.slice(-3)}`;
}

/**
 * Real Multi-Platform Connect Hub (Phase 7: F-MP-01..05).
 * Manages Facebook, YouTube, TikTok, Instagram, Twitch, LinkedIn, Kick, X & Custom RTMP:
 * - Isolated secret storage (`platform_secrets` table)
 * - Dual-canvas (16:9 + 9:16) Active FFmpeg Multi-RTMP Relay
 * - Live Twitch IRC WS + YouTube/Facebook Chat API Pollers + Universal Webhook Ingest
 * - Bangla & English Auto-Moderation (Profanity, URLs, Spam throttle, Quarantine)
 * - Live SuperChat / Stars / Bits / bKash-Nagad Donation Alert Queue
 */
export class MultiPlatformService {
  private readonly db: EasyObsDatabase;
  private brandId: string;
  private state: MultiPlatformState;
  private listeners = new Set<MultiPlatformListener>();
  private alertChimeCallback: AlertChimeCallback | null = null;
  private relay = new MultiRtmpRelayController();

  private recentAuthorMessages = new Map<string, { text: string; ts: number }>();
  private seenExternalIds = new Set<string>();
  private alertTimer: ReturnType<typeof setTimeout> | null = null;
  private twitchSockets = new Map<string, WebSocket>();
  private pollTimers = new Map<string, ReturnType<typeof setInterval>>();

  constructor(db: EasyObsDatabase, initialBrandId = "kawsar_easyobs_default_brand") {
    this.db = db;
    this.brandId = initialBrandId;
    this.state = this.loadOrInit(initialBrandId);
  }

  onChange(listener: MultiPlatformListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  onAlertChime(cb: AlertChimeCallback): void {
    this.alertChimeCallback = cb;
  }

  getState(): MultiPlatformState {
    return this.state;
  }

  switchBrand(brandId: string): MultiPlatformState {
    this.stopAllConnectors();
    this.relay.stopAll();
    this.brandId = brandId;
    this.state = this.loadOrInit(brandId);
    this.emit();
    return this.state;
  }

  // --- F-MP-01: Connect & Manage All 9 Platforms ---

  upsertAccount(params: {
    id?: string;
    platform: StreamPlatformId;
    label: string;
    channelHandle?: string;
    rtmpUrl?: string;
    streamKey?: string;
    apiToken?: string;
    liveTargetId?: string;
    canvas?: "16x9" | "9x16";
    enabledForGoLive?: boolean;
    chatEnabled?: boolean;
  }): { account: ConnectedPlatformAccount; state: MultiPlatformState } {
    const catalog = STREAM_PLATFORM_CATALOG.find((c) => c.id === params.platform);
    const id =
      params.id?.trim() ||
      `${EASYOBS_META.obsIdPrefix}mp_${params.platform}_${crypto.randomBytes(4).toString("hex")}`;

    const existingSecret = this.getAccountSecrets(id);
    const nextStreamKey =
      params.streamKey !== undefined ? params.streamKey.trim() : existingSecret.streamKey;
    const nextApiToken =
      params.apiToken !== undefined ? params.apiToken.trim() : existingSecret.apiToken;

    this.db.db
      .prepare(
        `INSERT OR REPLACE INTO platform_secrets (account_id, brand_id, stream_key, api_token, updated_at)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(id, this.brandId, nextStreamKey, nextApiToken, Date.now());

    const next = structuredClone(this.state);
    const idx = next.accounts.findIndex((a) => a.id === id);
    const prev = idx >= 0 ? next.accounts[idx]! : null;

    const account: ConnectedPlatformAccount = {
      id,
      platform: params.platform,
      label: sanitizeText(params.label, 80) || catalog?.name || params.platform,
      channelHandle: sanitizeText(params.channelHandle ?? prev?.channelHandle ?? "", 80),
      rtmpUrl: sanitizeText(
        params.rtmpUrl?.trim() || prev?.rtmpUrl || catalog?.defaultRtmpUrl || "",
        260
      ),
      streamKeyMasked: maskSecret(nextStreamKey),
      hasStreamKey: Boolean(nextStreamKey),
      hasApiToken: Boolean(nextApiToken),
      liveTargetId: sanitizeText(params.liveTargetId ?? prev?.liveTargetId ?? "", 160),
      canvas: params.canvas ?? prev?.canvas ?? catalog?.defaultCanvas ?? "16x9",
      enabledForGoLive: params.enabledForGoLive ?? prev?.enabledForGoLive ?? true,
      chatEnabled: params.chatEnabled ?? prev?.chatEnabled ?? true,
      status: prev?.status ?? "offline",
      chatStatus: prev?.chatStatus ?? "disconnected",
      liveViewers: prev?.liveViewers ?? 0,
      bitrateKbps: prev?.bitrateKbps ?? 0,
      startedAt: prev?.startedAt ?? 0,
      lastError: prev?.lastError ?? ""
    };

    if (idx >= 0) next.accounts[idx] = account;
    else next.accounts.push(account);

    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();
    return { account, state: this.state };
  }

  deleteAccount(accountId: string): MultiPlatformState {
    this.disconnectAccountChat(accountId);
    this.db.db.prepare("DELETE FROM platform_secrets WHERE account_id = ?").run(accountId);
    const next = structuredClone(this.state);
    next.accounts = next.accounts.filter((a) => a.id !== accountId);
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();
    return this.state;
  }

  updateBroadcastMetadata(patch: Partial<UnifiedBroadcastMetadata>): MultiPlatformState {
    const next = structuredClone(this.state);
    next.broadcast = {
      ...next.broadcast,
      ...(patch.title !== undefined ? { title: sanitizeText(patch.title, 140) } : {}),
      ...(patch.description !== undefined
        ? { description: sanitizeMultilineText(patch.description, 2000) }
        : {}),
      ...(patch.category !== undefined ? { category: sanitizeText(patch.category, 60) } : {}),
      ...(patch.privacy !== undefined ? { privacy: patch.privacy } : {}),
      ...(patch.thumbnailUrl !== undefined
        ? { thumbnailUrl: sanitizeUrl(patch.thumbnailUrl) }
        : {}),
      ...(patch.relayInput16x9Url !== undefined
        ? { relayInput16x9Url: sanitizeText(patch.relayInput16x9Url, 260) }
        : {}),
      ...(patch.relayInput9x16Url !== undefined
        ? { relayInput9x16Url: sanitizeText(patch.relayInput9x16Url, 260) }
        : {})
    };
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();
    return this.state;
  }

  // --- F-MP-02: Active Dual-Canvas (16:9 + 9:16) Multi-RTMP Simultaneous Go-Live ---

  startSimultaneousLive(options?: { simulateOnly?: boolean }): {
    startedCount: number;
    canvasesActive: Array<"16x9" | "9x16">;
    note: string;
    state: MultiPlatformState;
  } {
    const enabledAccounts = this.state.accounts.filter((a) => a.enabledForGoLive);
    if (enabledAccounts.length === 0) {
      return {
        startedCount: 0,
        canvasesActive: [],
        note: "কোনো প্ল্যাটফর্ম Go-Live-এর জন্য চালু নেই",
        state: this.state
      };
    }

    const targets16: Array<{ accountId: string; rtmpUrl: string; streamKey: string }> = [];
    const targets9: Array<{ accountId: string; rtmpUrl: string; streamKey: string }> = [];

    for (const acc of enabledAccounts) {
      const secret = this.getAccountSecrets(acc.id);
      if (!secret.streamKey) continue;
      const target = { accountId: acc.id, rtmpUrl: acc.rtmpUrl, streamKey: secret.streamKey };
      if (acc.canvas === "9x16") targets9.push(target);
      else targets16.push(target);
    }

    const now = Date.now();
    const next = structuredClone(this.state);
    const canvasesActive: Array<"16x9" | "9x16"> = [];
    const simulate = Boolean(options?.simulateOnly) || !isFfmpegInstalled();

    if (!simulate) {
      if (targets16.length > 0) {
        this.relay.startCanvasRelay({
          canvas: "16x9",
          ingestUrl: next.broadcast.relayInput16x9Url,
          destinations: targets16,
          autoReconnect: true,
          onTelemetry: (tel) => this.applyCanvasTelemetry("16x9", tel)
        });
        canvasesActive.push("16x9");
      }
      if (targets9.length > 0) {
        this.relay.startCanvasRelay({
          canvas: "9x16",
          ingestUrl: next.broadcast.relayInput9x16Url || next.broadcast.relayInput16x9Url,
          destinations: targets9,
          transcodeVerticalFrom16x9: !next.broadcast.relayInput9x16Url,
          autoReconnect: true,
          onTelemetry: (tel) => this.applyCanvasTelemetry("9x16", tel)
        });
        canvasesActive.push("9x16");
      }
    } else {
      if (targets16.length > 0) canvasesActive.push("16x9");
      if (targets9.length > 0) canvasesActive.push("9x16");
    }

    let startedCount = 0;
    for (const acc of next.accounts) {
      if (!acc.enabledForGoLive) continue;
      if (!acc.hasStreamKey) {
        acc.status = "error";
        acc.lastError = "Stream Key যোগ করা হয়নি";
        continue;
      }
      acc.status = simulate ? "live" : "connecting";
      acc.startedAt = now;
      acc.bitrateKbps = simulate ? (acc.canvas === "9x16" ? 3200 : 4800) : 0;
      acc.lastError = "";
      startedCount += 1;
    }

    next.broadcast.liveActive = startedCount > 0;
    next.broadcast.liveStartedAt = startedCount > 0 ? now : 0;
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();

    const note =
      startedCount === 0
        ? "নির্বাচিত প্ল্যাটফর্মগুলোতে Stream Key দিন"
        : simulate
          ? `${startedCount}টি প্ল্যাটফর্মে মাল্টি-স্ট্রিম স্ট্যাটাস চালু হয়েছে (Demo/Dry-Run)`
          : `${startedCount}টি প্ল্যাটফর্মে FFmpeg Multi-RTMP রিলে চালু হয়েছে (${canvasesActive.join(" + ")})`;

    return { startedCount, canvasesActive, note, state: this.state };
  }

  stopSimultaneousLive(): MultiPlatformState {
    this.relay.stopAll();
    const next = structuredClone(this.state);
    next.broadcast.liveActive = false;
    next.broadcast.liveStartedAt = 0;
    for (const acc of next.accounts) {
      acc.status = "offline";
      acc.bitrateKbps = 0;
      acc.startedAt = 0;
      acc.lastError = "";
    }
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();
    return this.state;
  }

  private applyCanvasTelemetry(
    canvas: "16x9" | "9x16",
    tel: { running: boolean; bitrateKbps: number; lastError: string; reconnectCount: number }
  ): void {
    const next = structuredClone(this.state);
    let changed = false;
    for (const acc of next.accounts) {
      if (!acc.enabledForGoLive || !acc.hasStreamKey || acc.canvas !== canvas) continue;
      acc.bitrateKbps = tel.bitrateKbps;
      acc.lastError = tel.lastError;
      acc.status = tel.running
        ? "live"
        : tel.reconnectCount > 0
          ? "reconnecting"
          : next.broadcast.liveActive
            ? "error"
            : "offline";
      changed = true;
    }
    if (changed) {
      next.revision = this.state.revision + 1;
      this.state = next;
      this.persist();
      this.emit();
    }
  }

  // --- F-MP-03: Real Live Chat Connectors (Twitch IRC WS, YouTube API, Facebook Graph API) ---

  connectAccountChat(accountId: string): { ok: boolean; message: string; state: MultiPlatformState } {
    const acc = this.state.accounts.find((a) => a.id === accountId);
    if (!acc) return { ok: false, message: "Account not found", state: this.state };

    this.disconnectAccountChat(accountId);
    const secret = this.getAccountSecrets(accountId);

    if (acc.platform === "twitch") {
      const channel = acc.channelHandle.replace(/^[@#]/, "").toLowerCase();
      if (!channel) {
        return { ok: false, message: "Twitch channel handle দিন (যেমন: easyobs_bd)", state: this.state };
      }
      this.startTwitchIrcConnector(acc.id, channel);
      return { ok: true, message: `Twitch IRC চ্যাট কানেক্ট হচ্ছে (#${channel})`, state: this.state };
    }

    if (acc.platform === "youtube") {
      if (!secret.apiToken || !acc.liveTargetId) {
        this.setAccountChatStatus(acc.id, "polling", "");
        return {
          ok: true,
          message: "YouTube Chat Webhook/Manual মোড চালু (API Key ও LiveChatId দিলে অটো-পোল হবে)",
          state: this.state
        };
      }
      this.startYouTubeChatPoller(acc.id, acc.liveTargetId, secret.apiToken);
      return { ok: true, message: "YouTube Live Chat API পোলার চালু হয়েছে", state: this.state };
    }

    if (acc.platform === "facebook") {
      if (!secret.apiToken || !acc.liveTargetId) {
        this.setAccountChatStatus(acc.id, "polling", "");
        return {
          ok: true,
          message: "Facebook Chat Webhook/Manual মোড চালু (Page Token ও LiveVideoId দিলে অটো-পোল হবে)",
          state: this.state
        };
      }
      this.startFacebookChatPoller(acc.id, acc.liveTargetId, secret.apiToken);
      return { ok: true, message: "Facebook Live Comments API পোলার চালু হয়েছে", state: this.state };
    }

    // TikTok, Instagram, Kick, LinkedIn, X -> webhook & unified stream listener ready
    this.setAccountChatStatus(acc.id, "connected", "");
    return {
      ok: true,
      message: `${acc.label} ইউনিফাইড চ্যাট ওয়েবহুক লিসেনার সক্রিয়`,
      state: this.state
    };
  }

  disconnectAccountChat(accountId: string): MultiPlatformState {
    const ws = this.twitchSockets.get(accountId);
    if (ws) {
      try {
        ws.close();
      } catch {
        // ignore
      }
      this.twitchSockets.delete(accountId);
    }
    const timer = this.pollTimers.get(accountId);
    if (timer) {
      clearInterval(timer);
      this.pollTimers.delete(accountId);
    }
    this.setAccountChatStatus(accountId, "disconnected", "");
    return this.state;
  }

  private setAccountChatStatus(
    accountId: string,
    chatStatus: ConnectedPlatformAccount["chatStatus"],
    lastError: string
  ): void {
    const next = structuredClone(this.state);
    const target = next.accounts.find((a) => a.id === accountId);
    if (!target) return;
    target.chatStatus = chatStatus;
    if (lastError) target.lastError = sanitizeText(lastError, 220);
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();
  }

  private startTwitchIrcConnector(accountId: string, channel: string): void {
    try {
      const ws = new WebSocket("wss://irc-ws.chat.twitch.tv:443");
      this.twitchSockets.set(accountId, ws);
      ws.onopen = () => {
        const nick = `justinfan${Math.floor(10000 + Math.random() * 89999)}`;
        ws.send("CAP REQ :twitch.tv/tags twitch.tv/commands");
        ws.send("PASS SCHMOOPIIE");
        ws.send(`NICK ${nick}`);
        ws.send(`JOIN #${channel}`);
        this.setAccountChatStatus(accountId, "connected", "");
      };
      ws.onmessage = (ev) => {
        const raw = String(ev.data ?? "");
        for (const line of raw.split("\r\n")) {
          if (line.startsWith("PING")) {
            ws.send(line.replace("PING", "PONG"));
            continue;
          }
          const priv = line.match(/display-name=([^;]*).*?:([^!\s]+)![^\s]+ PRIVMSG #[^\s]+ :(.+)$/);
          if (priv) {
            const author = priv[1] || priv[2] || "Twitch Viewer";
            const msgText = priv[3] || "";
            this.ingestUnifiedChat({
              platform: "twitch",
              accountId,
              authorName: author,
              message: msgText
            });
          }
        }
      };
      ws.onerror = () => {
        this.setAccountChatStatus(accountId, "error", "Twitch IRC connection error");
      };
      ws.onclose = () => {
        if (this.twitchSockets.get(accountId) === ws) {
          this.twitchSockets.delete(accountId);
          this.setAccountChatStatus(accountId, "disconnected", "");
        }
      };
    } catch (err) {
      this.setAccountChatStatus(
        accountId,
        "error",
        err instanceof Error ? err.message : "Twitch IRC failed"
      );
    }
  }

  private startYouTubeChatPoller(accountId: string, liveChatId: string, apiKeyOrToken: string): void {
    this.setAccountChatStatus(accountId, "polling", "");
    let pageToken = "";
    const poll = async () => {
      try {
        const params = new URLSearchParams({
          liveChatId,
          part: "snippet,authorDetails",
          key: apiKeyOrToken
        });
        if (pageToken) params.set("pageToken", pageToken);
        const res = await fetch(
          `https://www.googleapis.com/youtube/v3/liveChat/messages?${params.toString()}`,
          { signal: AbortSignal.timeout(5000) }
        );
        if (!res.ok) return;
        const json = (await res.json()) as {
          nextPageToken?: string;
          items?: Array<{
            id: string;
            authorDetails?: { displayName?: string };
            snippet?: {
              displayMessage?: string;
              superChatDetails?: {
                amountDisplayString?: string;
                amountMicros?: string;
                currency?: string;
                userComment?: string;
              };
            };
          }>;
        };
        if (json.nextPageToken) pageToken = json.nextPageToken;
        for (const item of json.items ?? []) {
          if (this.seenExternalIds.has(item.id)) continue;
          this.seenExternalIds.add(item.id);
          const author = item.authorDetails?.displayName ?? "YouTube Viewer";
          const sc = item.snippet?.superChatDetails;
          if (sc) {
            this.triggerDonationAlert({
              kind: "youtube_superchat",
              platform: "youtube",
              senderName: author,
              amountDisplay: sc.amountDisplayString ?? "SuperChat",
              amountNumeric: Number(sc.amountMicros ?? 0) / 1_000_000,
              currency: sc.currency ?? "USD",
              message: sc.userComment ?? ""
            });
          }
          if (item.snippet?.displayMessage) {
            this.ingestUnifiedChat({
              platform: "youtube",
              accountId,
              authorName: author,
              message: item.snippet.displayMessage
            });
          }
        }
      } catch {
        // Keep polling resilient
      }
    };
    void poll();
    const timer = setInterval(() => void poll(), 5000);
    timer.unref();
    this.pollTimers.set(accountId, timer);
  }

  private startFacebookChatPoller(accountId: string, liveVideoId: string, accessToken: string): void {
    this.setAccountChatStatus(accountId, "polling", "");
    const poll = async () => {
      try {
        const params = new URLSearchParams({
          access_token: accessToken,
          fields: "id,from,message,created_time",
          limit: "25"
        });
        const res = await fetch(
          `https://graph.facebook.com/v21.0/${encodeURIComponent(liveVideoId)}/comments?${params.toString()}`,
          { signal: AbortSignal.timeout(5000) }
        );
        if (!res.ok) return;
        const json = (await res.json()) as {
          data?: Array<{ id: string; from?: { name?: string }; message?: string }>;
        };
        for (const item of json.data ?? []) {
          if (this.seenExternalIds.has(item.id) || !item.message) continue;
          this.seenExternalIds.add(item.id);
          this.ingestUnifiedChat({
            platform: "facebook",
            accountId,
            authorName: item.from?.name ?? "Facebook Viewer",
            message: item.message
          });
        }
      } catch {
        // Keep polling resilient
      }
    };
    void poll();
    const timer = setInterval(() => void poll(), 5000);
    timer.unref();
    this.pollTimers.set(accountId, timer);
  }

  // --- F-MP-04: Bangla + English Auto-Moderation & Unified Chat Inbox ---

  updateModerationConfig(patch: Partial<AutoModerationConfig>): MultiPlatformState {
    const next = structuredClone(this.state);
    next.moderation = {
      ...next.moderation,
      ...patch,
      blockedWords: patch.blockedWords
        ? patch.blockedWords.map((w) => sanitizeText(w, 60)).filter(Boolean)
        : next.moderation.blockedWords,
      blockedAuthors: patch.blockedAuthors
        ? patch.blockedAuthors.map((a) => sanitizeText(a, 80)).filter(Boolean)
        : next.moderation.blockedAuthors
    };
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();
    return this.state;
  }

  evaluateModeration(authorName: string, message: string): { flagged: boolean; reason: string } {
    const cfg = this.state.moderation;
    if (!cfg.enabled) return { flagged: false, reason: "" };

    const normAuthor = authorName.trim().toLowerCase();
    if (cfg.blockedAuthors.some((a) => a.toLowerCase() === normAuthor)) {
      return { flagged: true, reason: "ব্লকড ইউজার (Banned Author)" };
    }
    if (message.length > cfg.maxMessageLength) {
      return { flagged: true, reason: `অতিরিক্ত দীর্ঘ মেসেজ (>${cfg.maxMessageLength} অক্ষর)` };
    }
    if (cfg.blockUrls && URL_IN_CHAT_RE.test(message)) {
      return { flagged: true, reason: "স্প্যাম/ফিশিং লিংক ব্লক (URL Blocked)" };
    }
    const lower = message.toLowerCase();
    for (const word of cfg.blockedWords) {
      if (word && lower.includes(word.toLowerCase())) {
        return { flagged: true, reason: `নিষিদ্ধ শব্দ শনাক্ত: "${word}"` };
      }
    }
    if (cfg.blockRepeatedSpam) {
      const prev = this.recentAuthorMessages.get(normAuthor);
      const now = Date.now();
      if (prev && prev.text === lower && now - prev.ts < 15_000) {
        return { flagged: true, reason: "ডুপ্লিকেট স্প্যাম (Repeated Spam)" };
      }
      this.recentAuthorMessages.set(normAuthor, { text: lower, ts: now });
    }
    return { flagged: false, reason: "" };
  }

  ingestUnifiedChat(params: {
    platform: StreamPlatformId;
    accountId?: string;
    authorName: string;
    authorBadge?: string;
    message: string;
  }): { message: UnifiedChatMessage; quarantined: boolean; state: MultiPlatformState } {
    const cleanAuthor = sanitizeText(params.authorName, 80) || "Viewer";
    const cleanMsg = sanitizeText(params.message, 360);
    const mod = this.evaluateModeration(cleanAuthor, cleanMsg);

    const entry: UnifiedChatMessage = {
      id: `${EASYOBS_META.obsIdPrefix}chat_${crypto.randomBytes(5).toString("hex")}`,
      platform: params.platform,
      accountId: params.accountId ?? "",
      authorName: cleanAuthor,
      authorBadge: sanitizeText(params.authorBadge ?? "", 40),
      message: cleanMsg,
      flaggedReason: mod.reason,
      quarantined: mod.flagged,
      createdAt: Date.now()
    };

    const next = structuredClone(this.state);
    if (mod.flagged) {
      next.quarantineQueue = [entry, ...next.quarantineQueue].slice(0, 80);
    } else {
      next.chatInbox = [entry, ...next.chatInbox].slice(0, 120);
    }
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();
    return { message: entry, quarantined: mod.flagged, state: this.state };
  }

  resolveQuarantine(
    messageId: string,
    action: "approve" | "reject" | "ban_author"
  ): MultiPlatformState {
    const next = structuredClone(this.state);
    const idx = next.quarantineQueue.findIndex((m) => m.id === messageId);
    if (idx < 0) return this.state;
    const item = next.quarantineQueue[idx]!;
    next.quarantineQueue.splice(idx, 1);

    if (action === "approve") {
      next.chatInbox = [
        { ...item, quarantined: false, flaggedReason: "" },
        ...next.chatInbox
      ].slice(0, 120);
    } else if (action === "ban_author") {
      if (!next.moderation.blockedAuthors.includes(item.authorName)) {
        next.moderation.blockedAuthors.push(item.authorName);
      }
    }

    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();
    return this.state;
  }

  sendCrossPostReply(params: {
    text: string;
    platforms?: StreamPlatformId[];
  }): MultiPlatformState {
    const clean = sanitizeText(params.text, 300);
    if (!clean) return this.state;
    const targets: StreamPlatformId[] =
      params.platforms && params.platforms.length > 0
        ? params.platforms
        : Array.from(
            new Set(this.state.accounts.filter((a) => a.chatEnabled).map((a) => a.platform))
          );

    const now = Date.now();
    const next = structuredClone(this.state);
    const fallbackTargets: StreamPlatformId[] = ["facebook", "youtube"];
    next.crossPostHistory = [
      {
        id: `${EASYOBS_META.obsIdPrefix}reply_${crypto.randomBytes(4).toString("hex")}`,
        text: clean,
        platforms: targets.length > 0 ? targets : fallbackTargets,
        sentAt: now
      },
      ...next.crossPostHistory
    ].slice(0, 40);

    // Echo studio broadcast reply inside unified inbox so operators see it
    next.chatInbox = [
      {
        id: `${EASYOBS_META.obsIdPrefix}chat_${crypto.randomBytes(5).toString("hex")}`,
        platform: targets[0] ?? "youtube",
        accountId: "",
        authorName: "easyOBS স্টুডিও (Host)",
        authorBadge: "HOST",
        message: clean,
        flaggedReason: "",
        quarantined: false,
        createdAt: now
      },
      ...next.chatInbox
    ].slice(0, 120);

    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();
    return this.state;
  }

  // --- F-MP-05: SuperChat, Stars, Bits & bKash/Nagad Donation Alerts ---

  updateAlertSettings(patch: Partial<MultiPlatformState["alertSettings"]>): MultiPlatformState {
    const next = structuredClone(this.state);
    next.alertSettings = { ...next.alertSettings, ...patch };
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();
    return this.state;
  }

  triggerDonationAlert(params: {
    kind: DonationAlertKind;
    platform?: StreamPlatformId;
    senderName: string;
    amountDisplay: string;
    amountNumeric?: number;
    currency?: string;
    message?: string;
  }): { triggered: boolean; alert: DonationAlert | null; state: MultiPlatformState } {
    if (!this.state.alertSettings.enabled) {
      return { triggered: false, alert: null, state: this.state };
    }
    const numeric = params.amountNumeric ?? 0;
    if (numeric > 0 && numeric < this.state.alertSettings.minAmountThreshold) {
      return { triggered: false, alert: null, state: this.state };
    }

    const now = Date.now();
    const durationMs = this.state.alertSettings.durationSeconds * 1000;
    const alert: DonationAlert = {
      id: `${EASYOBS_META.obsIdPrefix}alert_${crypto.randomBytes(4).toString("hex")}`,
      kind: params.kind,
      platform:
        params.platform ??
        (params.kind === "facebook_stars"
          ? "facebook"
          : params.kind === "twitch_bits"
            ? "twitch"
            : params.kind === "youtube_superchat"
              ? "youtube"
              : "custom"),
      senderName: sanitizeText(params.senderName, 80) || "শুভাকাঙ্ক্ষী",
      amountDisplay: sanitizeText(params.amountDisplay, 40) || "৳৫০০",
      amountNumeric: numeric,
      currency: sanitizeText(params.currency ?? "BDT", 16),
      message: sanitizeText(params.message ?? "", 240),
      createdAt: now,
      expiresAt: now + durationMs
    };

    const next = structuredClone(this.state);
    next.activeAlert = alert;
    next.recentAlerts = [alert, ...next.recentAlerts].slice(0, 30);
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();

    if (this.state.alertSettings.playSfxChime) {
      this.alertChimeCallback?.(alert);
    }

    if (this.alertTimer) clearTimeout(this.alertTimer);
    this.alertTimer = setTimeout(() => {
      if (this.state.activeAlert?.id === alert.id) {
        this.dismissActiveAlert();
      }
    }, durationMs);
    this.alertTimer.unref();

    return { triggered: true, alert, state: this.state };
  }

  dismissActiveAlert(): MultiPlatformState {
    if (this.alertTimer) {
      clearTimeout(this.alertTimer);
      this.alertTimer = null;
    }
    const next = structuredClone(this.state);
    next.activeAlert = null;
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();
    return this.state;
  }

  dispose(): void {
    this.stopAllConnectors();
    this.relay.stopAll();
    if (this.alertTimer) clearTimeout(this.alertTimer);
  }

  private stopAllConnectors(): void {
    for (const ws of this.twitchSockets.values()) {
      try {
        ws.close();
      } catch {
        // ignore
      }
    }
    this.twitchSockets.clear();
    for (const timer of this.pollTimers.values()) {
      clearInterval(timer);
    }
    this.pollTimers.clear();
  }

  private getAccountSecrets(accountId: string): { streamKey: string; apiToken: string } {
    const row = this.db.db
      .prepare("SELECT stream_key, api_token FROM platform_secrets WHERE account_id = ?")
      .get(accountId) as { stream_key: string; api_token: string } | undefined;
    return {
      streamKey: row?.stream_key ?? "",
      apiToken: row?.api_token ?? ""
    };
  }

  private loadOrInit(brandId: string): MultiPlatformState {
    const row = this.db.db
      .prepare("SELECT state_json FROM multiplatform_state WHERE brand_id = ?")
      .get(brandId) as { state_json: string } | undefined;
    if (row?.state_json) {
      try {
        const parsed = MultiPlatformStateSchema.parse(JSON.parse(row.state_json));
        return { ...parsed, brandId };
      } catch {
        // fallback cleanly
      }
    }
    const fresh = createDefaultMultiPlatformState(brandId);
    this.state = fresh;
    this.persist();
    return fresh;
  }

  private persist(): void {
    this.db.db
      .prepare(
        "INSERT OR REPLACE INTO multiplatform_state (brand_id, state_json, updated_at) VALUES (?, ?, ?)"
      )
      .run(this.brandId, JSON.stringify(this.state), Date.now());
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }
}
