import { z } from "zod";
import { EASYOBS_META } from "../constants.js";
import { sanitizeHexColor, sanitizeText, sanitizeUrl } from "../security/sanitize.js";

const cleanText = (maxLen: number) =>
  z.string().transform((val) => sanitizeText(val, maxLen));
const cleanUrl = () => z.string().transform((val) => sanitizeUrl(val));

export const SportTypeSchema = z.enum([
  "cricket",
  "football",
  "badminton",
  "volleyball",
  "kabaddi",
  "basketball"
]);

export const SportsDesignIdSchema = z.enum([
  "sports-1",
  "sports-2",
  "sports-3",
  "sports-4",
  "sports-5",
  "sports-6",
  "sports-7",
  "sports-8"
]);

export const SportsCardModeSchema = z.enum([
  "none",
  "batting_card",
  "bowling_card",
  "playing_xi",
  "match_summary",
  "points_table",
  "fixtures",
  "man_of_the_match"
]);

export const SportsStingerTypeSchema = z.enum([
  "none",
  "four",
  "six",
  "wicket",
  "goal",
  "super_raid",
  "three_pointer",
  "replay"
]);

export const TeamInfoSchema = z.object({
  name: cleanText(60),
  shortName: cleanText(12),
  logoUrl: cleanUrl().default(""),
  color: z
    .string()
    .transform((v) => sanitizeHexColor(v, "#1d4ed8"))
    .default("#1d4ed8"),
  players: z.array(cleanText(60)).max(15).default([])
});

export const BatterStatSchema = z.object({
  name: cleanText(60),
  runs: z.number().int().min(0).default(0),
  balls: z.number().int().min(0).default(0),
  fours: z.number().int().min(0).default(0),
  sixes: z.number().int().min(0).default(0),
  out: z.boolean().default(false),
  dismissal: cleanText(60).default("not out")
});

export const BowlerStatSchema = z.object({
  name: cleanText(60),
  balls: z.number().int().min(0).default(0),
  runsConceded: z.number().int().min(0).default(0),
  wickets: z.number().int().min(0).default(0)
});

export const CricketStateSchema = z.object({
  battingTeam: z.enum(["home", "away"]).default("home"),
  innings: z.union([z.literal(1), z.literal(2)]).default(1),
  runs: z.number().int().min(0).default(0),
  wickets: z.number().int().min(0).max(10).default(0),
  balls: z.number().int().min(0).default(0),
  maxOvers: z.number().int().min(1).max(90).default(20),
  target: z.number().int().min(0).default(0),
  strikerName: cleanText(60).default("লিটন দাস"),
  strikerRuns: z.number().int().min(0).default(0),
  strikerBalls: z.number().int().min(0).default(0),
  nonStrikerName: cleanText(60).default("নাজমুল শান্ত"),
  nonStrikerRuns: z.number().int().min(0).default(0),
  nonStrikerBalls: z.number().int().min(0).default(0),
  bowlerName: cleanText(60).default("তাসকিন আহমেদ"),
  bowlerBalls: z.number().int().min(0).default(0),
  bowlerRuns: z.number().int().min(0).default(0),
  bowlerWickets: z.number().int().min(0).default(0),
  partnershipRuns: z.number().int().min(0).default(0),
  partnershipBalls: z.number().int().min(0).default(0),
  thisOver: z.array(cleanText(10)).max(16).default([]),
  battingCard: z.array(BatterStatSchema).max(11).default([]),
  bowlingCard: z.array(BowlerStatSchema).max(11).default([])
});

export const GenericScoreStateSchema = z.object({
  homeScore: z.number().int().min(0).default(0),
  awayScore: z.number().int().min(0).default(0),
  homeSets: z.number().int().min(0).default(0),
  awaySets: z.number().int().min(0).default(0),
  periodLabel: cleanText(30).default("১ম অর্ধ"),
  homeYellowCards: z.number().int().min(0).default(0),
  awayYellowCards: z.number().int().min(0).default(0),
  homeRedCards: z.number().int().min(0).default(0),
  awayRedCards: z.number().int().min(0).default(0),
  clockSeconds: z.number().int().min(0).default(0),
  clockRunning: z.boolean().default(false),
  clockStartedAt: z.number().int().min(0).default(0),
  lastEventNote: cleanText(120).default("")
});

export const PointsRowSchema = z.object({
  teamName: cleanText(60),
  played: z.number().int().min(0).default(0),
  won: z.number().int().min(0).default(0),
  lost: z.number().int().min(0).default(0),
  draw: z.number().int().min(0).default(0),
  points: z.number().int().min(0).default(0),
  nrrOrGd: z.number().default(0)
});

export const FixtureSchema = z.object({
  id: cleanText(64),
  homeTeam: cleanText(60),
  awayTeam: cleanText(60),
  timeLabel: cleanText(60),
  venue: cleanText(80).default(""),
  result: cleanText(80).default("")
});

export const TournamentStateSchema = z.object({
  name: cleanText(100).default("বিজয় দিবস প্রিমিয়ার কাপ ২০২৬"),
  venue: cleanText(80).default("মিরপুর শেরে বাংলা স্টেডিয়াম"),
  manOfTheMatchName: cleanText(80).default("কাওসার আহমেদ"),
  manOfTheMatchStats: cleanText(140).default("৬৮* (৪২ বল) ও ২ উইকেট"),
  manOfTheMatchPhoto: cleanUrl().default(""),
  pointsTable: z.array(PointsRowSchema).max(20).default([]),
  fixtures: z.array(FixtureSchema).max(20).default([])
});

export const SportsStateSchema = z.object({
  schemaVersion: z.number().int().default(EASYOBS_META.schemaVersion),
  brandId: cleanText(64).default("kawsar_easyobs_default_brand"),
  enabled: z.boolean().default(true),
  sport: SportTypeSchema.default("cricket"),
  designId: SportsDesignIdSchema.default("sports-1"),
  language: z.enum(["bn", "en"]).default("bn"),
  homeTeam: TeamInfoSchema,
  awayTeam: TeamInfoSchema,
  cricket: CricketStateSchema.default({}),
  generic: GenericScoreStateSchema.default({}),
  tournament: TournamentStateSchema.default({}),
  activeCard: SportsCardModeSchema.default("none"),
  stinger: z
    .object({
      type: SportsStingerTypeSchema.default("none"),
      title: cleanText(80).default(""),
      subtitle: cleanText(140).default(""),
      triggeredAt: z.number().int().min(0).default(0),
      durationMs: z.number().int().min(1000).max(15000).default(4000)
    })
    .default({}),
  replayBadgeActive: z.boolean().default(false),
  replaySpeedLabel: cleanText(20).default("0.5x"),
  revision: z.number().int().min(0).default(1),
  undoDepth: z.number().int().min(0).default(0)
});

export type SportType = z.infer<typeof SportTypeSchema>;
export type SportsDesignId = z.infer<typeof SportsDesignIdSchema>;
export type SportsCardMode = z.infer<typeof SportsCardModeSchema>;
export type SportsStingerType = z.infer<typeof SportsStingerTypeSchema>;
export type SportsState = z.infer<typeof SportsStateSchema>;

export function createDefaultSportsState(
  brandId = "kawsar_easyobs_default_brand"
): SportsState {
  return SportsStateSchema.parse({
    schemaVersion: EASYOBS_META.schemaVersion,
    brandId,
    enabled: true,
    sport: "cricket",
    designId: "sports-2",
    language: "bn",
    homeTeam: {
      name: "ঢাকা টাইগার্স",
      shortName: "DHK",
      logoUrl: "",
      color: "#047857",
      players: [
        "লিটন দাস",
        "নাজমুল শান্ত",
        "তাওহিদ হৃদয়",
        "সাকিব আল হাসান",
        "মুশফিকুর রহিম",
        "মাহমুদউল্লাহ",
        "মেহেদী মিরাজ",
        "রিশাদ হোসেন",
        "তাসকিন আহমেদ",
        "শরিফুল ইসলাম",
        "মুস্তাফিজুর রহমান"
      ]
    },
    awayTeam: {
      name: "চট্টগ্রাম চ্যালেঞ্জার্স",
      shortName: "CTG",
      logoUrl: "",
      color: "#1d4ed8",
      players: [
        "তানজিদ তামিম",
        "সৌম্য সরকার",
        "আফিফ হোসেন",
        "নুরুল হাসান",
        "শামীম পাটোয়ারী",
        "সাইফউদ্দিন",
        "নাসুম আহমেদ",
        "তানজিম সাকিব",
        "হাসান মাহমুদ",
        "এবাদত হোসেন",
        "খালেদ আহমেদ"
      ]
    },
    cricket: {
      battingTeam: "home",
      innings: 1,
      runs: 84,
      wickets: 2,
      balls: 57,
      maxOvers: 20,
      target: 0,
      strikerName: "লিটন দাস",
      strikerRuns: 42,
      strikerBalls: 29,
      nonStrikerName: "তাওহিদ হৃদয়",
      nonStrikerRuns: 19,
      nonStrikerBalls: 14,
      bowlerName: "তানজিম সাকিব",
      bowlerBalls: 15,
      bowlerRuns: 21,
      bowlerWickets: 1,
      partnershipRuns: 38,
      partnershipBalls: 25,
      thisOver: ["1", "4", "0"],
      battingCard: [
        { name: "নাজমুল শান্ত", runs: 14, balls: 10, fours: 2, sixes: 0, out: true, dismissal: "b তানজিম" },
        { name: "লিটন দাস", runs: 42, balls: 29, fours: 5, sixes: 1, out: false, dismissal: "not out" },
        { name: "তাওহিদ হৃদয়", runs: 19, balls: 14, fours: 1, sixes: 1, out: false, dismissal: "not out" }
      ],
      bowlingCard: [
        { name: "তানজিম সাকিব", balls: 15, runsConceded: 21, wickets: 1 },
        { name: "নাসুম আহমেদ", balls: 24, runsConceded: 29, wickets: 1 }
      ]
    },
    generic: {
      homeScore: 2,
      awayScore: 1,
      homeSets: 1,
      awaySets: 0,
      periodLabel: "২য় অর্ধ",
      homeYellowCards: 1,
      awayYellowCards: 2,
      homeRedCards: 0,
      awayRedCards: 0,
      clockSeconds: 3720,
      clockRunning: false,
      clockStartedAt: 0,
      lastEventNote: "৬২ মিনিটে দুর্দান্ত গোল!"
    },
    tournament: {
      name: "কাওসার প্রিমিয়ার কাপ ২০২৬",
      venue: "মিরপুর স্টেডিয়াম, ঢাকা",
      manOfTheMatchName: "লিটন দাস",
      manOfTheMatchStats: "৪২* (২৯ বল, ৫ চার, ১ ছক্কা)",
      manOfTheMatchPhoto: "",
      pointsTable: [
        { teamName: "ঢাকা টাইগার্স", played: 4, won: 3, lost: 1, draw: 0, points: 6, nrrOrGd: 1.24 },
        { teamName: "চট্টগ্রাম চ্যালেঞ্জার্স", played: 4, won: 3, lost: 1, draw: 0, points: 6, nrrOrGd: 0.72 },
        { teamName: "সিলেট স্ট্রাইকার্স", played: 4, won: 2, lost: 2, draw: 0, points: 4, nrrOrGd: -0.15 },
        { teamName: "রাজশাহী রয়্যালস", played: 4, won: 0, lost: 4, draw: 0, points: 0, nrrOrGd: -1.81 }
      ],
      fixtures: [
        {
          id: "kawsar_easyobs_fix_1",
          homeTeam: "ঢাকা টাইগার্স",
          awayTeam: "চট্টগ্রাম চ্যালেঞ্জার্স",
          timeLabel: "আজ সন্ধ্যা ৭:০০",
          venue: "মিরপুর, ঢাকা",
          result: "চলমান"
        },
        {
          id: "kawsar_easyobs_fix_2",
          homeTeam: "সিলেট স্ট্রাইকার্স",
          awayTeam: "রাজশাহী রয়্যালস",
          timeLabel: "আগামীকাল বিকাল ৩:০০",
          venue: "সিলেট স্টেডিয়াম",
          result: ""
        }
      ]
    },
    activeCard: "none",
    stinger: { type: "none", title: "", subtitle: "", triggeredAt: 0, durationMs: 4000 },
    replayBadgeActive: false,
    replaySpeedLabel: "0.5x",
    revision: 1,
    undoDepth: 0
  });
}
