import { z } from "zod";
import { EASYOBS_META } from "../constants.js";
import { sanitizeMultilineText, sanitizeText, sanitizeUrl } from "../security/sanitize.js";

export const AutoDirectorConfigSchema = z.object({
  enabled: z.boolean().default(false),
  cooldownSeconds: z.number().int().min(1).max(30).default(4),
  switchObsScenes: z.boolean().default(true),
  switchGuestSpotlight: z.boolean().default(true),
  speakerSceneMap: z.record(z.string(), z.string()).default({}),
  lastSwitchedPeerId: z.string().default(""),
  lastSwitchedPeerName: z.string().default(""),
  lastSwitchedAt: z.number().int().default(0),
  switchCount: z.number().int().min(0).default(0)
});

export const AiNewsDraftSchema = z.object({
  provider: z
    .enum(["offline_heuristic", "ollama_local", "openai_compatible"])
    .default("offline_heuristic"),
  endpointUrl: z
    .string()
    .transform((v) => sanitizeText(v, 240))
    .default("http://127.0.0.1:11434/api/generate"),
  modelName: z
    .string()
    .transform((v) => sanitizeText(v, 80))
    .default("llama3.1"),
  lastSourceText: z
    .string()
    .transform((v) => sanitizeMultilineText(v, 4000))
    .default(""),
  headline: z
    .string()
    .transform((v) => sanitizeText(v, 160))
    .default(""),
  subheadline: z
    .string()
    .transform((v) => sanitizeText(v, 220))
    .default(""),
  tickers: z.array(z.string().transform((v) => sanitizeText(v, 220))).default([]),
  teleprompterScript: z
    .string()
    .transform((v) => sanitizeMultilineText(v, 10000))
    .default(""),
  youtubeTitle: z
    .string()
    .transform((v) => sanitizeText(v, 120))
    .default(""),
  youtubeDescription: z
    .string()
    .transform((v) => sanitizeMultilineText(v, 2000))
    .default(""),
  seoTags: z.array(z.string().transform((v) => sanitizeText(v, 40))).default([]),
  generatedAt: z.number().int().default(0)
});

export const WhisperTranslationStateSchema = z.object({
  whisperServerUrl: z
    .string()
    .transform((v) => sanitizeText(v, 240))
    .default("http://127.0.0.1:8080/inference"),
  whisperStatus: z.enum(["idle", "connected", "offline"]).default("idle"),
  bilingualEnabled: z.boolean().default(false),
  sourceLang: z.enum(["bn", "en"]).default("bn"),
  targetLang: z.enum(["en", "bn"]).default("en"),
  translationProvider: z
    .enum(["offline_glossary", "libretranslate", "ollama_local"])
    .default("offline_glossary"),
  translationEndpointUrl: z
    .string()
    .transform((v) => sanitizeText(v, 240))
    .default(""),
  secondaryText: z
    .string()
    .transform((v) => sanitizeText(v, 360))
    .default(""),
  secondaryUpdatedAt: z.number().int().default(0)
});

export const ViralSpikeEventSchema = z.object({
  id: z.string(),
  reason: z.string().transform((v) => sanitizeText(v, 140)),
  intensityScore: z.number().int().min(1).max(100).default(75),
  captionText: z.string().transform((v) => sanitizeText(v, 120)).default(""),
  clipUrl: z.string().default(""),
  clipFilename: z.string().default(""),
  status: z.enum(["detected", "rendering", "ready", "error"]).default("detected"),
  createdAt: z.number().int()
});

export const ViralDetectorStateSchema = z.object({
  enabled: z.boolean().default(true),
  chatSpikeThresholdPerMin: z.number().int().min(3).max(200).default(10),
  burnBanglaCaptions: z.boolean().default(true),
  events: z.array(ViralSpikeEventSchema).default([])
});

export const MojoSubmissionSchema = z.object({
  id: z.string(),
  source: z.enum(["telegram", "whatsapp", "web_mojo"]).default("telegram"),
  reporterName: z.string().transform((v) => sanitizeText(v, 80)),
  location: z
    .string()
    .transform((v) => sanitizeText(v, 60))
    .default(""),
  text: z.string().transform((v) => sanitizeMultilineText(v, 1200)),
  mediaUrl: z
    .string()
    .transform((v) => sanitizeUrl(v))
    .default(""),
  mediaType: z.enum(["none", "image", "video"]).default("none"),
  status: z
    .enum(["pending", "approved_ticker", "approved_lower_third", "approved_pip", "rejected"])
    .default("pending"),
  createdAt: z.number().int()
});

export const MojoBotStateSchema = z.object({
  telegramEnabled: z.boolean().default(false),
  hasTelegramBotToken: z.boolean().default(false),
  telegramStatus: z.enum(["disconnected", "polling", "error"]).default("disconnected"),
  whatsappWebhookEnabled: z.boolean().default(true),
  lastError: z.string().default(""),
  submissions: z.array(MojoSubmissionSchema).default([])
});

export const PublicTunnelStateSchema = z.object({
  provider: z.enum(["cloudflare", "tailscale"]).default("cloudflare"),
  status: z.enum(["offline", "starting", "online", "error"]).default("offline"),
  publicUrl: z.string().default(""),
  cloudflaredInstalled: z.boolean().default(false),
  tailscaleInstalled: z.boolean().default(false),
  startedAt: z.number().int().default(0),
  lastError: z.string().default("")
});

export const AiDirectorMojoStateSchema = z.object({
  schemaVersion: z.number().int().default(EASYOBS_META.schemaVersion),
  brandId: z.string().default("kawsar_easyobs_default_brand"),
  director: AutoDirectorConfigSchema.default({}),
  newsDraft: AiNewsDraftSchema.default({}),
  whisper: WhisperTranslationStateSchema.default({}),
  viral: ViralDetectorStateSchema.default({}),
  mojo: MojoBotStateSchema.default({}),
  tunnel: PublicTunnelStateSchema.default({}),
  revision: z.number().int().min(0).default(1)
});

export type AutoDirectorConfig = z.infer<typeof AutoDirectorConfigSchema>;
export type AiNewsDraft = z.infer<typeof AiNewsDraftSchema>;
export type WhisperTranslationState = z.infer<typeof WhisperTranslationStateSchema>;
export type ViralSpikeEvent = z.infer<typeof ViralSpikeEventSchema>;
export type MojoSubmission = z.infer<typeof MojoSubmissionSchema>;
export type PublicTunnelState = z.infer<typeof PublicTunnelStateSchema>;
export type AiDirectorMojoState = z.infer<typeof AiDirectorMojoStateSchema>;

export function createDefaultAiDirectorMojoState(
  brandId = "kawsar_easyobs_default_brand"
): AiDirectorMojoState {
  return AiDirectorMojoStateSchema.parse({
    brandId
  });
}
