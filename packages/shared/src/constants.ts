/**
 * Global identity, namespace, and catalog constants for easyOBS.
 * All identifiers carry the `kawsar` signature namespace for clean ownership
 * and conflict-free OBS / filesystem / HTTP integration.
 */
export const EASYOBS_META = {
  appName: "easyOBS",
  appId: "bd.kawsar.easyobs",
  authorId: "kawsar",
  authorName: "Kawsar",
  obsIdPrefix: "kawsar_easyobs_",
  authHeader: "x-kawsar-easyobs-token",
  dataDirName: "kawsar-easyobs",
  dbFilename: "kawsar_easyobs.db",
  profilePrefix: "kawsar_easyobs",
  defaultPort: 4780,
  defaultHost: "0.0.0.0",
  schemaVersion: 8,
  version: "2.0.0"
} as const;

export const OBS_SCENE_IDS = {
  live: "লাইভ (easyOBS)",
  cameraOnly: "শুধু ক্যামেরা (easyOBS)",
  graphicsOnly: "শুধু লেখা (easyOBS)",
  sports: "স্পোর্টস লাইভ (easyOBS)",
  talkshow: "টক-শো ও গেস্ট (easyOBS)"
} as const;

export const OBS_SOURCE_IDS = {
  overlay16x9: `${EASYOBS_META.obsIdPrefix}overlay_16x9`,
  overlay9x16: `${EASYOBS_META.obsIdPrefix}overlay_9x16`,
  sportsOverlay: `${EASYOBS_META.obsIdPrefix}sports_overlay`,
  cameraInput: `${EASYOBS_META.obsIdPrefix}camera_main`,
  replayMedia: `${EASYOBS_META.obsIdPrefix}replay_player`
} as const;

export interface BroadcastDesignMeta {
  id:
    | "design-1"
    | "design-2"
    | "design-3"
    | "design-4"
    | "design-5"
    | "design-6"
    | "design-7"
    | "design-8";
  nameBn: string;
  nameEn: string;
  descriptionBn: string;
  primaryColor: string;
  accentColor: string;
  surfaceColor: string;
}

export const BROADCAST_DESIGN_CATALOG: readonly BroadcastDesignMeta[] = [
  {
    id: "design-1",
    nameBn: "ডিজাইন ১ — ক্লাসিক লাল নিউজ",
    nameEn: "Design 1 — Classic Red News",
    descriptionBn: "প্রচলিত ২৪-ঘণ্টা বাংলা টিভি নিউজ স্টাইল",
    primaryColor: "#b91c1c",
    accentColor: "#facc15",
    surfaceColor: "#0f172a"
  },
  {
    id: "design-2",
    nameBn: "ডিজাইন ২ — প্রাইম নেভি",
    nameEn: "Design 2 — Prime Navy",
    descriptionBn: "প্রাইমটাইম বুলেটিনের গাঢ় নীল ও সোনালি থিম",
    primaryColor: "#1d4ed8",
    accentColor: "#f59e0b",
    surfaceColor: "#0b132b"
  },
  {
    id: "design-3",
    nameBn: "ডিজাইন ৩ — ব্রেকিং অ্যাম্বার",
    nameEn: "Design 3 — Breaking Amber",
    descriptionBn: "জরুরি ব্রেকিং নিউজ ও হাই-অ্যালার্ট স্টাইল",
    primaryColor: "#d97706",
    accentColor: "#dc2626",
    surfaceColor: "#111827"
  },
  {
    id: "design-4",
    nameBn: "ডিজাইন ৪ — এমারেল্ড মডার্ন",
    nameEn: "Design 4 — Emerald Modern",
    descriptionBn: "সবুজ-নীল আধুনিক ডিজিটাল নিউজরুম লুক",
    primaryColor: "#047857",
    accentColor: "#34d399",
    surfaceColor: "#06202b"
  },
  {
    id: "design-5",
    nameBn: "ডিজাইন ৫ — ক্লিন হোয়াইট স্টুডিও",
    nameEn: "Design 5 — Clean White Studio",
    descriptionBn: "সাদা ও গাঢ় লাল পরিচ্ছন্ন আন্তর্জাতিক নিউজ স্টাইল",
    primaryColor: "#dc2626",
    accentColor: "#0f172a",
    surfaceColor: "#f8fafc"
  },
  {
    id: "design-6",
    nameBn: "ডিজাইন ৬ — মিডনাইট গোল্ড টক",
    nameEn: "Design 6 — Midnight Gold Talk",
    descriptionBn: "টক-শো ও বিশ্লেষণমূলক অনুষ্ঠানের প্রিমিয়াম থিম",
    primaryColor: "#1e1b4b",
    accentColor: "#eab308",
    surfaceColor: "#090d16"
  },
  {
    id: "design-7",
    nameBn: "ডিজাইন ৭ — মোজো গ্র্যাডিয়েন্ট",
    nameEn: "Design 7 — MoJo Gradient",
    descriptionBn: "মোবাইল জার্নালিজম ও সোশ্যাল লাইভ (৯:১৬-এ দারুণ)",
    primaryColor: "#7c3aed",
    accentColor: "#f43f5e",
    surfaceColor: "#111827"
  },
  {
    id: "design-8",
    nameBn: "ডিজাইন ৮ — আল্ট্রা মিনিমাল গ্লাস",
    nameEn: "Design 8 — Ultra Minimal Glass",
    descriptionBn: "স্বচ্ছ গ্লাসমরফিজম ও কম জায়গায় পরিষ্কার গ্রাফিক্স",
    primaryColor: "#0284c7",
    accentColor: "#38bdf8",
    surfaceColor: "rgba(15, 23, 42, 0.82)"
  }
] as const;

export const BUNDLED_FONT_FAMILIES = [
  { id: "Noto Sans Bengali", label: "Noto Sans Bengali (ডিফল্ট বাংলা)" },
  { id: "Noto Serif Bengali", label: "Noto Serif Bengali (সংবাদপত্র সেরিফ)" },
  { id: "Noto Sans", label: "Noto Sans (English Clean)" }
] as const;

export interface SportsDesignMeta {
  id:
    | "sports-1"
    | "sports-2"
    | "sports-3"
    | "sports-4"
    | "sports-5"
    | "sports-6"
    | "sports-7"
    | "sports-8";
  nameBn: string;
  nameEn: string;
  primaryColor: string;
  accentColor: string;
  surfaceColor: string;
}

export const SPORTS_DESIGN_CATALOG: readonly SportsDesignMeta[] = [
  { id: "sports-1", nameBn: "স্পোর্টস ১ — স্টেডিয়াম নেভি", nameEn: "Stadium Navy", primaryColor: "#1d4ed8", accentColor: "#facc15", surfaceColor: "#0a1329" },
  { id: "sports-2", nameBn: "স্পোর্টস ২ — বাংলা টাইগার গ্রিন", nameEn: "Bengal Tiger Green", primaryColor: "#047857", accentColor: "#ef4444", surfaceColor: "#052019" },
  { id: "sports-3", nameBn: "স্পোর্টস ৩ — আইসিসি ব্লু-গোল্ড", nameEn: "World Cup Blue-Gold", primaryColor: "#0369a1", accentColor: "#f59e0b", surfaceColor: "#081a2c" },
  { id: "sports-4", nameBn: "স্পোর্টস ৪ — প্রিমিয়ার রেড-ব্ল্যাক", nameEn: "Premier Red-Black", primaryColor: "#dc2626", accentColor: "#f8fafc", surfaceColor: "#0f172a" },
  { id: "sports-5", nameBn: "স্পোর্টস ৫ — নিয়ন ইলেকট্রিক", nameEn: "Neon Electric", primaryColor: "#7c3aed", accentColor: "#22d3ee", surfaceColor: "#0c0a24" },
  { id: "sports-6", nameBn: "স্পোর্টস ৬ — ক্লিন হোয়াইট টিভি", nameEn: "Clean Broadcast White", primaryColor: "#0f172a", accentColor: "#e11d48", surfaceColor: "#f8fafc" },
  { id: "sports-7", nameBn: "স্পোর্টস ৭ — গোল্ড চ্যাম্পিয়ন", nameEn: "Gold Champion", primaryColor: "#b45309", accentColor: "#fde047", surfaceColor: "#171108" },
  { id: "sports-8", nameBn: "স্পোর্টস ৮ — আল্ট্রা স্লিম গ্লাস", nameEn: "Ultra Slim Glass", primaryColor: "#0284c7", accentColor: "#34d399", surfaceColor: "rgba(15, 23, 42, 0.84)" }
] as const;
