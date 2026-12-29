import { z } from "zod";
import { EASYOBS_META } from "../constants.js";
import { sanitizeText, sanitizeUrl } from "../security/sanitize.js";

const cleanText = (maxLen: number) =>
  z.string().transform((val) => sanitizeText(val, maxLen));
const cleanUrl = () => z.string().transform((val) => sanitizeUrl(val));

export const StudioRoomModeSchema = z.enum(["podcast", "guest_live", "multicam"]);

export const GuestLayoutSchema = z.enum([
  "side_by_side",
  "main_plus_side",
  "pip",
  "grid",
  "solo",
  "screen_focus"
]);

export const ParticipantKindSchema = z.enum(["host", "guest", "camera"]);
export const StageStatusSchema = z.enum(["green_room", "on_stage"]);

export const StudioParticipantSchema = z.object({
  peerId: cleanText(64),
  name: cleanText(80),
  roleTitle: cleanText(80).default(""),
  location: cleanText(60).default(""),
  kind: ParticipantKindSchema.default("guest"),
  cameraSlot: z.number().int().min(1).max(8).nullable().default(null),
  stageStatus: StageStatusSchema.default("green_room"),
  audioMuted: z.boolean().default(false),
  videoMuted: z.boolean().default(false),
  screenSharing: z.boolean().default(false),
  speaking: z.boolean().default(false),
  syncDelayMs: z.number().int().min(0).max(2000).default(0),
  isoRecording: z.boolean().default(false),
  joinedAt: z.number().int()
});

export const BackstageMessageSchema = z.object({
  id: cleanText(64),
  sender: cleanText(60),
  senderRole: cleanText(30).default("producer"),
  targetPeerId: cleanText(64).default("all"),
  text: cleanText(300),
  createdAt: z.number().int()
});

export const IceServerConfigSchema = z.object({
  urls: cleanText(200),
  username: cleanText(100).default(""),
  credential: z.string().max(200).default("")
});

export const WebRtcConfigSchema = z.object({
  iceServers: z.array(IceServerConfigSchema).max(6).default([
    { urls: "stun:stun.l.google.com:19302", username: "", credential: "" }
  ]),
  mixMinusEnabled: z.boolean().default(true),
  echoCancellation: z.boolean().default(true),
  activeSpeakerAutoFocus: z.boolean().default(true),
  livekitUrl: cleanUrl().default("")
});

export const IsoRecordingEntrySchema = z.object({
  id: cleanText(64),
  peerName: cleanText(80),
  filename: cleanText(160),
  url: cleanUrl(),
  sizeBytes: z.number().int().min(0),
  createdAt: z.number().int()
});

export const StudioRoomStateSchema = z.object({
  schemaVersion: z.number().int().default(EASYOBS_META.schemaVersion),
  brandId: cleanText(64).default("kawsar_easyobs_default_brand"),
  roomId: cleanText(64).default(`${EASYOBS_META.obsIdPrefix}room_main`),
  roomMode: StudioRoomModeSchema.default("guest_live"),
  title: cleanText(120).default("টক-শো ও পডকাস্ট স্টুডিও"),
  layout: GuestLayoutSchema.default("side_by_side"),
  spotlightPeerId: cleanText(64).nullable().default(null),
  activeProgramCameraSlot: z.number().int().min(1).max(8).default(1),
  participants: z.array(StudioParticipantSchema).max(16).default([]),
  backstageChat: z.array(BackstageMessageSchema).max(100).default([]),
  webrtcConfig: WebRtcConfigSchema.default({}),
  isoRecordings: z.array(IsoRecordingEntrySchema).max(50).default([]),
  revision: z.number().int().min(0).default(1)
});

export type StudioRoomMode = z.infer<typeof StudioRoomModeSchema>;
export type GuestLayout = z.infer<typeof GuestLayoutSchema>;
export type ParticipantKind = z.infer<typeof ParticipantKindSchema>;
export type StageStatus = z.infer<typeof StageStatusSchema>;
export type StudioParticipant = z.infer<typeof StudioParticipantSchema>;
export type BackstageMessage = z.infer<typeof BackstageMessageSchema>;
export type IceServerConfig = z.infer<typeof IceServerConfigSchema>;
export type WebRtcConfig = z.infer<typeof WebRtcConfigSchema>;
export type IsoRecordingEntry = z.infer<typeof IsoRecordingEntrySchema>;
export type StudioRoomState = z.infer<typeof StudioRoomStateSchema>;

export function createDefaultStudioRoomState(
  brandId = "kawsar_easyobs_default_brand"
): StudioRoomState {
  const now = Date.now();
  return StudioRoomStateSchema.parse({
    schemaVersion: EASYOBS_META.schemaVersion,
    brandId,
    roomId: `${EASYOBS_META.obsIdPrefix}room_main`,
    roomMode: "guest_live",
    title: "বিশেষ টক-শো ও পডকাস্ট লাইভ",
    layout: "side_by_side",
    spotlightPeerId: "kawsar_easyobs_peer_host",
    activeProgramCameraSlot: 1,
    participants: [
      {
        peerId: "kawsar_easyobs_peer_host",
        name: "কাওসার আহমেদ",
        roleTitle: "সঞ্চালক · ঢাকা স্টুডিও",
        location: "ঢাকা",
        kind: "host",
        cameraSlot: null,
        stageStatus: "on_stage",
        audioMuted: false,
        videoMuted: false,
        screenSharing: false,
        speaking: true,
        syncDelayMs: 0,
        isoRecording: false,
        joinedAt: now
      },
      {
        peerId: "kawsar_easyobs_peer_guest1",
        name: "ড. তানভীর রহমান",
        roleTitle: "প্রযুক্তি বিশ্লেষক",
        location: "চট্টগ্রাম",
        kind: "guest",
        cameraSlot: null,
        stageStatus: "on_stage",
        audioMuted: false,
        videoMuted: false,
        screenSharing: false,
        speaking: false,
        syncDelayMs: 0,
        isoRecording: false,
        joinedAt: now
      }
    ],
    backstageChat: [
      {
        id: "kawsar_easyobs_chat_welcome",
        sender: "প্রডিউসার ডেস্ক",
        senderRole: "producer",
        targetPeerId: "all",
        text: "গ্রিন রুমে স্বাগতম! এয়ারে যাওয়ার আগে আপনার মাইক ও ক্যামেরা চেক করে নিন।",
        createdAt: now
      }
    ],
    webrtcConfig: {
      iceServers: [
        { urls: "stun:stun.l.google.com:19302", username: "", credential: "" }
      ],
      mixMinusEnabled: true,
      echoCancellation: true,
      activeSpeakerAutoFocus: true,
      livekitUrl: ""
    },
    isoRecordings: [],
    revision: 1
  });
}
