import { z } from "zod";
import {
  BroadcastStateSchema,
  NewsroomPayloadSchema,
  PanicModeSchema,
  SoundboardPresetSchema
} from "./newsroom.js";
import { AiDirectorMojoStateSchema } from "./aiDirector.js";
import { MultiPlatformStateSchema } from "./multiplatform.js";
import { ProductionToolsStateSchema } from "./production.js";
import { SocialStateSchema } from "./social.js";
import { SportsStateSchema } from "./sports.js";
import { TvDataOpsStateSchema } from "./tvDataOps.js";
import { StudioRoomStateSchema } from "./webrtc.js";
import { sanitizeText } from "../security/sanitize.js";

export const OperatorRoleSchema = z.enum([
  "admin",
  "producer",
  "graphics",
  "scorer",
  "host",
  "guest",
  "overlay"
]);

export const ObsConnectionConfigSchema = z.object({
  host: z
    .string()
    .transform((v) => sanitizeText(v, 120))
    .default("127.0.0.1"),
  port: z.number().int().min(1).max(65535).default(4455),
  password: z.string().max(200).default("")
});

export const ObsTelemetrySchema = z.object({
  connected: z.boolean().default(false),
  obsVersion: z.string().default(""),
  websocketVersion: z.string().default(""),
  currentScene: z.string().default(""),
  scenes: z.array(z.string()).default([]),
  audioInputs: z.array(z.string()).default([]),
  streaming: z.boolean().default(false),
  recording: z.boolean().default(false),
  fps: z.number().default(0),
  cpuUsage: z.number().default(0),
  droppedFrames: z.number().int().default(0),
  healthStatus: z.enum(["good", "warn", "critical", "offline"]).default("offline"),
  alerts: z.array(z.string()).default([]),
  lastError: z.string().default("")
});

export const SfxTriggerSchema = z.object({
  clipId: z.string(),
  name: z.string(),
  kind: z.enum(["builtin", "upload"]),
  builtinPreset: SoundboardPresetSchema.optional(),
  url: z.string().default(""),
  volume: z.number().min(0).max(1).default(0.85),
  triggeredAt: z.number().int()
});

export const BrandSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  isActive: z.boolean(),
  createdAt: z.number().int()
});

export const ScopedTokenInfoSchema = z.object({
  token: z.string(),
  label: z.string(),
  role: OperatorRoleSchema,
  expiresAt: z.number().int().nullable(),
  revokedAt: z.number().int().nullable(),
  createdAt: z.number().int()
});

export const ConnectedClientInfoSchema = z.object({
  sessionId: z.string(),
  clientType: z.enum(["studio", "overlay", "touch", "remote"]),
  role: OperatorRoleSchema,
  actor: z.string(),
  ip: z.string(),
  connectedAt: z.number().int()
});

export const AdImpressionRecordSchema = z.object({
  id: z.number().int(),
  brandId: z.string(),
  slotKey: z.string(),
  adLabel: z.string(),
  startedAt: z.number().int(),
  endedAt: z.number().int().nullable(),
  durationSec: z.number()
});

export const WsClientMessageSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("ping"),
    ts: z.number().int().optional()
  }),
  z.object({
    type: z.literal("state:request_sync")
  }),
  z.object({
    type: z.literal("state:replace_preview"),
    payload: NewsroomPayloadSchema
  }),
  z.object({
    type: z.literal("state:push_live")
  }),
  z.object({
    type: z.literal("state:undo")
  }),
  z.object({
    type: z.literal("state:set_panic"),
    panicMode: PanicModeSchema,
    brbTitle: z.string().max(120).optional(),
    brbSubtitle: z.string().max(200).optional()
  }),
  z.object({
    type: z.literal("webrtc:register_peer"),
    peerId: z.string().min(1).max(64),
    roomId: z.string().min(1).max(64)
  }),
  z.object({
    type: z.literal("webrtc:signal"),
    roomId: z.string().min(1).max(64),
    fromPeerId: z.string().min(1).max(64),
    targetPeerId: z.string().min(1).max(64),
    signalType: z.enum(["offer", "answer", "ice", "request_offer"]),
    data: z.unknown()
  }),
  z.object({
    type: z.literal("webrtc:speaking"),
    peerId: z.string().min(1).max(64),
    speaking: z.boolean()
  })
]);

export const WsServerMessageSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("pong"),
    ts: z.number().int()
  }),
  z.object({
    type: z.literal("state:sync"),
    state: BroadcastStateSchema
  }),
  z.object({
    type: z.literal("sports:sync"),
    sports: SportsStateSchema
  }),
  z.object({
    type: z.literal("social:sync"),
    social: SocialStateSchema
  }),
  z.object({
    type: z.literal("studio:sync"),
    room: StudioRoomStateSchema
  }),
  z.object({
    type: z.literal("production:sync"),
    production: ProductionToolsStateSchema
  }),
  z.object({
    type: z.literal("multiplatform:sync"),
    multiplatform: MultiPlatformStateSchema
  }),
  z.object({
    type: z.literal("aidirector:sync"),
    aidirector: AiDirectorMojoStateSchema
  }),
  z.object({
    type: z.literal("tvdata:sync"),
    tvdata: TvDataOpsStateSchema
  }),
  z.object({
    type: z.literal("webrtc:signal"),
    roomId: z.string(),
    fromPeerId: z.string(),
    targetPeerId: z.string(),
    signalType: z.enum(["offer", "answer", "ice", "request_offer"]),
    data: z.unknown()
  }),
  z.object({
    type: z.literal("obs:telemetry"),
    telemetry: ObsTelemetrySchema
  }),
  z.object({
    type: z.literal("sfx:play"),
    sfx: SfxTriggerSchema
  }),
  z.object({
    type: z.literal("session:kicked"),
    reason: z.string()
  }),
  z.object({
    type: z.literal("error"),
    code: z.string(),
    message: z.string()
  })
]);

export type OperatorRole = z.infer<typeof OperatorRoleSchema>;
export type ObsConnectionConfig = z.infer<typeof ObsConnectionConfigSchema>;
export type ObsTelemetry = z.infer<typeof ObsTelemetrySchema>;
export type SfxTrigger = z.infer<typeof SfxTriggerSchema>;
export type BrandSummary = z.infer<typeof BrandSummarySchema>;
export type ScopedTokenInfo = z.infer<typeof ScopedTokenInfoSchema>;
export type ConnectedClientInfo = z.infer<typeof ConnectedClientInfoSchema>;
export type AdImpressionRecord = z.infer<typeof AdImpressionRecordSchema>;
export type WsClientMessage = z.infer<typeof WsClientMessageSchema>;
export type WsServerMessage = z.infer<typeof WsServerMessageSchema>;
