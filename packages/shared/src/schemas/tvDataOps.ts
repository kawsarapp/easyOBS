import { z } from "zod";
import { EASYOBS_META } from "../constants.js";
import { sanitizeHexColor, sanitizeText, sanitizeUrl } from "../security/sanitize.js";

export interface BangladeshDistrict {
  id: string;
  nameBn: string;
  nameEn: string;
  lat: number;
  lon: number;
}

/**
 * Complete 64 Districts of Bangladesh with coordinates for zero-API-key
 * Open-Meteo live weather & offline astronomical Prayer/Sahri/Iftar calculation.
 */
export const BANGLADESH_64_DISTRICTS: readonly BangladeshDistrict[] = [
  { id: "dhaka", nameBn: "ঢাকা", nameEn: "Dhaka", lat: 23.8103, lon: 90.4125 },
  { id: "chattogram", nameBn: "চট্টগ্রাম", nameEn: "Chattogram", lat: 22.3569, lon: 91.7832 },
  { id: "sylhet", nameBn: "সিলেট", nameEn: "Sylhet", lat: 24.8949, lon: 91.8687 },
  { id: "rajshahi", nameBn: "রাজশাহী", nameEn: "Rajshahi", lat: 24.3745, lon: 88.6042 },
  { id: "khulna", nameBn: "খুলনা", nameEn: "Khulna", lat: 22.8456, lon: 89.5403 },
  { id: "barishal", nameBn: "বরিশাল", nameEn: "Barishal", lat: 22.701, lon: 90.3535 },
  { id: "rangpur", nameBn: "রংপুর", nameEn: "Rangpur", lat: 25.7439, lon: 89.2752 },
  { id: "mymensingh", nameBn: "ময়মনসিংহ", nameEn: "Mymensingh", lat: 24.7471, lon: 90.4203 },
  { id: "gazipur", nameBn: "গাজীপুর", nameEn: "Gazipur", lat: 24.0023, lon: 90.4264 },
  { id: "narayanganj", nameBn: "নারায়ণগঞ্জ", nameEn: "Narayanganj", lat: 23.6238, lon: 90.5 },
  { id: "narsingdi", nameBn: "নরসিংদী", nameEn: "Narsingdi", lat: 23.9229, lon: 90.7177 },
  { id: "tangail", nameBn: "টাঙ্গাইল", nameEn: "Tangail", lat: 24.2513, lon: 89.9167 },
  { id: "kishoreganj", nameBn: "কিশোরগঞ্জ", nameEn: "Kishoreganj", lat: 24.4449, lon: 90.7766 },
  { id: "manikganj", nameBn: "মানিকগঞ্জ", nameEn: "Manikganj", lat: 23.8644, lon: 90.0047 },
  { id: "munshiganj", nameBn: "মুন্সীগঞ্জ", nameEn: "Munshiganj", lat: 23.5422, lon: 90.5305 },
  { id: "faridpur", nameBn: "ফরিদপুর", nameEn: "Faridpur", lat: 23.607, lon: 89.8429 },
  { id: "gopalganj", nameBn: "গোপালগঞ্জ", nameEn: "Gopalganj", lat: 23.005, lon: 89.8266 },
  { id: "madaripur", nameBn: "মাদারীপুর", nameEn: "Madaripur", lat: 23.1641, lon: 90.1897 },
  { id: "rajbari", nameBn: "রাজবাড়ী", nameEn: "Rajbari", lat: 23.7574, lon: 89.6445 },
  { id: "shariatpur", nameBn: "শরীয়তপুর", nameEn: "Shariatpur", lat: 23.2423, lon: 90.4348 },
  { id: "coxsbazar", nameBn: "কক্সবাজার", nameEn: "Cox's Bazar", lat: 21.4272, lon: 92.0058 },
  { id: "cumilla", nameBn: "কুমিল্লা", nameEn: "Cumilla", lat: 23.4607, lon: 91.1809 },
  { id: "feni", nameBn: "ফেনী", nameEn: "Feni", lat: 23.0159, lon: 91.3976 },
  { id: "noakhali", nameBn: "নোয়াখালী", nameEn: "Noakhali", lat: 22.8696, lon: 91.0994 },
  { id: "lakshmipur", nameBn: "লক্ষ্মীপুর", nameEn: "Lakshmipur", lat: 22.9425, lon: 90.8412 },
  { id: "chandpur", nameBn: "চাঁদপুর", nameEn: "Chandpur", lat: 23.2333, lon: 90.6713 },
  { id: "brahmanbaria", nameBn: "ব্রাহ্মণবাড়িয়া", nameEn: "Brahmanbaria", lat: 23.9571, lon: 91.1119 },
  { id: "rangamati", nameBn: "রাঙ্গামাটি", nameEn: "Rangamati", lat: 22.6533, lon: 92.1753 },
  { id: "bandarban", nameBn: "বান্দরবান", nameEn: "Bandarban", lat: 22.1953, lon: 92.2184 },
  { id: "khagrachari", nameBn: "খাগড়াছড়ি", nameEn: "Khagrachari", lat: 23.1193, lon: 91.9847 },
  { id: "moulvibazar", nameBn: "মৌলভীবাজার", nameEn: "Moulvibazar", lat: 24.4829, lon: 91.7774 },
  { id: "habiganj", nameBn: "হবিগঞ্জ", nameEn: "Habiganj", lat: 24.3749, lon: 91.4155 },
  { id: "sunamganj", nameBn: "সুনামগঞ্জ", nameEn: "Sunamganj", lat: 25.0658, lon: 91.395 },
  { id: "bogura", nameBn: "বগুড়া", nameEn: "Bogura", lat: 24.8465, lon: 89.3773 },
  { id: "pabna", nameBn: "পাবনা", nameEn: "Pabna", lat: 24.0064, lon: 89.2372 },
  { id: "sirajganj", nameBn: "সিরাজগঞ্জ", nameEn: "Sirajganj", lat: 24.4534, lon: 89.7007 },
  { id: "natore", nameBn: "নাটোর", nameEn: "Natore", lat: 24.4206, lon: 89.0003 },
  { id: "naogaon", nameBn: "নওগাঁ", nameEn: "Naogaon", lat: 24.7936, lon: 88.9318 },
  { id: "chapainawabganj", nameBn: "চাঁপাইনবাবগঞ্জ", nameEn: "Chapainawabganj", lat: 24.5965, lon: 88.2775 },
  { id: "joypurhat", nameBn: "জয়পুরহাট", nameEn: "Joypurhat", lat: 25.0968, lon: 89.0227 },
  { id: "jashore", nameBn: "যশোর", nameEn: "Jashore", lat: 23.1634, lon: 89.2182 },
  { id: "satkhira", nameBn: "সাতক্ষীরা", nameEn: "Satkhira", lat: 22.7185, lon: 89.0705 },
  { id: "bagerhat", nameBn: "বাগেরহাট", nameEn: "Bagerhat", lat: 22.6516, lon: 89.7859 },
  { id: "kushtia", nameBn: "কুষ্টিয়া", nameEn: "Kushtia", lat: 23.9013, lon: 89.1205 },
  { id: "jhenaidah", nameBn: "ঝিনাইদহ", nameEn: "Jhenaidah", lat: 23.5448, lon: 89.1539 },
  { id: "magura", nameBn: "মাগুরা", nameEn: "Magura", lat: 23.4873, lon: 89.4199 },
  { id: "narail", nameBn: "নড়াইল", nameEn: "Narail", lat: 23.1725, lon: 89.5127 },
  { id: "chuadanga", nameBn: "চুয়াডাঙ্গা", nameEn: "Chuadanga", lat: 23.6402, lon: 88.8418 },
  { id: "meherpur", nameBn: "মেহেরপুর", nameEn: "Meherpur", lat: 23.7622, lon: 88.6318 },
  { id: "bhola", nameBn: "ভোলা", nameEn: "Bhola", lat: 22.6859, lon: 90.6482 },
  { id: "patuakhali", nameBn: "পটুয়াখালী", nameEn: "Patuakhali", lat: 22.3596, lon: 90.3299 },
  { id: "pirojpur", nameBn: "পিরোজপুর", nameEn: "Pirojpur", lat: 22.5841, lon: 89.972 },
  { id: "barguna", nameBn: "বরগুনা", nameEn: "Barguna", lat: 22.1592, lon: 90.1256 },
  { id: "jhalokati", nameBn: "ঝালকাঠি", nameEn: "Jhalokati", lat: 22.6406, lon: 90.1987 },
  { id: "dinajpur", nameBn: "দিনাজপুর", nameEn: "Dinajpur", lat: 25.6279, lon: 88.6332 },
  { id: "kurigram", nameBn: "কুড়িগ্রাম", nameEn: "Kurigram", lat: 25.8054, lon: 89.6362 },
  { id: "gaibandha", nameBn: "গাইবান্ধা", nameEn: "Gaibandha", lat: 25.3288, lon: 89.5281 },
  { id: "nilphamari", nameBn: "নীলফামারী", nameEn: "Nilphamari", lat: 25.9318, lon: 88.856 },
  { id: "lalmonirhat", nameBn: "লালমনিরহাট", nameEn: "Lalmonirhat", lat: 25.9923, lon: 89.2847 },
  { id: "thakurgaon", nameBn: "ঠাকুরগাঁও", nameEn: "Thakurgaon", lat: 26.0337, lon: 88.4617 },
  { id: "panchagarh", nameBn: "পঞ্চগড়", nameEn: "Panchagarh", lat: 26.3411, lon: 88.5542 },
  { id: "jamalpur", nameBn: "জামালপুর", nameEn: "Jamalpur", lat: 24.9375, lon: 89.9378 },
  { id: "netrokona", nameBn: "নেত্রকোণা", nameEn: "Netrokona", lat: 24.8709, lon: 90.7279 },
  { id: "sherpur", nameBn: "শেরপুর", nameEn: "Sherpur", lat: 25.0205, lon: 90.0153 }
] as const;

export const ElectionPartyRowSchema = z.object({
  id: z.string(),
  name: z.string().transform((v) => sanitizeText(v, 60)),
  shortName: z.string().transform((v) => sanitizeText(v, 20)),
  color: z.string().transform((v) => sanitizeHexColor(v, "#2563eb")),
  seats: z.number().int().min(0).default(0),
  leadingSeats: z.number().int().min(0).default(0),
  voteSharePercent: z.number().min(0).max(100).default(0)
});

export const MarketTickerItemSchema = z.object({
  id: z.string(),
  label: z.string().transform((v) => sanitizeText(v, 60)),
  value: z.string().transform((v) => sanitizeText(v, 40)),
  change: z.string().transform((v) => sanitizeText(v, 30)).default(""),
  direction: z.enum(["up", "down", "flat"]).default("flat")
});

export const DataOverlayStateSchema = z.object({
  enabled: z.boolean().default(false),
  mode: z.enum(["election_tally", "bar_chart", "market_board"]).default("election_tally"),
  title: z
    .string()
    .transform((v) => sanitizeText(v, 100))
    .default("জাতীয় নির্বাচন ২০২৬ — সরাসরি ফলাফল"),
  subtitle: z
    .string()
    .transform((v) => sanitizeText(v, 120))
    .default("বেসরকারি ফলাফল ও আসনভিত্তিক লাইভ আপডেট"),
  totalSeats: z.number().int().min(1).max(1000).default(300),
  parties: z.array(ElectionPartyRowSchema).default([]),
  marketItems: z.array(MarketTickerItemSchema).default([])
});

export const PrayerTimesSnapshotSchema = z.object({
  fajr: z.string().default("০৫:১৪"),
  sunrise: z.string().default("০৬:৩৮"),
  dhuhr: z.string().default("১২:০২"),
  asr: z.string().default("০৩:৪৫"),
  maghrib: z.string().default("০৫:২১"),
  isha: z.string().default("০৬:৪৩"),
  sahriEnd: z.string().default("০৫:০৮"),
  iftarTime: z.string().default("০৫:২১"),
  nextPrayerNameBn: z.string().default("মাগরিব / ইফতার"),
  nextPrayerTime: z.string().default("০৫:২১"),
  calculatedDate: z.string().default("")
});

export const WeatherPrayerStateSchema = z.object({
  districtId: z.string().default("dhaka"),
  districtNameBn: z.string().default("ঢাকা"),
  showPrayerBadgeOnAir: z.boolean().default(false),
  showMarketStripOnAir: z.boolean().default(false),
  temperatureC: z.number().nullable().default(24),
  weatherConditionBn: z.string().default("পরিষ্কার আকাশ"),
  humidityPercent: z.number().int().min(0).max(100).default(62),
  lastWeatherSyncAt: z.number().int().default(0),
  prayer: PrayerTimesSnapshotSchema.default({})
});

export const SheetSyncStateSchema = z.object({
  csvUrl: z.string().transform((v) => sanitizeUrl(v)).default(""),
  target: z.enum(["election", "market", "ticker"]).default("election"),
  lastSyncAt: z.number().int().default(0),
  lastRowCount: z.number().int().min(0).default(0),
  lastError: z.string().default("")
});

export const GeneratedStingerSchema = z.object({
  id: z.string(),
  label: z.string().transform((v) => sanitizeText(v, 80)),
  primaryColor: z.string(),
  accentColor: z.string(),
  filename: z.string(),
  url: z.string(),
  sizeBytes: z.number().int().min(0).default(0),
  createdAt: z.number().int()
});

export const PlayoutItemSchema = z.object({
  id: z.string(),
  title: z.string().transform((v) => sanitizeText(v, 100)),
  mediaPath: z.string().transform((v) => sanitizeText(v, 300)),
  durationSec: z.number().int().min(5).max(14400).default(300),
  kind: z.enum(["bulletin", "program", "ad", "bumper"]).default("bulletin")
});

export const Playout247StateSchema = z.object({
  running: z.boolean().default(false),
  loop: z.boolean().default(true),
  currentIndex: z.number().int().min(0).default(0),
  obsMediaSourceName: z
    .string()
    .transform((v) => sanitizeText(v, 100))
    .default("kawsar_easyobs_playout_247"),
  items: z.array(PlayoutItemSchema).default([]),
  startedAt: z.number().int().default(0)
});

export const HardwareActionIdSchema = z.enum([
  "push_live",
  "undo",
  "panic_hide",
  "toggle_breaking",
  "toggle_lband",
  "cam_1",
  "cam_2",
  "cam_3",
  "cam_4",
  "sfx_breaking"
]);

export const MidiMappingSchema = z.object({
  note: z.number().int().min(0).max(127),
  label: z.string().transform((v) => sanitizeText(v, 60)),
  action: HardwareActionIdSchema
});

export const BackupOpsStateSchema = z.object({
  lastBackupAt: z.number().int().default(0),
  lastBackupFilename: z.string().default(""),
  lastBackupSizeBytes: z.number().int().min(0).default(0),
  cloudSyncFolderPath: z
    .string()
    .transform((v) => sanitizeText(v, 300))
    .default(""),
  lastCloudSyncNote: z.string().default("")
});

export const TvDataOpsStateSchema = z.object({
  schemaVersion: z.number().int().default(EASYOBS_META.schemaVersion),
  brandId: z.string().default("kawsar_easyobs_default_brand"),
  dataOverlay: DataOverlayStateSchema.default({}),
  weatherPrayer: WeatherPrayerStateSchema.default({}),
  sheetSync: SheetSyncStateSchema.default({}),
  stingers: z.array(GeneratedStingerSchema).default([]),
  playout: Playout247StateSchema.default({}),
  midiMappings: z.array(MidiMappingSchema).default([
    { note: 36, label: "Pad 1 / Foot Pedal A", action: "push_live" },
    { note: 37, label: "Pad 2 / Foot Pedal B", action: "toggle_breaking" },
    { note: 38, label: "Pad 3", action: "toggle_lband" },
    { note: 39, label: "Pad 4", action: "undo" },
    { note: 40, label: "Pad 5 (Cam 1)", action: "cam_1" },
    { note: 41, label: "Pad 6 (Cam 2)", action: "cam_2" },
    { note: 42, label: "Pad 7 (Panic)", action: "panic_hide" },
    { note: 43, label: "Pad 8 (SFX)", action: "sfx_breaking" }
  ]),
  backup: BackupOpsStateSchema.default({}),
  revision: z.number().int().min(0).default(1)
});

export type ElectionPartyRow = z.infer<typeof ElectionPartyRowSchema>;
export type MarketTickerItem = z.infer<typeof MarketTickerItemSchema>;
export type DataOverlayState = z.infer<typeof DataOverlayStateSchema>;
export type PrayerTimesSnapshot = z.infer<typeof PrayerTimesSnapshotSchema>;
export type WeatherPrayerState = z.infer<typeof WeatherPrayerStateSchema>;
export type GeneratedStinger = z.infer<typeof GeneratedStingerSchema>;
export type PlayoutItem = z.infer<typeof PlayoutItemSchema>;
export type HardwareActionId = z.infer<typeof HardwareActionIdSchema>;
export type MidiMapping = z.infer<typeof MidiMappingSchema>;
export type TvDataOpsState = z.infer<typeof TvDataOpsStateSchema>;

export function createDefaultTvDataOpsState(
  brandId = "kawsar_easyobs_default_brand"
): TvDataOpsState {
  return TvDataOpsStateSchema.parse({
    brandId,
    dataOverlay: {
      enabled: false,
      mode: "election_tally",
      title: "জাতীয় নির্বাচন ২০২৬ — সরাসরি ফলাফল",
      subtitle: "বেসরকারি ফলাফল ও আসনভিত্তিক লাইভ আপডেট",
      totalSeats: 300,
      parties: [
        { id: "p_1", name: "সবুজ জোট", shortName: "সবুজ", color: "#16a34a", seats: 142, leadingSeats: 18, voteSharePercent: 46.5 },
        { id: "p_2", name: "নীল গণতান্ত্রিক দল", shortName: "নীল", color: "#2563eb", seats: 96, leadingSeats: 14, voteSharePercent: 34.2 },
        { id: "p_3", name: "সোনালী ঐক্য ফ্রন্ট", shortName: "সোনালী", color: "#d97706", seats: 31, leadingSeats: 6, voteSharePercent: 12.8 },
        { id: "p_4", name: "স্বতন্ত্র ও অন্যান্য", shortName: "স্বতন্ত্র", color: "#7c3aed", seats: 14, leadingSeats: 3, voteSharePercent: 6.5 }
      ],
      marketItems: [
        { id: "m_usd", label: "USD / BDT", value: "৳১২০.৫০", change: "+০.৪০", direction: "up" },
        { id: "m_gold", label: "স্বর্ণ (২২ ক্যারেট/ভরি)", value: "৳১,৪২,৮০০", change: "+১,২০০", direction: "up" },
        { id: "m_dsex", label: "DSEX সূচক", value: "৫,৩৮৪.২০", change: "-১২.৫০", direction: "down" },
        { id: "m_oil", label: "Brent ক্রুড অয়েল", value: "$৭৪.৮০", change: "+০.৬%", direction: "up" }
      ]
    },
    playout: {
      running: false,
      loop: true,
      currentIndex: 0,
      obsMediaSourceName: "kawsar_easyobs_playout_247",
      items: [
        { id: "pl_1", title: "সকালের প্রধান বুলেটিন (রেকর্ডেড)", mediaPath: "uploads/bulletins/morning_news.mp4", durationSec: 900, kind: "bulletin" },
        { id: "pl_2", title: "স্পন্সর বিজ্ঞাপন ব্রেক", mediaPath: "uploads/ads/sponsor_reel.mp4", durationSec: 60, kind: "ad" },
        { id: "pl_3", title: "বিশেষ টক-শো পুনঃপ্রচার", mediaPath: "uploads/shows/night_talkshow.mp4", durationSec: 1800, kind: "program" }
      ]
    }
  });
}
