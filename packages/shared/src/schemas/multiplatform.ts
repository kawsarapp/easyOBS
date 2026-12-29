import { z } from "zod";
import { EASYOBS_META } from "../constants.js";
import { sanitizeMultilineText, sanitizeText, sanitizeUrl } from "../security/sanitize.js";

export const StreamPlatformIdSchema = z.enum([
  "facebook",
  "youtube",
  "tiktok",
  "instagram",
  "twitch",
  "linkedin",
  "kick",
  "x",
  "custom"
]);

export const PlatformStreamStatusSchema = z.enum([
  "offline",
  "connecting",
  "live",
  "reconnecting",
  "error"
]);

export const PlatformCanvasTargetSchema = z.enum(["16x9", "9x16"]);

export const PlatformCatalogItemSchema = z.object({
  id: StreamPlatformIdSchema,
  name: z.string(),
  defaultRtmpUrl: z.string(),
  defaultCanvas: PlatformCanvasTargetSchema,
  supportsLiveChat: z.boolean(),
  supportsOAuthApi: z.boolean(),
  brandColor: z.string()
});

export const STREAM_PLATFORM_CATALOG = [
  {
    id: "facebook",
    name: "Facebook Live",
    defaultRtmpUrl: "rtmps://live-api-s.facebook.com:443/rtmp/",
    defaultCanvas: "16x9",
    supportsLiveChat: true,
    supportsOAuthApi: true,
    brandColor: "#1877f2"
  },
  {
    id: "youtube",
    name: "YouTube Live",
    defaultRtmpUrl: "rtmp://a.rtmp.youtube.com/live2/",
    defaultCanvas: "16x9",
    supportsLiveChat: true,
    supportsOAuthApi: true,
    brandColor: "#ff0000"
  },
  {
    id: "tiktok",
    name: "TikTok Live",
    defaultRtmpUrl: "rtmp://push.tiktokv.com/live/",
    defaultCanvas: "9x16",
    supportsLiveChat: true,
    supportsOAuthApi: false,
    brandColor: "#fe2c55"
  },
  {
    id: "instagram",
    name: "Instagram Live",
    defaultRtmpUrl: "rtmps://live-upload.instagram.com:443/rtmp/",
    defaultCanvas: "9x16",
    supportsLiveChat: true,
    supportsOAuthApi: false,
    brandColor: "#e1306c"
  },
  {
    id: "twitch",
    name: "Twitch",
    defaultRtmpUrl: "rtmp://live.twitch.tv/app/",
    defaultCanvas: "16x9",
    supportsLiveChat: true,
    supportsOAuthApi: true,
    brandColor: "#9146ff"
  },
  {
    id: "linkedin",
    name: "LinkedIn Live",
    defaultRtmpUrl: "rtmps://1-edge-upload.linkedin.com:443/live/",
    defaultCanvas: "16x9",
    supportsLiveChat: true,
    supportsOAuthApi: true,
    brandColor: "#0a66c2"
  },
  {
    id: "kick",
    name: "Kick",
    defaultRtmpUrl: "rtmps://fa723fc1b171.global-contribute.live-video.net/app/",
    defaultCanvas: "16x9",
    supportsLiveChat: true,
    supportsOAuthApi: false,
    brandColor: "#53fc18"
  },
  {
    id: "x",
    name: "X (Twitter) Live",
    defaultRtmpUrl: "rtmp://va.pscp.tv:80/x/",
    defaultCanvas: "16x9",
    supportsLiveChat: true,
    supportsOAuthApi: false,
    brandColor: "#0f172a"
  },
  {
    id: "custom",
    name: "Custom RTMP / SRT",
    defaultRtmpUrl: "rtmp://",
    defaultCanvas: "16x9",
    supportsLiveChat: false,
    supportsOAuthApi: false,
    brandColor: "#0ea5e9"
  }
] as const;

export const ConnectedPlatformAccountSchema = z.object({
  id: z.string(),
  platform: StreamPlatformIdSchema,
  label: z.string().transform((v) => sanitizeText(v, 80)),
  channelHandle: z
    .string()
    .transform((v) => sanitizeText(v, 80))
    .default(""),
  rtmpUrl: z.string().transform((v) => sanitizeText(v, 260)),
  streamKeyMasked: z.string().default(""),
  hasStreamKey: z.boolean().default(false),
  hasApiToken: z.boolean().default(false),
  liveTargetId: z
    .string()
    .transform((v) => sanitizeText(v, 160))
    .default(""),
  canvas: PlatformCanvasTargetSchema.default("16x9"),
  enabledForGoLive: z.boolean().default(true),
  chatEnabled: z.boolean().default(true),
  status: PlatformStreamStatusSchema.default("offline"),
  chatStatus: z.enum(["disconnected", "connected", "polling", "error"]).default("disconnected"),
  liveViewers: z.number().int().min(0).default(0),
  bitrateKbps: z.number().min(0).default(0),
  startedAt: z.number().int().default(0),
  lastError: z
    .string()
    .transform((v) => sanitizeText(v, 220))
    .default("")
});

export const UnifiedBroadcastMetadataSchema = z.object({
  title: z
    .string()
    .transform((v) => sanitizeText(v, 140))
    .default("easyOBS সরাসরি সম্প্রচার — লাইভ নিউজ বুলেটিন"),
  description: z
    .string()
    .transform((v) => sanitizeMultilineText(v, 2000))
    .default("easyOBS স্টুডিও (by Kawsar) থেকে সরাসরি সম্প্রচার। লাইভ আপডেট পেতে ফলো ও সাবস্ক্রাইব করুন।"),
  category: z
    .string()
    .transform((v) => sanitizeText(v, 60))
    .default("News & Politics"),
  privacy: z.enum(["public", "unlisted", "private"]).default("public"),
  thumbnailUrl: z
    .string()
    .transform((v) => sanitizeUrl(v))
    .default(""),
  relayInput16x9Url: z
    .string()
    .transform((v) => sanitizeText(v, 260))
    .default("rtmp://127.0.0.1:1935/live/kawsar_16x9"),
  relayInput9x16Url: z
    .string()
    .transform((v) => sanitizeText(v, 260))
    .default("rtmp://127.0.0.1:1935/live/kawsar_9x16"),
  liveActive: z.boolean().default(false),
  liveStartedAt: z.number().int().default(0)
});

export const AutoModerationConfigSchema = z.object({
  enabled: z.boolean().default(true),
  blockUrls: z.boolean().default(true),
  blockRepeatedSpam: z.boolean().default(true),
  maxMessageLength: z.number().int().min(40).max(500).default(240),
  blockedWords: z
    .array(z.string().transform((v) => sanitizeText(v, 60)))
    .default([
      "scam",
      "phishing",
      "free crypto",
      "bet365",
      "জুয়া",
      "বাজি",
      "ফেক লিংক",
      "গালি"
    ]),
  blockedAuthors: z.array(z.string().transform((v) => sanitizeText(v, 80))).default([])
});

export const UnifiedChatMessageSchema = z.object({
  id: z.string(),
  platform: StreamPlatformIdSchema,
  accountId: z.string().default(""),
  authorName: z.string().transform((v) => sanitizeText(v, 80)),
  authorBadge: z
    .string()
    .transform((v) => sanitizeText(v, 40))
    .default(""),
  message: z.string().transform((v) => sanitizeText(v, 360)),
  flaggedReason: z
    .string()
    .transform((v) => sanitizeText(v, 120))
    .default(""),
  quarantined: z.boolean().default(false),
  createdAt: z.number().int()
});

export const DonationAlertKindSchema = z.enum([
  "youtube_superchat",
  "facebook_stars",
  "twitch_bits",
  "bkash_donation",
  "nagad_donation",
  "custom_donation"
]);

export const DonationAlertSchema = z.object({
  id: z.string(),
  kind: DonationAlertKindSchema,
  platform: StreamPlatformIdSchema.default("youtube"),
  senderName: z.string().transform((v) => sanitizeText(v, 80)),
  amountDisplay: z.string().transform((v) => sanitizeText(v, 40)),
  amountNumeric: z.number().min(0).default(0),
  currency: z
    .string()
    .transform((v) => sanitizeText(v, 16))
    .default("BDT"),
  message: z
    .string()
    .transform((v) => sanitizeText(v, 240))
    .default(""),
  createdAt: z.number().int(),
  expiresAt: z.number().int()
});

export const DonationAlertSettingsSchema = z.object({
  enabled: z.boolean().default(true),
  durationSeconds: z.number().int().min(3).max(30).default(8),
  minAmountThreshold: z.number().min(0).default(0),
  playSfxChime: z.boolean().default(true)
});

export const MultiPlatformStateSchema = z.object({
  schemaVersion: z.number().int().default(EASYOBS_META.schemaVersion),
  brandId: z.string().default("kawsar_easyobs_default_brand"),
  accounts: z.array(ConnectedPlatformAccountSchema).default([]),
  broadcast: UnifiedBroadcastMetadataSchema.default({}),
  moderation: AutoModerationConfigSchema.default({}),
  chatInbox: z.array(UnifiedChatMessageSchema).default([]),
  quarantineQueue: z.array(UnifiedChatMessageSchema).default([]),
  crossPostHistory: z
    .array(
      z.object({
        id: z.string(),
        text: z.string(),
        platforms: z.array(StreamPlatformIdSchema),
        sentAt: z.number().int()
      })
    )
    .default([]),
  alertSettings: DonationAlertSettingsSchema.default({}),
  activeAlert: DonationAlertSchema.nullable().default(null),
  recentAlerts: z.array(DonationAlertSchema).default([]),
  revision: z.number().int().min(0).default(1)
});

export type StreamPlatformId = z.infer<typeof StreamPlatformIdSchema>;
export type PlatformStreamStatus = z.infer<typeof PlatformStreamStatusSchema>;
export type ConnectedPlatformAccount = z.infer<typeof ConnectedPlatformAccountSchema>;
export type UnifiedBroadcastMetadata = z.infer<typeof UnifiedBroadcastMetadataSchema>;
export type AutoModerationConfig = z.infer<typeof AutoModerationConfigSchema>;
export type UnifiedChatMessage = z.infer<typeof UnifiedChatMessageSchema>;
export type DonationAlertKind = z.infer<typeof DonationAlertKindSchema>;
export type DonationAlert = z.infer<typeof DonationAlertSchema>;
export type MultiPlatformState = z.infer<typeof MultiPlatformStateSchema>;

export function createDefaultMultiPlatformState(
  brandId = "kawsar_easyobs_default_brand"
): MultiPlatformState {
  return MultiPlatformStateSchema.parse({
    brandId,
    accounts: [
      {
        id: `${EASYOBS_META.obsIdPrefix}mp_fb_main`,
        platform: "facebook",
        label: "Facebook Main Page",
        channelHandle: "@easyobs.bd",
        rtmpUrl: "rtmps://live-api-s.facebook.com:443/rtmp/",
        canvas: "16x9",
        enabledForGoLive: true,
        chatEnabled: true
      },
      {
        id: `${EASYOBS_META.obsIdPrefix}mp_yt_main`,
        platform: "youtube",
        label: "YouTube News Channel",
        channelHandle: "@easyOBSNews",
        rtmpUrl: "rtmp://a.rtmp.youtube.com/live2/",
        canvas: "16x9",
        enabledForGoLive: true,
        chatEnabled: true
      },
      {
        id: `${EASYOBS_META.obsIdPrefix}mp_tiktok_9x16`,
        platform: "tiktok",
        label: "TikTok Vertical Live",
        channelHandle: "@easyobs.live",
        rtmpUrl: "rtmp://push.tiktokv.com/live/",
        canvas: "9x16",
        enabledForGoLive: false,
        chatEnabled: true
      },
      {
        id: `${EASYOBS_META.obsIdPrefix}mp_twitch_main`,
        platform: "twitch",
        label: "Twitch Live",
        channelHandle: "easyobs_bd",
        rtmpUrl: "rtmp://live.twitch.tv/app/",
        canvas: "16x9",
        enabledForGoLive: false,
        chatEnabled: true
      }
    ]
  });
}
