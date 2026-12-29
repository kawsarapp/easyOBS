import { z } from "zod";
import { EASYOBS_META } from "../constants.js";
import { sanitizeMultilineText, sanitizeText, sanitizeUrl } from "../security/sanitize.js";

const cleanText = (maxLen: number) =>
  z.string().transform((val) => sanitizeText(val, maxLen));
const cleanMultiline = (maxLen: number) =>
  z.string().transform((val) => sanitizeMultilineText(val, maxLen));
const cleanUrl = () => z.string().transform((val) => sanitizeUrl(val));

export const SttProviderSchema = z.enum([
  "browser_speech",
  "whisper_local",
  "vosk_local",
  "cloud_webhook"
]);

export const CaptionsStateSchema = z.object({
  enabled: z.boolean().default(false),
  language: z.enum(["bn-BD", "en-US"]).default("bn-BD"),
  provider: SttProviderSchema.default("browser_speech"),
  fontSizePx: z.number().int().min(20).max(56).default(32),
  maxLines: z.union([z.literal(1), z.literal(2), z.literal(3)]).default(2),
  clearAfterSeconds: z.number().int().min(2).max(30).default(8),
  currentText: cleanText(360).default(""),
  interimText: cleanText(360).default(""),
  updatedAt: z.number().int().min(0).default(0),
  history: z
    .array(
      z.object({
        id: cleanText(64),
        text: cleanText(360),
        ts: z.number().int()
      })
    )
    .max(50)
    .default([])
});

export const TeleprompterStateSchema = z.object({
  script: cleanMultiline(15000).default(
    "সুপ্রিয় দর্শক, আসসালামু আলাইকুম।\n\neasyOBS ব্রডকাস্ট স্টুডিওর আজকের বিশেষ সংবাদে আপনাদের স্বাগতম।\n\nশুরুতেই দেখে নেব আজকের প্রধান প্রধান শিরোনামগুলো...\n\n[বিরতি — ক্যামেরা ১-এ থাকুন]\n\nরাজধানী ঢাকাসহ সারাদেশে ডিজিটাল ব্রডকাস্ট প্রযুক্তির নতুন যুগের সূচনা হয়েছে।"
  ),
  scrolling: z.boolean().default(false),
  speedPxPerSec: z.number().int().min(10).max(160).default(45),
  fontSizePx: z.number().int().min(28).max(110).default(56),
  mirrorHorizontal: z.boolean().default(false),
  mirrorVertical: z.boolean().default(false),
  showGuideLine: z.boolean().default(true),
  scrollPositionPx: z.number().min(0).default(0),
  scrollCommandId: z.number().int().min(0).default(0)
});

export const ClipBookmarkSchema = z.object({
  id: cleanText(64),
  label: cleanText(100),
  durationSec: z.number().int().min(5).max(180).default(30),
  cropMode: z.enum(["center_crop", "blur_pad"]).default("center_crop"),
  status: z.enum(["bookmarked", "processing", "ready", "error"]).default("bookmarked"),
  outputUrl: cleanUrl().default(""),
  outputFilename: cleanText(160).default(""),
  errorMessage: cleanText(200).default(""),
  createdAt: z.number().int()
});

export const RtmpDestinationSchema = z.object({
  id: cleanText(64),
  name: cleanText(80),
  platform: z.enum(["facebook", "youtube", "custom"]).default("custom"),
  rtmpUrl: cleanText(240),
  streamKeyMasked: cleanText(80).default(""),
  enabled: z.boolean().default(true)
});

export const SrtFallbackStateSchema = z.object({
  enabled: z.boolean().default(false),
  listenUrl: cleanText(240).default("srt://0.0.0.0:9000?mode=listener&latency=200"),
  signalStatus: z.enum(["offline", "connected", "reconnecting"]).default("offline"),
  fallbackSlateActive: z.boolean().default(false),
  fallbackTitle: cleanText(120).default("ফিল্ড সংযোগ পুনঃস্থাপন হচ্ছে..."),
  fallbackSubtitle: cleanText(200).default("নেটওয়ার্ক স্বাভাবিক হওয়া মাত্রই সরাসরি চিত্র ফিরে আসবে"),
  lastHeartbeatAt: z.number().int().min(0).default(0)
});

export const ProductionToolsStateSchema = z.object({
  schemaVersion: z.number().int().default(EASYOBS_META.schemaVersion),
  brandId: cleanText(64).default("kawsar_easyobs_default_brand"),
  captions: CaptionsStateSchema.default({}),
  teleprompter: TeleprompterStateSchema.default({}),
  bookmarks: z.array(ClipBookmarkSchema).max(50).default([]),
  rtmpDestinations: z.array(RtmpDestinationSchema).max(6).default([]),
  multiStreamActive: z.boolean().default(false),
  cleanDirtyRecordingMode: z.enum(["dirty_only", "clean_and_dirty"]).default("clean_and_dirty"),
  srt: SrtFallbackStateSchema.default({}),
  revision: z.number().int().min(0).default(1)
});

export type SttProvider = z.infer<typeof SttProviderSchema>;
export type CaptionsState = z.infer<typeof CaptionsStateSchema>;
export type TeleprompterState = z.infer<typeof TeleprompterStateSchema>;
export type ClipBookmark = z.infer<typeof ClipBookmarkSchema>;
export type RtmpDestination = z.infer<typeof RtmpDestinationSchema>;
export type SrtFallbackState = z.infer<typeof SrtFallbackStateSchema>;
export type ProductionToolsState = z.infer<typeof ProductionToolsStateSchema>;

export function createDefaultProductionToolsState(
  brandId = "kawsar_easyobs_default_brand"
): ProductionToolsState {
  return ProductionToolsStateSchema.parse({
    schemaVersion: EASYOBS_META.schemaVersion,
    brandId,
    rtmpDestinations: [
      {
        id: "kawsar_easyobs_rtmp_fb",
        name: "Facebook Page Live",
        platform: "facebook",
        rtmpUrl: "rtmps://live-api-s.facebook.com:443/rtmp/",
        streamKeyMasked: "",
        enabled: true
      },
      {
        id: "kawsar_easyobs_rtmp_yt",
        name: "YouTube Channel Live",
        platform: "youtube",
        rtmpUrl: "rtmp://a.rtmp.youtube.com/live2/",
        streamKeyMasked: "",
        enabled: false
      }
    ]
  });
}
