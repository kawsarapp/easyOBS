import { z } from "zod";
import { EASYOBS_META } from "../constants.js";
import { sanitizeText, sanitizeUrl } from "../security/sanitize.js";

const cleanText = (maxLen: number) =>
  z.string().transform((val) => sanitizeText(val, maxLen));
const cleanUrl = () => z.string().transform((val) => sanitizeUrl(val));

export const SocialPlatformSchema = z.enum(["facebook", "youtube", "manual"]);

export const SocialCommentSchema = z.object({
  id: cleanText(80),
  platform: SocialPlatformSchema.default("facebook"),
  authorName: cleanText(80),
  authorAvatar: cleanUrl().default(""),
  message: cleanText(300),
  createdAt: z.number().int()
});

export const PollOptionSchema = z.object({
  id: cleanText(32),
  label: cleanText(80),
  keyword: cleanText(30),
  votes: z.number().int().min(0).default(0)
});

export const SocialPollSchema = z.object({
  visible: z.boolean().default(false),
  active: z.boolean().default(false),
  question: cleanText(180).default("আজকের ম্যাচে কোন দল জিতবে?"),
  options: z.array(PollOptionSchema).min(2).max(4).default([
    { id: "opt_a", label: "ঢাকা টাইগার্স (#A)", keyword: "#A", votes: 0 },
    { id: "opt_b", label: "চট্টগ্রাম চ্যালেঞ্জার্স (#B)", keyword: "#B", votes: 0 }
  ]),
  votedAuthors: z.array(cleanText(100)).max(2000).default([])
});

export const SocialViewersSchema = z.object({
  showOnScreen: z.boolean().default(false),
  facebookViewers: z.number().int().min(0).default(0),
  youtubeViewers: z.number().int().min(0).default(0),
  updatedAt: z.number().int().default(0)
});

export const SocialConnectorsSchema = z.object({
  youtubeEnabled: z.boolean().default(false),
  youtubeApiKey: z.string().max(200).default(""),
  youtubeLiveChatId: cleanText(200).default(""),
  youtubeVideoId: cleanText(60).default(""),
  facebookEnabled: z.boolean().default(false),
  facebookAccessToken: z.string().max(400).default(""),
  facebookLiveVideoId: cleanText(100).default(""),
  lastPollError: cleanText(200).default("")
});

export const SocialStateSchema = z.object({
  schemaVersion: z.number().int().default(EASYOBS_META.schemaVersion),
  brandId: cleanText(64).default("kawsar_easyobs_default_brand"),
  pinnedComment: SocialCommentSchema.nullable().default(null),
  comments: z.array(SocialCommentSchema).max(120).default([]),
  poll: SocialPollSchema.default({}),
  viewers: SocialViewersSchema.default({}),
  connectors: SocialConnectorsSchema.default({}),
  revision: z.number().int().min(0).default(1)
});

export type SocialPlatform = z.infer<typeof SocialPlatformSchema>;
export type SocialComment = z.infer<typeof SocialCommentSchema>;
export type SocialPoll = z.infer<typeof SocialPollSchema>;
export type SocialState = z.infer<typeof SocialStateSchema>;

export function createDefaultSocialState(
  brandId = "kawsar_easyobs_default_brand"
): SocialState {
  return SocialStateSchema.parse({
    schemaVersion: EASYOBS_META.schemaVersion,
    brandId,
    pinnedComment: null,
    comments: [
      {
        id: "kawsar_easyobs_soc_1",
        platform: "facebook",
        authorName: "তানভীর হাসান",
        authorAvatar: "",
        message: "অসাধারণ ব্রডকাস্ট কোয়ালিটি! #A",
        createdAt: Date.now() - 60000
      },
      {
        id: "kawsar_easyobs_soc_2",
        platform: "youtube",
        authorName: "সুমাইয়া ইসলাম",
        authorAvatar: "",
        message: "ঢাকা থেকে সরাসরি দেখছি, স্কোরবোর্ড খুব সুন্দর হয়েছে! #B",
        createdAt: Date.now() - 30000
      }
    ],
    poll: {
      visible: false,
      active: true,
      question: "আজকের ম্যাচে কোন দল জিতবে?",
      options: [
        { id: "opt_a", label: "ঢাকা টাইগার্স (#A)", keyword: "#A", votes: 14 },
        { id: "opt_b", label: "চট্টগ্রাম চ্যালেঞ্জার্স (#B)", keyword: "#B", votes: 9 }
      ],
      votedAuthors: []
    },
    viewers: {
      showOnScreen: false,
      facebookViewers: 1240,
      youtubeViewers: 685,
      updatedAt: Date.now()
    },
    connectors: {},
    revision: 1
  });
}
