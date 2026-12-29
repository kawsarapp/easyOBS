import { z } from "zod";
import { EASYOBS_META } from "../constants.js";
import { sanitizeHexColor, sanitizeText, sanitizeUrl } from "../security/sanitize.js";

export const DesignIdSchema = z.enum([
  "design-1",
  "design-2",
  "design-3",
  "design-4",
  "design-5",
  "design-6",
  "design-7",
  "design-8"
]);

export const AspectRatioSchema = z.enum(["16x9", "9x16"]);
export const FpsModeSchema = z.union([z.literal(60), z.literal(30)]);
export const LanguageSchema = z.enum(["bn", "en"]);
export const PanicModeSchema = z.enum(["none", "hide_all", "brb_slate"]);
export const SafeZonePresetSchema = z.enum([
  "none",
  "title_safe",
  "facebook_live",
  "youtube_live",
  "reels_9x16"
]);

const cleanText = (maxLen: number) =>
  z.string().transform((val) => sanitizeText(val, maxLen));

const cleanUrl = () => z.string().transform((val) => sanitizeUrl(val));

export const BrandingSchema = z.object({
  channelName: cleanText(80).default("easyOBS বাংলা নিউজ"),
  logoUrl: cleanUrl().default(""),
  logoPosition: z.enum(["top-right", "top-left"]).default("top-right"),
  logoHeightPx: z.number().int().min(32).max(160).default(72),
  primaryColor: z
    .string()
    .transform((v) => sanitizeHexColor(v, "#b91c1c"))
    .default("#b91c1c"),
  accentColor: z
    .string()
    .transform((v) => sanitizeHexColor(v, "#facc15"))
    .default("#facc15"),
  fontFamily: cleanText(100).default("Noto Sans Bengali"),
  customFontUrl: cleanUrl().default(""),
  customFontName: cleanText(80).default("")
});

export const ThemeOverridesSchema = z.object({
  fontScale: z.number().min(0.75).max(1.4).default(1),
  borderRadiusPx: z.number().int().min(0).max(28).default(6),
  safeMarginPx: z.number().int().min(16).max(120).default(52),
  lowerThirdOffsetX: z.number().int().min(-300).max(300).default(0),
  lowerThirdOffsetY: z.number().int().min(-220).max(120).default(0),
  tickerHeightPx: z.number().int().min(50).max(100).default(68),
  surfaceOpacity: z.number().min(0.5).max(1).default(0.94)
});

export const ThemeExportSchema = z.object({
  schemaVersion: z.number().int().default(EASYOBS_META.schemaVersion),
  appId: z.string().default(EASYOBS_META.appId),
  author: z.string().default(EASYOBS_META.authorId),
  name: cleanText(80).default("Custom easyOBS Theme"),
  designId: DesignIdSchema.default("design-1"),
  branding: BrandingSchema.default({}),
  themeOverrides: ThemeOverridesSchema.default({})
});

export const BadgesSchema = z.object({
  liveEnabled: z.boolean().default(true),
  liveLabel: cleanText(30).default("সরাসরি"),
  justInEnabled: z.boolean().default(false),
  justInLabel: cleanText(40).default("এইমাত্র পাওয়া"),
  justInText: cleanText(240).default(""),
  breakingEnabled: z.boolean().default(false),
  breakingLabel: cleanText(40).default("ব্রেকিং নিউজ"),
  breakingText: cleanText(240).default(""),
  autoHideSeconds: z.number().int().min(0).max(300).default(0),
  triggeredAt: z.number().int().min(0).default(0)
});

export const ClockWeatherSchema = z.object({
  showClock: z.boolean().default(true),
  showDate: z.boolean().default(true),
  useBengaliDigits: z.boolean().default(true),
  locationText: cleanText(60).default("ঢাকা"),
  showLocation: z.boolean().default(true),
  showWeather: z.boolean().default(false),
  weatherText: cleanText(40).default("২৬°সে")
});

export const LowerThirdSchema = z.object({
  visible: z.boolean().default(true),
  headline: cleanText(180).default("রাজধানীতে ডিজিটাল ব্রডকাস্ট প্রযুক্তির নতুন দিগন্ত"),
  subheadline: cleanText(200).default("কনফারেন্স হল থেকে সরাসরি যুক্ত হয়েছেন আমাদের প্রতিনিধি"),
  reporterName: cleanText(80).default("কাওসার আহমেদ"),
  reporterRole: cleanText(80).default("সিনিয়র রিপোর্টার, ঢাকা"),
  autoHideSeconds: z.number().int().min(0).max(300).default(0),
  shownAt: z.number().int().min(0).default(0)
});

export const InfoCardSchema = z.object({
  mode: z.enum(["none", "quote", "highlights", "pip"]).default("none"),
  position: z.enum(["left", "right"]).default("right"),
  title: cleanText(100).default("মূল পয়েন্টসমূহ"),
  quoteText: cleanText(320).default(""),
  quoteAuthor: cleanText(80).default(""),
  quoteRole: cleanText(100).default(""),
  avatarUrl: cleanUrl().default(""),
  bullets: z.array(cleanText(160)).max(6).default([]),
  mediaUrl: cleanUrl().default(""),
  mediaType: z.enum(["image", "video"]).default("image")
});

export const QrOverlaySchema = z.object({
  enabled: z.boolean().default(false),
  url: cleanUrl().default(""),
  caption: cleanText(80).default("বিস্তারিত জানতে স্ক্যান করুন"),
  position: z.enum(["top-left", "top-right", "bottom-left", "bottom-right"]).default("bottom-right"),
  sizePx: z.number().int().min(110).max(260).default(160),
  qrDataUrl: z.string().max(100000).default("")
});

export const TickerItemSchema = z.object({
  id: cleanText(64),
  text: cleanText(300),
  source: cleanText(60).default(""),
  enabled: z.boolean().default(true)
});

export const RssFeedConfigSchema = z.object({
  id: cleanText(64),
  name: cleanText(80),
  url: cleanUrl(),
  enabled: z.boolean().default(true)
});

export const TickerSchema = z.object({
  visible: z.boolean().default(true),
  label: cleanText(40).default("শিরোনাম"),
  speedPxPerSec: z.number().int().min(30).max(260).default(95),
  direction: z.enum(["ltr", "rtl"]).default("ltr"),
  separatorMode: z.enum(["logo", "bullet", "pipe"]).default("bullet"),
  items: z.array(TickerItemSchema).max(60).default([]),
  rssEnabled: z.boolean().default(false),
  rssMaxItems: z.number().int().min(1).max(30).default(10),
  rssFeeds: z.array(RssFeedConfigSchema).max(10).default([]),
  rssItems: z.array(TickerItemSchema).max(40).default([])
});

export const AdSlotSchema = z.object({
  enabled: z.boolean().default(false),
  label: cleanText(80).default(""),
  assetUrl: cleanUrl().default(""),
  mediaType: z.enum(["image", "video"]).default("image"),
  scalePercent: z.number().int().min(40).max(150).default(100)
});

export const LBandAdSchema = z.object({
  enabled: z.boolean().default(false),
  label: cleanText(80).default("L-Band স্পন্সর"),
  rightAssetUrl: cleanUrl().default(""),
  bottomAssetUrl: cleanUrl().default(""),
  rightText: cleanText(120).default("স্পন্সর বিজ্ঞাপন"),
  bottomText: cleanText(160).default("আপনার ব্র্যান্ডের বিজ্ঞাপনের জন্য যোগাযোগ করুন"),
  backgroundColor: z
    .string()
    .transform((v) => sanitizeHexColor(v, "#0f172a"))
    .default("#0f172a"),
  rightWidthPx: z.number().int().min(200).max(460).default(320),
  bottomHeightPx: z.number().int().min(110).max(240).default(165)
});

export const AdScheduleRuleSchema = z.object({
  id: cleanText(64),
  slotKey: z.enum(["corner", "side", "bottom", "fullscreen", "lband"]),
  label: cleanText(80).default(""),
  enabled: z.boolean().default(false),
  intervalMinutes: z.number().min(0.25).max(120).default(5),
  durationSeconds: z.number().int().min(3).max(300).default(15)
});

export const AdsSchema = z.object({
  corner: AdSlotSchema.default({}),
  side: AdSlotSchema.default({}),
  bottom: AdSlotSchema.default({}),
  fullscreen: AdSlotSchema.default({}),
  lband: LBandAdSchema.default({}),
  schedules: z.array(AdScheduleRuleSchema).max(12).default([])
});

export const NewsroomPayloadSchema = z.object({
  schemaVersion: z.number().int().default(EASYOBS_META.schemaVersion),
  designId: DesignIdSchema.default("design-1"),
  aspectRatio: AspectRatioSchema.default("16x9"),
  fpsMode: FpsModeSchema.default(60),
  language: LanguageSchema.default("bn"),
  branding: BrandingSchema.default({}),
  themeOverrides: ThemeOverridesSchema.default({}),
  badges: BadgesSchema.default({}),
  clockWeather: ClockWeatherSchema.default({}),
  lowerThird: LowerThirdSchema.default({}),
  infoCard: InfoCardSchema.default({}),
  qrOverlay: QrOverlaySchema.default({}),
  ticker: TickerSchema.default({}),
  ads: AdsSchema.default({})
});

export const BroadcastStateSchema = z.object({
  schemaVersion: z.number().int().default(EASYOBS_META.schemaVersion),
  instanceId: cleanText(80).default(`${EASYOBS_META.obsIdPrefix}studio_main`),
  ownerId: cleanText(40).default(EASYOBS_META.authorId),
  brandId: cleanText(64).default("kawsar_easyobs_default_brand"),
  brandName: cleanText(80).default("easyOBS নিউজ ২৪"),
  preview: NewsroomPayloadSchema,
  onAir: NewsroomPayloadSchema,
  panicMode: PanicModeSchema.default("none"),
  brbTitle: cleanText(120).default("কারিগরি ত্রুটির জন্য দুঃখিত"),
  brbSubtitle: cleanText(200).default("আমরা খুব শীঘ্রই সরাসরি সম্প্রচারে ফিরে আসছি"),
  onAirUpdatedAt: z.number().int().default(0),
  revision: z.number().int().min(0).default(1),
  undoDepth: z.number().int().min(0).default(0)
});

export const RundownCueSchema = z.object({
  id: cleanText(64),
  title: cleanText(100),
  headline: cleanText(180).default(""),
  subheadline: cleanText(200).default(""),
  reporterName: cleanText(80).default(""),
  reporterRole: cleanText(80).default(""),
  breakingEnabled: z.boolean().default(false),
  breakingText: cleanText(240).default(""),
  infoCardMode: z.enum(["none", "quote", "highlights", "pip"]).default("none"),
  infoCardTitle: cleanText(100).default(""),
  infoCardQuote: cleanText(320).default(""),
  infoCardAuthor: cleanText(80).default(""),
  infoCardBullets: z.array(cleanText(160)).max(6).default([]),
  adSlot: z.enum(["none", "corner", "side", "bottom", "fullscreen", "lband"]).default("none"),
  obsScene: cleanText(80).default(""),
  notes: cleanText(300).default(""),
  status: z.enum(["pending", "live", "done"]).default("pending")
});

export const SoundboardPresetSchema = z.enum([
  "breaking_sting",
  "intro_whoosh",
  "news_chime",
  "applause_soft"
]);

export const SoundboardClipSchema = z.object({
  id: cleanText(64),
  name: cleanText(80),
  kind: z.enum(["builtin", "upload"]).default("builtin"),
  builtinPreset: SoundboardPresetSchema.optional(),
  url: cleanUrl().default(""),
  volume: z.number().min(0).max(1).default(0.85),
  hotkey: cleanText(20).default("")
});

export type DesignId = z.infer<typeof DesignIdSchema>;
export type AspectRatio = z.infer<typeof AspectRatioSchema>;
export type FpsMode = z.infer<typeof FpsModeSchema>;
export type Language = z.infer<typeof LanguageSchema>;
export type PanicMode = z.infer<typeof PanicModeSchema>;
export type SafeZonePreset = z.infer<typeof SafeZonePresetSchema>;
export type ThemeOverrides = z.infer<typeof ThemeOverridesSchema>;
export type ThemeExport = z.infer<typeof ThemeExportSchema>;
export type InfoCard = z.infer<typeof InfoCardSchema>;
export type QrOverlay = z.infer<typeof QrOverlaySchema>;
export type TickerItem = z.infer<typeof TickerItemSchema>;
export type RssFeedConfig = z.infer<typeof RssFeedConfigSchema>;
export type AdSlot = z.infer<typeof AdSlotSchema>;
export type LBandAd = z.infer<typeof LBandAdSchema>;
export type AdScheduleRule = z.infer<typeof AdScheduleRuleSchema>;
export type NewsroomPayload = z.infer<typeof NewsroomPayloadSchema>;
export type BroadcastState = z.infer<typeof BroadcastStateSchema>;
export type RundownCue = z.infer<typeof RundownCueSchema>;
export type SoundboardPreset = z.infer<typeof SoundboardPresetSchema>;
export type SoundboardClip = z.infer<typeof SoundboardClipSchema>;

export function createDefaultNewsroomPayload(channelName = "easyOBS নিউজ ২৪"): NewsroomPayload {
  return NewsroomPayloadSchema.parse({
    schemaVersion: EASYOBS_META.schemaVersion,
    designId: "design-1",
    aspectRatio: "16x9",
    fpsMode: 60,
    language: "bn",
    branding: {
      channelName,
      logoUrl: "",
      logoPosition: "top-right",
      logoHeightPx: 72,
      primaryColor: "#b91c1c",
      accentColor: "#facc15",
      fontFamily: "Noto Sans Bengali",
      customFontUrl: "",
      customFontName: ""
    },
    themeOverrides: {
      fontScale: 1,
      borderRadiusPx: 6,
      safeMarginPx: 52,
      lowerThirdOffsetX: 0,
      lowerThirdOffsetY: 0,
      tickerHeightPx: 68,
      surfaceOpacity: 0.94
    },
    badges: {
      liveEnabled: true,
      liveLabel: "সরাসরি",
      justInEnabled: true,
      justInLabel: "এইমাত্র পাওয়া",
      justInText: "উইন্ডোজ ও লিনাক্সে easyOBS প্রোডাকশন ব্রডকাস্ট স্টুডিও চালু হয়েছে",
      breakingEnabled: false,
      breakingLabel: "ব্রেকিং নিউজ",
      breakingText: "",
      autoHideSeconds: 0,
      triggeredAt: 0
    },
    clockWeather: {
      showClock: true,
      showDate: true,
      useBengaliDigits: true,
      locationText: "ঢাকা",
      showLocation: true,
      showWeather: true,
      weatherText: "২৬°সে"
    },
    lowerThird: {
      visible: true,
      headline: "OBS-এ টিভি-মানের সরাসরি বাংলা সংবাদ সম্প্রচার",
      subheadline: "প্রিভিউ থেকে এক ক্লিকেই (Ctrl+Enter) অন-এয়ারে আপডেট",
      reporterName: "কাওসার",
      reporterRole: "চিফ প্রডিউসার · ঢাকা স্টুডিও",
      autoHideSeconds: 0,
      shownAt: 0
    },
    infoCard: {
      mode: "none",
      position: "right",
      title: "আজকের মূল পয়েন্ট",
      quoteText: "প্রযুক্তির সঠিক ব্যবহারে যেকোনো নিউজরুম এখন টিভি-মানের সরাসরি সম্প্রচার করতে পারে।",
      quoteAuthor: "কাওসার",
      quoteRole: "সিস্টেম আর্কিটেক্ট, easyOBS",
      avatarUrl: "",
      bullets: [
        "উইন্ডোজ ও লিনাক্সে ১০০% অফলাইন-ফার্স্ট ওভারলে",
        "এক ক্লিকে L-Band বিজ্ঞাপন ও Proof-of-Play রিপোর্ট",
        "মাল্টি-ব্র্যান্ড চ্যানেল প্রোফাইল ও রানডাউন অটোমেশন"
      ],
      mediaUrl: "",
      mediaType: "image"
    },
    qrOverlay: {
      enabled: false,
      url: "",
      caption: "বিস্তারিত জানতে স্ক্যান করুন",
      position: "bottom-right",
      sizePx: 160,
      qrDataUrl: ""
    },
    ticker: {
      visible: true,
      label: "শিরোনাম",
      speedPxPerSec: 95,
      direction: "ltr",
      separatorMode: "bullet",
      items: [
        {
          id: "kawsar_easyobs_tick_1",
          text: "easyOBS দিয়ে উইন্ডোজ ও লিনাক্স উভয় পিসিতেই ৬০fps টিভি-স্টাইল বাংলা লাইভ সম্প্রচার সম্ভব",
          source: "স্টুডিও ডেস্ক",
          enabled: true
        },
        {
          id: "kawsar_easyobs_tick_2",
          text: "বাম পাশে প্রিভিউ দেখে Ctrl+Enter চাপলেই কয়েক মিলিসেকেন্ডে OBS পর্দায় লেখা আপডেট হবে",
          source: "কন্ট্রোল রুম",
          enabled: true
        },
        {
          id: "kawsar_easyobs_tick_3",
          text: "যেকোনো জরুরি মুহূর্তে প্যানিক বাটন ব্যবহার করে নিরাপদে ওভারলে নিয়ন্ত্রণ করুন",
          source: "ব্রডকাস্ট অ্যালার্ট",
          enabled: true
        }
      ],
      rssEnabled: false,
      rssMaxItems: 10,
      rssFeeds: [],
      rssItems: []
    },
    ads: {
      corner: { enabled: false, label: "কর্নার স্পন্সর", assetUrl: "", mediaType: "image", scalePercent: 100 },
      side: { enabled: false, label: "সাইড ব্যানার", assetUrl: "", mediaType: "image", scalePercent: 100 },
      bottom: { enabled: false, label: "বটম স্পন্সর", assetUrl: "", mediaType: "image", scalePercent: 100 },
      fullscreen: { enabled: false, label: "ফুল-স্ক্রিন কমার্শিয়াল", assetUrl: "", mediaType: "image", scalePercent: 100 },
      lband: {
        enabled: false,
        label: "L-Band স্পন্সর",
        rightAssetUrl: "",
        bottomAssetUrl: "",
        rightText: "প্রাইম স্পন্সর",
        bottomText: "easyOBS L-Band টিভি বিজ্ঞাপন — আপনার ব্র্যান্ডকে সবার সামনে তুলে ধরুন",
        backgroundColor: "#0f172a",
        rightWidthPx: 320,
        bottomHeightPx: 165
      },
      schedules: []
    }
  });
}

export function createDefaultSoundboardClips(): SoundboardClip[] {
  return [
    {
      id: "kawsar_easyobs_sfx_breaking",
      name: "ব্রেকিং নিউজ স্টিং",
      kind: "builtin",
      builtinPreset: "breaking_sting",
      url: "",
      volume: 0.85,
      hotkey: "1"
    },
    {
      id: "kawsar_easyobs_sfx_whoosh",
      name: "ইন্ট্রো ট্রানজিশন হুশ",
      kind: "builtin",
      builtinPreset: "intro_whoosh",
      url: "",
      volume: 0.8,
      hotkey: "2"
    },
    {
      id: "kawsar_easyobs_sfx_chime",
      name: "হেডলাইন চাইম",
      kind: "builtin",
      builtinPreset: "news_chime",
      url: "",
      volume: 0.8,
      hotkey: "3"
    },
    {
      id: "kawsar_easyobs_sfx_applause",
      name: "সফট করতালি",
      kind: "builtin",
      builtinPreset: "applause_soft",
      url: "",
      volume: 0.75,
      hotkey: "4"
    }
  ];
}
