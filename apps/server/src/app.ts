import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Fastify, { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import cors from "@fastify/cors";
import multipart from "@fastify/multipart";
import fastifyStatic from "@fastify/static";
import websocket from "@fastify/websocket";
import QRCode from "qrcode";
import {
  AspectRatioSchema,
  BANGLADESH_64_DISTRICTS,
  BROADCAST_DESIGN_CATALOG,
  BUNDLED_FONT_FAMILIES,
  DonationAlertKindSchema,
  EASYOBS_META,
  FpsModeSchema,
  GuestLayoutSchema,
  HardwareActionIdSchema,
  MidiMappingSchema,
  OBS_SCENE_IDS,
  ObsConnectionConfigSchema,
  OperatorRoleSchema,
  PanicModeSchema,
  ParticipantKindSchema,
  SPORTS_DESIGN_CATALOG,
  STREAM_PLATFORM_CATALOG,
  SfxTrigger,
  SocialPlatformSchema,
  SportsCardModeSchema,
  SportsStingerTypeSchema,
  StageStatusSchema,
  StreamPlatformIdSchema,
  SttProviderSchema,
  StudioRoomModeSchema,
  WebRtcConfigSchema,
  WsClientMessageSchema,
  WsServerMessage
} from "@kawsar/shared";
import {
  getEasyObsDataDir,
  getObsConfigCandidates,
  getRecommendedEncoders
} from "@kawsar/shared/node";
import {
  EasyObsBridgeClient,
  detectHardwareEncoders,
  generateObsBundle,
  installObsBundleLocally
} from "@kawsar/obs-bridge";
import { z } from "zod";
import { LocalStorageAdapter, LocalTokenAuthAdapter } from "./adapters/interfaces.js";
import { EasyObsDatabase } from "./db/database.js";
import { BroadcastEngine } from "./engine/broadcastEngine.js";
import { AdProofAndSchedulerService } from "./services/adProofService.js";
import { AiDirectorMojoService } from "./services/aiDirectorMojoService.js";
import { DependencyHealthService, DependencyId } from "./services/dependencyService.js";
import { generateDiagnosticZip } from "./services/diagnosticService.js";
import { MultiPlatformService } from "./services/multiPlatformService.js";
import { ProductionToolsService } from "./services/productionToolsService.js";
import { fetchRssFeeds } from "./services/rssFetcher.js";
import { RundownService } from "./services/rundownService.js";
import { SecurityAndSessionService } from "./services/securityService.js";
import { SocialLiveService } from "./services/socialService.js";
import { SoundboardService } from "./services/soundboardService.js";
import { SportsEngine } from "./services/sportsEngine.js";
import { StudioRoomService } from "./services/studioRoomService.js";
import { SystemHealthService } from "./services/systemHealthService.js";
import { TvDataOpsService } from "./services/tvDataOpsService.js";
import { SafeIdleUpdateService } from "./services/updateService.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..", "..", "..");

export interface CreateServerOptions {
  dataDir?: string;
  port?: number;
  host?: string;
}

export interface EasyObsServerContext {
  app: FastifyInstance;
  db: EasyObsDatabase;
  engine: BroadcastEngine;
  obsBridge: EasyObsBridgeClient;
  adService: AdProofAndSchedulerService;
  rundown: RundownService;
  soundboard: SoundboardService;
  security: SecurityAndSessionService;
  sports: SportsEngine;
  social: SocialLiveService;
  studioRoom: StudioRoomService;
  production: ProductionToolsService;
  multiPlatform: MultiPlatformService;
  aiDirector: AiDirectorMojoService;
  tvData: TvDataOpsService;
  systemHealth: SystemHealthService;
  dependencies: DependencyHealthService;
  updater: SafeIdleUpdateService;
  dataDir: string;
  close: () => Promise<void>;
}

function getLanIpv4Addresses(): string[] {
  const nets = os.networkInterfaces();
  const ips: string[] = [];
  for (const entries of Object.values(nets)) {
    for (const net of entries ?? []) {
      if (net.family === "IPv4" && !net.internal) {
        ips.push(net.address);
      }
    }
  }
  return ips;
}

const ALLOWED_UPLOAD_EXTS: Record<"logos" | "ads" | "fonts" | "audio" | "iso", Set<string>> = {
  logos: new Set([".png", ".jpg", ".jpeg", ".webp", ".svg", ".gif", ".webm"]),
  ads: new Set([".png", ".jpg", ".jpeg", ".webp", ".gif", ".mp4", ".webm"]),
  fonts: new Set([".ttf", ".otf", ".woff", ".woff2"]),
  audio: new Set([".mp3", ".wav", ".ogg", ".webm", ".m4a"]),
  iso: new Set([".webm", ".mp4", ".mkv", ".ogg", ".wav"])
};

function extractToken(req: FastifyRequest): string | undefined {
  const headerToken = req.headers[EASYOBS_META.authHeader];
  if (typeof headerToken === "string" && headerToken.trim()) {
    return headerToken.trim();
  }
  const query = req.query as Record<string, unknown> | undefined;
  if (typeof query?.["token"] === "string" && query["token"].trim()) {
    return query["token"].trim();
  }
  return undefined;
}

export async function createEasyObsServer(
  options: CreateServerOptions = {}
): Promise<EasyObsServerContext> {
  const dataDir = options.dataDir ?? getEasyObsDataDir();
  const port = options.port ?? EASYOBS_META.defaultPort;
  fs.mkdirSync(dataDir, { recursive: true });

  const dbPath = path.join(dataDir, EASYOBS_META.dbFilename);
  const uploadsRoot = path.join(dataDir, "uploads");
  fs.mkdirSync(uploadsRoot, { recursive: true });

  const db = new EasyObsDatabase(dbPath);
  const adService = new AdProofAndSchedulerService(db);
  const engine = new BroadcastEngine(db, adService);
  const rundown = new RundownService(db);
  const soundboard = new SoundboardService(db);
  const security = new SecurityAndSessionService(db);
  const sports = new SportsEngine(db, engine.getActiveBrandId());
  const social = new SocialLiveService(db, engine.getActiveBrandId());
  const studioRoom = new StudioRoomService(db, engine.getActiveBrandId());
  const production = new ProductionToolsService(db, uploadsRoot, engine.getActiveBrandId());
  const multiPlatform = new MultiPlatformService(db, engine.getActiveBrandId());
  const aiDirector = new AiDirectorMojoService({
    db,
    uploadsRoot,
    fontsDir: path.join(REPO_ROOT, "assets", "fonts"),
    port,
    initialBrandId: engine.getActiveBrandId()
  });
  const tvData = new TvDataOpsService({
    db,
    dataDir,
    uploadsRoot,
    fontsDir: path.join(REPO_ROOT, "assets", "fonts"),
    initialBrandId: engine.getActiveBrandId()
  });
  const systemHealth = new SystemHealthService(dataDir);
  const dependencies = new DependencyHealthService();
  const updater = new SafeIdleUpdateService();
  const auth = new LocalTokenAuthAdapter();
  const storage = new LocalStorageAdapter(uploadsRoot);
  const obsBridge = new EasyObsBridgeClient();

  const app = Fastify({ logger: false });
  await app.register(cors, { origin: true });
  await app.register(multipart, { limits: { fileSize: 50 * 1024 * 1024 } });
  await app.register(websocket);

  const requireCapability = (
    req: FastifyRequest,
    reply: FastifyReply,
    capability: string
  ): { actor: string; ok: boolean } => {
    const token = extractToken(req);
    const verified = security.verifyToken(token);
    if (!verified.valid) {
      void reply.code(401).send({ error: verified.reason ?? "Invalid access token" });
      return { actor: "unauthorized", ok: false };
    }
    if (!security.canPerform(verified.role, capability)) {
      void reply
        .code(403)
        .send({ error: `Role "${verified.role}" cannot perform "${capability}"` });
      return { actor: verified.actor, ok: false };
    }
    return { actor: verified.actor, ok: true };
  };

  // Serve bundled offline Bangla & Latin fonts
  const bundledFontsDir = path.join(REPO_ROOT, "assets", "fonts");
  if (fs.existsSync(bundledFontsDir)) {
    await app.register(fastifyStatic, {
      root: bundledFontsDir,
      prefix: "/assets/fonts/",
      decorateReply: false
    });
  }

  // Serve user uploaded logos, ads, audio & custom fonts
  await app.register(fastifyStatic, {
    root: uploadsRoot,
    prefix: "/uploads/",
    decorateReply: false
  });

  // Serve compiled Overlay app at /overlay/
  const overlayDist = path.join(REPO_ROOT, "apps", "overlay", "dist");
  if (fs.existsSync(overlayDist)) {
    await app.register(fastifyStatic, {
      root: overlayDist,
      prefix: "/overlay/",
      decorateReply: false
    });
  }

  // Serve compiled Studio UI / In-OBS Dock at /
  const studioDist = path.join(REPO_ROOT, "apps", "studio-ui", "dist");
  if (fs.existsSync(studioDist)) {
    await app.register(fastifyStatic, {
      root: studioDist,
      prefix: "/",
      decorateReply: false
    });
  }

  // Track active WebSocket clients for instant <50ms state & SFX push
  interface BroadcastWsClient {
    readyState: number;
    send(data: string): void;
    close(code?: number, reason?: string): void;
  }
  const wsClients = new Set<BroadcastWsClient>();
  const peerSockets = new Map<string, BroadcastWsClient>();
  const broadcastMessage = (msg: WsServerMessage): void => {
    const encoded = JSON.stringify(msg);
    for (const socket of wsClients) {
      if (socket.readyState === 1) {
        socket.send(encoded);
      }
    }
  };

  engine.onChange((state) => {
    broadcastMessage({ type: "state:sync", state });
  });

  sports.onChange((sportsState) => {
    broadcastMessage({ type: "sports:sync", sports: sportsState });
  });

  social.onChange((socialState) => {
    broadcastMessage({ type: "social:sync", social: socialState });
  });

  studioRoom.onChange((room) => {
    broadcastMessage({ type: "studio:sync", room });
  });

  production.onChange((prodState) => {
    broadcastMessage({ type: "production:sync", production: prodState });
  });

  multiPlatform.onChange((mpState) => {
    broadcastMessage({ type: "multiplatform:sync", multiplatform: mpState });
  });

  aiDirector.onChange((aiState) => {
    broadcastMessage({ type: "aidirector:sync", aidirector: aiState });
  });

  tvData.onChange((tvState) => {
    broadcastMessage({ type: "tvdata:sync", tvdata: tvState });
  });

  multiPlatform.onAlertChime((alert) => {
    broadcastMessage({
      type: "sfx:play",
      sfx: {
        clipId: `alert_${alert.id}`,
        name: `${alert.kind} chime`,
        kind: "builtin",
        builtinPreset: "applause_soft",
        url: "",
        volume: 0.8,
        triggeredAt: Date.now()
      }
    });
  });

  obsBridge.onTelemetry((telemetry) => {
    broadcastMessage({ type: "obs:telemetry", telemetry });
  });

  // Background RSS auto-refresh every 5 minutes when enabled
  const rssInterval = setInterval(() => {
    const current = engine.getState().preview.ticker;
    if (current.rssEnabled && current.rssFeeds.length > 0) {
      void fetchRssFeeds(current.rssFeeds, current.rssMaxItems).then(({ items }) => {
        if (items.length > 0) {
          engine.applyRssItems(items);
        }
      });
    }
  }, 5 * 60 * 1000);

  // WebSocket endpoint with RBAC token check & connected session tracking
  app.get("/ws", { websocket: true }, (socket, req) => {
    const token = extractToken(req);
    const verified = security.verifyToken(token);
    if (!verified.valid) {
      socket.send(
        JSON.stringify({
          type: "error",
          code: "AUTH_FAILED",
          message: verified.reason ?? "Invalid token"
        } satisfies WsServerMessage)
      );
      socket.close(4001, "Unauthorized");
      return;
    }

    const query = req.query as Record<string, unknown> | undefined;
    const rawClient = String(query?.["client"] ?? "studio");
    const clientType =
      rawClient === "overlay" || rawClient === "touch" || rawClient === "remote"
        ? rawClient
        : "studio";

    const sessionInfo = security.registerSession({
      clientType,
      role: verified.role,
      actor: verified.actor,
      ip: req.ip || "127.0.0.1",
      tokenUsed: token,
      close: (reason) => {
        if (socket.readyState === 1) {
          socket.send(JSON.stringify({ type: "session:kicked", reason } satisfies WsServerMessage));
          socket.close(4003, reason);
        }
      }
    });

    wsClients.add(socket);

    socket.send(
      JSON.stringify({
        type: "state:sync",
        state: engine.getState()
      } satisfies WsServerMessage)
    );
    socket.send(
      JSON.stringify({
        type: "sports:sync",
        sports: sports.getState()
      } satisfies WsServerMessage)
    );
    socket.send(
      JSON.stringify({
        type: "social:sync",
        social: social.getState()
      } satisfies WsServerMessage)
    );
    socket.send(
      JSON.stringify({
        type: "studio:sync",
        room: studioRoom.getRoom()
      } satisfies WsServerMessage)
    );
    socket.send(
      JSON.stringify({
        type: "production:sync",
        production: production.getState()
      } satisfies WsServerMessage)
    );
    socket.send(
      JSON.stringify({
        type: "multiplatform:sync",
        multiplatform: multiPlatform.getState()
      } satisfies WsServerMessage)
    );
    socket.send(
      JSON.stringify({
        type: "aidirector:sync",
        aidirector: aiDirector.getState()
      } satisfies WsServerMessage)
    );
    socket.send(
      JSON.stringify({
        type: "tvdata:sync",
        tvdata: tvData.getState()
      } satisfies WsServerMessage)
    );
    socket.send(
      JSON.stringify({
        type: "obs:telemetry",
        telemetry: obsBridge.getLatestTelemetry()
      } satisfies WsServerMessage)
    );

    let registeredPeerId: string | null = null;
    socket.on("message", (raw: Buffer | string) => {
      try {
        const parsed = WsClientMessageSchema.parse(JSON.parse(raw.toString()));
        switch (parsed.type) {
          case "ping":
            socket.send(
              JSON.stringify({
                type: "pong",
                ts: Date.now()
              } satisfies WsServerMessage)
            );
            break;
          case "state:request_sync":
            socket.send(
              JSON.stringify({
                type: "state:sync",
                state: engine.getState()
              } satisfies WsServerMessage)
            );
            break;
          case "state:replace_preview":
            if (!security.canPerform(verified.role, "preview")) {
              socket.send(
                JSON.stringify({
                  type: "error",
                  code: "FORBIDDEN",
                  message: "Permission denied for preview update"
                } satisfies WsServerMessage)
              );
              return;
            }
            void engine.replacePreview(parsed.payload, verified.actor);
            break;
          case "state:push_live":
            if (!security.canPerform(verified.role, "live")) return;
            engine.pushLive(verified.actor);
            break;
          case "state:undo":
            if (!security.canPerform(verified.role, "undo")) return;
            engine.undoLive(verified.actor);
            break;
          case "state:set_panic":
            if (!security.canPerform(verified.role, "panic")) return;
            engine.setPanicMode(parsed.panicMode, {
              brbTitle: parsed.brbTitle,
              brbSubtitle: parsed.brbSubtitle,
              actor: verified.actor
            });
            break;
          case "webrtc:register_peer":
            registeredPeerId = parsed.peerId;
            peerSockets.set(parsed.peerId, socket);
            break;
          case "webrtc:signal": {
            const target = peerSockets.get(parsed.targetPeerId);
            if (target && target.readyState === 1) {
              target.send(
                JSON.stringify({
                  type: "webrtc:signal",
                  roomId: parsed.roomId,
                  fromPeerId: parsed.fromPeerId,
                  targetPeerId: parsed.targetPeerId,
                  signalType: parsed.signalType,
                  data: parsed.data
                } satisfies WsServerMessage)
              );
            }
            break;
          }
          case "webrtc:speaking": {
            studioRoom.patchParticipant(parsed.peerId, { speaking: parsed.speaking });
            const speaker = studioRoom
              .getRoom()
              .participants.find((p) => p.peerId === parsed.peerId);
            const sw = aiDirector.evaluateSpeakerSwitch({
              peerId: parsed.peerId,
              peerName: speaker?.name ?? parsed.peerId,
              speaking: parsed.speaking
            });
            if (sw.switched) {
              if (sw.targetSpotlightPeerId) {
                studioRoom.updateConfig({ spotlightPeerId: sw.targetSpotlightPeerId });
              }
              if (sw.targetObsScene && obsBridge.getLatestTelemetry().connected) {
                void obsBridge.switchScene(sw.targetObsScene).catch(() => {});
              }
            }
            break;
          }
        }
      } catch (err) {
        socket.send(
          JSON.stringify({
            type: "error",
            code: "INVALID_WS_MESSAGE",
            message: err instanceof Error ? err.message : "Invalid message"
          } satisfies WsServerMessage)
        );
      }
    });

    socket.on("close", () => {
      wsClients.delete(socket);
      if (registeredPeerId) {
        peerSockets.delete(registeredPeerId);
      }
      security.unregisterSession(sessionInfo.sessionId);
    });
  });

  // --- REST API (/api/v1) ---

  app.get("/api/v1/health", async (req) => {
    const reqHost = req.headers.host ?? `127.0.0.1:${port}`;
    const lanIps = getLanIpv4Addresses();
    return {
      ok: true,
      meta: EASYOBS_META,
      platform: process.platform,
      nodeVersion: process.version,
      schemaVersion: db.getSchemaVersion(),
      dataDir,
      activeBrandId: engine.getActiveBrandId(),
      activeBrandName: engine.getActiveBrandName(),
      connectedWsClients: wsClients.size,
      localUrl: `http://${reqHost}`,
      lanUrls: lanIps.map((ip) => `http://${ip}:${port}`),
      obsConfigCandidates: getObsConfigCandidates(),
      recommendedEncoders: getRecommendedEncoders(process.platform),
      designs: BROADCAST_DESIGN_CATALOG,
      bundledFonts: BUNDLED_FONT_FAMILIES,
      obsSceneIds: OBS_SCENE_IDS,
      obsTelemetry: obsBridge.getLatestTelemetry()
    };
  });

  app.get("/api/v1/state", async () => {
    return { state: engine.getState() };
  });

  app.put("/api/v1/state/preview", async (req, reply) => {
    const guard = requireCapability(req, reply, "preview");
    if (!guard.ok) return;
    try {
      const state = await engine.replacePreview(req.body, guard.actor);
      return { state };
    } catch (err) {
      return reply.code(400).send({
        error: err instanceof Error ? err.message : "Invalid preview payload"
      });
    }
  });

  app.post("/api/v1/state/push-live", async (req, reply) => {
    const guard = requireCapability(req, reply, "live");
    if (!guard.ok) return;
    return { state: engine.pushLive(guard.actor) };
  });

  app.post("/api/v1/state/undo", async (req, reply) => {
    const guard = requireCapability(req, reply, "undo");
    if (!guard.ok) return;
    return { state: engine.undoLive(guard.actor) };
  });

  app.post("/api/v1/state/panic", async (req, reply) => {
    const guard = requireCapability(req, reply, "panic");
    if (!guard.ok) return;
    const schema = z.object({
      panicMode: PanicModeSchema,
      brbTitle: z.string().max(120).optional(),
      brbSubtitle: z.string().max(200).optional()
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: parsed.error.message });
    }
    const state = engine.setPanicMode(parsed.data.panicMode, {
      brbTitle: parsed.data.brbTitle,
      brbSubtitle: parsed.data.brbSubtitle,
      actor: guard.actor
    });
    return { state };
  });

  // --- Theme JSON Export & Import (F-NEWS-07) ---

  app.get("/api/v1/theme/export", async () => {
    return { theme: engine.exportThemeJson() };
  });

  app.post("/api/v1/theme/import", async (req, reply) => {
    const guard = requireCapability(req, reply, "preview");
    if (!guard.ok) return;
    try {
      const state = engine.importThemeJson(req.body, guard.actor);
      return { state };
    } catch (err) {
      return reply.code(400).send({
        error: err instanceof Error ? err.message : "Invalid theme JSON"
      });
    }
  });

  // --- Multi-Channel Brand Switcher (F-OBS-04) ---

  app.get("/api/v1/brands", async () => {
    return {
      activeBrandId: engine.getActiveBrandId(),
      brands: engine.listBrands()
    };
  });

  app.post("/api/v1/brands", async (req, reply) => {
    const guard = requireCapability(req, reply, "brands");
    if (!guard.ok) return;
    const body = z.object({ name: z.string().min(1).max(80) }).safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: "Brand name is required" });
    const brand = engine.createBrand(body.data.name, guard.actor);
    return { brand, brands: engine.listBrands() };
  });

  app.post("/api/v1/brands/:id/activate", async (req, reply) => {
    const guard = requireCapability(req, reply, "brands");
    if (!guard.ok) return;
    const { id } = req.params as { id: string };
    const state = engine.switchBrand(id, guard.actor);
    if (!state) return reply.code(404).send({ error: "Brand not found" });
    sports.switchBrand(id);
    social.switchBrand(id);
    studioRoom.switchBrand(id);
    production.switchBrand(id);
    multiPlatform.switchBrand(id);
    aiDirector.switchBrand(id);
    tvData.switchBrand(id);
    return { state, brands: engine.listBrands() };
  });

  app.delete("/api/v1/brands/:id", async (req, reply) => {
    const guard = requireCapability(req, reply, "brands");
    if (!guard.ok) return;
    const { id } = req.params as { id: string };
    const deleted = engine.deleteBrand(id, guard.actor);
    if (!deleted) {
      return reply.code(400).send({ error: "Cannot delete active or missing brand" });
    }
    return { ok: true, brands: engine.listBrands() };
  });

  // --- News Rundown / Script Playlist (F-CTRL-03) ---

  app.get("/api/v1/rundown", async () => {
    return { cues: rundown.listCues(engine.getActiveBrandId()) };
  });

  app.post("/api/v1/rundown", async (req, reply) => {
    const guard = requireCapability(req, reply, "preview");
    if (!guard.ok) return;
    try {
      const cue = rundown.createCue(engine.getActiveBrandId(), req.body);
      return { cue, cues: rundown.listCues(engine.getActiveBrandId()) };
    } catch (err) {
      return reply.code(400).send({
        error: err instanceof Error ? err.message : "Invalid rundown cue"
      });
    }
  });

  app.put("/api/v1/rundown/:id", async (req, reply) => {
    const guard = requireCapability(req, reply, "preview");
    if (!guard.ok) return;
    const { id } = req.params as { id: string };
    const cue = rundown.updateCue(engine.getActiveBrandId(), id, req.body);
    if (!cue) return reply.code(404).send({ error: "Cue not found" });
    return { cue, cues: rundown.listCues(engine.getActiveBrandId()) };
  });

  app.delete("/api/v1/rundown/:id", async (req, reply) => {
    const guard = requireCapability(req, reply, "preview");
    if (!guard.ok) return;
    const { id } = req.params as { id: string };
    const deleted = rundown.deleteCue(engine.getActiveBrandId(), id);
    if (!deleted) return reply.code(404).send({ error: "Cue not found" });
    return { ok: true, cues: rundown.listCues(engine.getActiveBrandId()) };
  });

  app.post("/api/v1/rundown/:id/cue", async (req, reply) => {
    const guard = requireCapability(req, reply, "preview");
    if (!guard.ok) return;
    const { id } = req.params as { id: string };
    const cues = rundown.listCues(engine.getActiveBrandId());
    const target = cues.find((c) => c.id === id);
    if (!target) return reply.code(404).send({ error: "Cue not found" });
    const state = engine.applyCueToPreview(target, guard.actor);
    return { state, cue: target };
  });

  app.post("/api/v1/rundown/next-live", async (req, reply) => {
    const guard = requireCapability(req, reply, "live");
    if (!guard.ok) return;
    const brandId = engine.getActiveBrandId();
    const cues = rundown.listCues(brandId);
    const nextCue = cues.find((c) => c.status === "pending");
    if (!nextCue) {
      return reply.code(404).send({ error: "No pending cues left in rundown" });
    }
    engine.applyCueToPreview(nextCue, guard.actor);
    const state = engine.pushLive(guard.actor);
    rundown.markCueStatus(brandId, nextCue.id, "live");
    if (nextCue.obsScene && obsBridge.getLatestTelemetry().connected) {
      try {
        await obsBridge.switchScene(nextCue.obsScene);
      } catch {
        // Non-fatal if scene name does not exist
      }
    }
    return { state, activeCue: nextCue, cues: rundown.listCues(brandId) };
  });

  // --- Proof-of-Play Sponsor Impression Log (F-AD-04) ---

  app.get("/api/v1/ads/proof-of-play", async () => {
    return adService.getSummary(engine.getActiveBrandId());
  });

  app.get("/api/v1/ads/proof-of-play.csv", async (_req, reply) => {
    const csv = adService.exportCsv(engine.getActiveBrandId());
    reply.header("Content-Type", "text/csv; charset=utf-8");
    reply.header(
      "Content-Disposition",
      `attachment; filename="kawsar_easyobs_proof_of_play.csv"`
    );
    return csv;
  });

  app.get("/api/v1/ads/proof-of-play.html", async (_req, reply) => {
    const html = adService.exportPrintableHtml(
      engine.getActiveBrandId(),
      engine.getActiveBrandName()
    );
    reply.header("Content-Type", "text/html; charset=utf-8");
    return html;
  });

  // --- Broadcast Soundboard SFX (F-GST-06) ---

  app.get("/api/v1/soundboard", async () => {
    return { clips: soundboard.listClips(engine.getActiveBrandId()) };
  });

  app.post("/api/v1/soundboard", async (req, reply) => {
    const guard = requireCapability(req, reply, "sfx");
    if (!guard.ok) return;
    try {
      const clip = soundboard.addClip(engine.getActiveBrandId(), req.body);
      return { clip, clips: soundboard.listClips(engine.getActiveBrandId()) };
    } catch (err) {
      return reply.code(400).send({
        error: err instanceof Error ? err.message : "Invalid soundboard clip"
      });
    }
  });

  app.delete("/api/v1/soundboard/:id", async (req, reply) => {
    const guard = requireCapability(req, reply, "sfx");
    if (!guard.ok) return;
    const { id } = req.params as { id: string };
    soundboard.deleteClip(engine.getActiveBrandId(), id);
    return { ok: true, clips: soundboard.listClips(engine.getActiveBrandId()) };
  });

  app.post("/api/v1/soundboard/:id/play", async (req, reply) => {
    const guard = requireCapability(req, reply, "sfx");
    if (!guard.ok) return;
    const { id } = req.params as { id: string };
    const clip = soundboard.getClip(engine.getActiveBrandId(), id);
    if (!clip) return reply.code(404).send({ error: "Sound clip not found" });

    const sfx: SfxTrigger = {
      clipId: clip.id,
      name: clip.name,
      kind: clip.kind,
      builtinPreset: clip.builtinPreset,
      url: clip.url,
      volume: clip.volume,
      triggeredAt: Date.now()
    };
    broadcastMessage({ type: "sfx:play", sfx });
    engine.recordExternalAudit(guard.actor, "sfx:play", `Triggered SFX "${clip.name}"`);
    return { ok: true, sfx };
  });

  // --- RSS, Assets & Audit ---

  app.post("/api/v1/rss/refresh", async (req, reply) => {
    const guard = requireCapability(req, reply, "preview");
    if (!guard.ok) return;
    const ticker = engine.getState().preview.ticker;
    const { items, errors } = await fetchRssFeeds(ticker.rssFeeds, ticker.rssMaxItems);
    const state = engine.applyRssItems(items);
    return { count: items.length, errors, state };
  });

  app.get("/api/v1/assets", async () => {
    const rows = db.db
      .prepare(
        "SELECT id, kind, filename, url, mime_type, size_bytes, created_at FROM assets ORDER BY created_at DESC LIMIT 100"
      )
      .all();
    return { assets: rows };
  });

  app.post("/api/v1/assets/upload", async (req, reply) => {
    const guard = requireCapability(req, reply, "preview");
    if (!guard.ok) return;
    const query = z
      .object({ kind: z.enum(["logos", "ads", "fonts", "audio"]).default("logos") })
      .parse(req.query);

    const file = await req.file();
    if (!file) {
      return reply.code(400).send({ error: "No file uploaded" });
    }

    const ext = path.extname(file.filename).toLowerCase();
    if (!ALLOWED_UPLOAD_EXTS[query.kind].has(ext)) {
      return reply.code(400).send({
        error: `Unsupported file extension "${ext}" for ${query.kind}`
      });
    }

    const buffer = await file.toBuffer();
    const saved = storage.saveUpload({
      originalName: file.filename,
      buffer,
      subdir: query.kind
    });

    db.db
      .prepare(
        "INSERT INTO assets (id, kind, filename, url, mime_type, size_bytes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
      )
      .run(
        saved.id,
        query.kind,
        saved.filename,
        saved.url,
        file.mimetype || "application/octet-stream",
        saved.sizeBytes,
        Date.now()
      );

    return {
      id: saved.id,
      kind: query.kind,
      filename: saved.filename,
      url: saved.url,
      sizeBytes: saved.sizeBytes,
      mimeType: file.mimetype
    };
  });

  app.get("/api/v1/audit", async (req) => {
    const query = req.query as { action?: string } | undefined;
    return { logs: engine.listAuditLogs(80, query?.action) };
  });

  app.get("/api/v1/network/qr", async (req) => {
    const reqHost = req.headers.host ?? `127.0.0.1:${port}`;
    const lanIps = getLanIpv4Addresses();
    const remoteBase = lanIps[0] ? `http://${lanIps[0]}:${port}` : `http://${reqHost}`;
    const touchUrl = `${remoteBase}/?view=touch`;
    const [qrDataUrl, touchQrDataUrl] = await Promise.all([
      QRCode.toDataURL(remoteBase, {
        margin: 1,
        width: 220,
        color: { dark: "#0f172a", light: "#ffffff" }
      }),
      QRCode.toDataURL(touchUrl, {
        margin: 1,
        width: 220,
        color: { dark: "#0f172a", light: "#ffffff" }
      })
    ]);
    return {
      remoteUrl: remoteBase,
      touchUrl,
      localUrl: `http://${reqHost}`,
      overlay16x9Url: `http://${reqHost}/overlay/?aspect=16x9&mode=live`,
      overlay9x16Url: `http://${reqHost}/overlay/?aspect=9x16&mode=live`,
      dockUrl: `http://${reqHost}/?dock=1`,
      qrDataUrl,
      touchQrDataUrl
    };
  });

  // --- Security: RBAC Expiring Tokens & Connected Devices (F-PROD-14, F-PROD-16) ---

  app.get("/api/v1/security/tokens", async (req, reply) => {
    const guard = requireCapability(req, reply, "security");
    if (!guard.ok) return;
    return { tokens: security.listTokens() };
  });

  app.post("/api/v1/security/tokens", async (req, reply) => {
    const guard = requireCapability(req, reply, "security");
    if (!guard.ok) return;
    const parsed = z
      .object({
        label: z.string().min(1).max(80),
        role: OperatorRoleSchema,
        expiresInHours: z.number().min(0).max(8760).nullable().optional()
      })
      .safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: parsed.error.message });
    }
    const created = security.createToken(parsed.data);
    engine.recordExternalAudit(
      guard.actor,
      "security:token_create",
      `Created ${created.role} token "${created.label}"`
    );
    return { token: created, tokens: security.listTokens() };
  });

  app.post("/api/v1/security/tokens/:token/revoke", async (req, reply) => {
    const guard = requireCapability(req, reply, "security");
    if (!guard.ok) return;
    const { token } = req.params as { token: string };
    const result = security.revokeToken(token);
    engine.recordExternalAudit(
      guard.actor,
      "security:token_revoke",
      `Revoked token (${result.kickedSessions} live session(s) disconnected)`
    );
    return { ...result, tokens: security.listTokens(), sessions: security.listSessions() };
  });

  app.get("/api/v1/security/sessions", async () => {
    return { sessions: security.listSessions() };
  });

  app.post("/api/v1/security/sessions/:sessionId/kick", async (req, reply) => {
    const guard = requireCapability(req, reply, "security");
    if (!guard.ok) return;
    const { sessionId } = req.params as { sessionId: string };
    const kicked = security.kickSession(sessionId);
    if (kicked) {
      engine.recordExternalAudit(guard.actor, "security:kick", `Disconnected session ${sessionId}`);
    }
    return { kicked, sessions: security.listSessions() };
  });

  // --- Phase 5: AI Live Captions, 9:16 Reels Clip Maker, Teleprompter & Multi-RTMP / SRT ---

  app.get("/api/v1/production", async () => {
    return { production: production.getState() };
  });

  app.put("/api/v1/captions/config", async (req, reply) => {
    const guard = requireCapability(req, reply, "preview");
    if (!guard.ok) return;
    const parsed = z
      .object({
        enabled: z.boolean().optional(),
        language: z.enum(["bn-BD", "en-US"]).optional(),
        provider: SttProviderSchema.optional(),
        fontSizePx: z.number().int().min(20).max(56).optional(),
        maxLines: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
        clearAfterSeconds: z.number().int().min(2).max(30).optional()
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    return { production: production.updateCaptionsConfig(parsed.data) };
  });

  app.post("/api/v1/captions/push", async (req, reply) => {
    const guard = requireCapability(req, reply, "preview");
    if (!guard.ok) return;
    const parsed = z
      .object({
        text: z.string().max(360),
        isFinal: z.boolean().default(true)
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    const nextProd = production.pushCaptionText(parsed.data);
    if (aiDirector.getState().whisper.bilingualEnabled && parsed.data.text.trim()) {
      await aiDirector.translateCaptionLive(parsed.data.text);
    }
    return { production: nextProd, aidirector: aiDirector.getState() };
  });

  app.post("/api/v1/captions/clear", async (req, reply) => {
    const guard = requireCapability(req, reply, "preview");
    if (!guard.ok) return;
    return { production: production.clearCaption() };
  });

  app.put("/api/v1/teleprompter", async (req, reply) => {
    const guard = requireCapability(req, reply, "preview");
    if (!guard.ok) return;
    const parsed = z
      .object({
        script: z.string().max(15000).optional(),
        scrolling: z.boolean().optional(),
        speedPxPerSec: z.number().int().min(10).max(160).optional(),
        fontSizePx: z.number().int().min(28).max(110).optional(),
        mirrorHorizontal: z.boolean().optional(),
        mirrorVertical: z.boolean().optional(),
        showGuideLine: z.boolean().optional(),
        scrollPositionPx: z.number().min(0).optional()
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    return { production: production.updateTeleprompter(parsed.data) };
  });

  app.post("/api/v1/clips/bookmark", async (req, reply) => {
    const guard = requireCapability(req, reply, "preview");
    if (!guard.ok) return;
    const parsed = z
      .object({
        label: z.string().max(100).optional(),
        durationSec: z.number().int().min(5).max(180).default(30),
        cropMode: z.enum(["center_crop", "blur_pad"]).default("center_crop"),
        autoRenderNow: z.boolean().default(true)
      })
      .safeParse(req.body ?? {});
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    const res = await production.createVerticalClipBookmark(parsed.data);
    engine.recordExternalAudit(
      guard.actor,
      "clips:bookmark",
      `9:16 Reels clip "${res.bookmark.label}" (${res.bookmark.status})`
    );
    return res;
  });

  app.post("/api/v1/clips/:id/render", async (req, reply) => {
    const guard = requireCapability(req, reply, "preview");
    if (!guard.ok) return;
    const { id } = req.params as { id: string };
    const next = await production.renderBookmarkToVerticalReel(id);
    return { production: next };
  });

  app.delete("/api/v1/clips/:id", async (req, reply) => {
    const guard = requireCapability(req, reply, "preview");
    if (!guard.ok) return;
    const { id } = req.params as { id: string };
    return { production: production.deleteBookmark(id) };
  });

  app.post("/api/v1/streaming/destinations", async (req, reply) => {
    const guard = requireCapability(req, reply, "obs");
    if (!guard.ok) return;
    const parsed = z
      .object({
        id: z.string().max(64).optional(),
        name: z.string().min(1).max(80),
        platform: z.enum(["facebook", "youtube", "custom"]).default("custom"),
        rtmpUrl: z.string().min(6).max(240),
        streamKey: z.string().max(240).optional(),
        enabled: z.boolean().default(true)
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    return { production: production.upsertRtmpDestination(parsed.data) };
  });

  app.delete("/api/v1/streaming/destinations/:id", async (req, reply) => {
    const guard = requireCapability(req, reply, "obs");
    if (!guard.ok) return;
    const { id } = req.params as { id: string };
    return { production: production.deleteRtmpDestination(id) };
  });

  app.put("/api/v1/streaming/recording-mode", async (req, reply) => {
    const guard = requireCapability(req, reply, "obs");
    if (!guard.ok) return;
    const parsed = z
      .object({ mode: z.enum(["dirty_only", "clean_and_dirty"]) })
      .safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    return { production: production.setCleanDirtyMode(parsed.data.mode) };
  });

  app.put("/api/v1/streaming/srt", async (req, reply) => {
    const guard = requireCapability(req, reply, "obs");
    if (!guard.ok) return;
    const parsed = z
      .object({
        enabled: z.boolean().optional(),
        listenUrl: z.string().max(240).optional(),
        signalStatus: z.enum(["offline", "connected", "reconnecting"]).optional(),
        fallbackSlateActive: z.boolean().optional(),
        fallbackTitle: z.string().max(120).optional(),
        fallbackSubtitle: z.string().max(200).optional()
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    const next = production.updateSrtState(parsed.data);
    engine.recordExternalAudit(
      guard.actor,
      "srt:update",
      `SRT signal=${next.srt.signalStatus}, fallbackSlate=${next.srt.fallbackSlateActive}`
    );
    return { production: next };
  });

  // --- Phase 4: WebRTC Multi-Guest Talk-Show, Podcast, Green Room, ISO & 8-Camera Ingest ---

  app.get("/api/v1/studio/room", async () => {
    return { room: studioRoom.getRoom() };
  });

  app.put("/api/v1/studio/room/config", async (req, reply) => {
    const guard = requireCapability(req, reply, "studio");
    if (!guard.ok) return;
    const parsed = z
      .object({
        roomMode: StudioRoomModeSchema.optional(),
        title: z.string().max(120).optional(),
        layout: GuestLayoutSchema.optional(),
        spotlightPeerId: z.string().max(64).nullable().optional(),
        activeProgramCameraSlot: z.number().int().min(1).max(8).optional(),
        webrtcConfig: WebRtcConfigSchema.partial().optional()
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    return { room: studioRoom.updateConfig(parsed.data) };
  });

  app.post("/api/v1/studio/participants", async (req, reply) => {
    const guard = requireCapability(req, reply, "guest");
    if (!guard.ok) return;
    const parsed = z
      .object({
        peerId: z.string().max(64).optional(),
        name: z.string().min(1).max(80),
        roleTitle: z.string().max(80).optional(),
        location: z.string().max(60).optional(),
        kind: ParticipantKindSchema.optional(),
        cameraSlot: z.number().int().min(1).max(8).nullable().optional(),
        stageStatus: StageStatusSchema.optional()
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    const res = studioRoom.upsertParticipant(parsed.data);
    engine.recordExternalAudit(
      guard.actor,
      "studio:join",
      `${res.participant.kind} "${res.participant.name}" joined (${res.participant.stageStatus})`
    );
    return res;
  });

  app.patch("/api/v1/studio/participants/:peerId", async (req, reply) => {
    const guard = requireCapability(req, reply, "guest");
    if (!guard.ok) return;
    const { peerId } = req.params as { peerId: string };
    const parsed = z
      .object({
        name: z.string().max(80).optional(),
        roleTitle: z.string().max(80).optional(),
        location: z.string().max(60).optional(),
        stageStatus: StageStatusSchema.optional(),
        audioMuted: z.boolean().optional(),
        videoMuted: z.boolean().optional(),
        screenSharing: z.boolean().optional(),
        speaking: z.boolean().optional(),
        syncDelayMs: z.number().int().min(0).max(2000).optional(),
        isoRecording: z.boolean().optional()
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    const updated = studioRoom.patchParticipant(peerId, parsed.data);
    if (!updated) return reply.code(404).send({ error: "Participant not found" });
    return { room: updated };
  });

  app.delete("/api/v1/studio/participants/:peerId", async (req, reply) => {
    const guard = requireCapability(req, reply, "studio");
    if (!guard.ok) return;
    const { peerId } = req.params as { peerId: string };
    return { room: studioRoom.removeParticipant(peerId) };
  });

  app.post("/api/v1/studio/chat", async (req, reply) => {
    const guard = requireCapability(req, reply, "guest");
    if (!guard.ok) return;
    const parsed = z
      .object({
        sender: z.string().min(1).max(60),
        senderRole: z.string().max(30).optional(),
        targetPeerId: z.string().max(64).optional(),
        text: z.string().min(1).max(300)
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    return { room: studioRoom.addBackstageMessage(parsed.data) };
  });

  app.get("/api/v1/studio/invite-qr", async (req) => {
    const reqHost = req.headers.host ?? `127.0.0.1:${port}`;
    const lanIps = getLanIpv4Addresses();
    const remoteBase = lanIps[0] ? `http://${lanIps[0]}:${port}` : `http://${reqHost}`;
    const roomId = studioRoom.getRoom().roomId;
    const slotParam = Number((req.query as Record<string, unknown>)?.["slot"] ?? 1);
    const camSlot = Math.max(1, Math.min(8, Number.isFinite(slotParam) ? slotParam : 1));

    const existing = security
      .listTokens()
      .find(
        (t) =>
          t.role === "guest" &&
          t.revokedAt === null &&
          (t.expiresAt === null || t.expiresAt > Date.now() + 3600_000)
      );
    const guestTok =
      existing ??
      security.createToken({
        label: "গেস্ট / মোবাইল ক্যাম (QR)",
        role: "guest",
        expiresInHours: 24
      });

    const guestUrl = `${remoteBase}/?view=guest&room=${encodeURIComponent(roomId)}&token=${guestTok.token}`;
    const localGuestUrl = `http://${reqHost}/?view=guest&room=${encodeURIComponent(roomId)}&token=${guestTok.token}`;
    const camUrl = `${remoteBase}/?view=cam&room=${encodeURIComponent(roomId)}&slot=${camSlot}&token=${guestTok.token}`;
    const localCamUrl = `http://${reqHost}/?view=cam&room=${encodeURIComponent(roomId)}&slot=${camSlot}&token=${guestTok.token}`;
    const stageOverlayUrl = `http://${reqHost}/overlay/?view=guest-stage&aspect=16x9&mode=live`;
    const multicamOverlayUrl = `http://${reqHost}/overlay/?view=multicam&aspect=16x9&mode=live`;

    const [guestQrDataUrl, camQrDataUrl] = await Promise.all([
      QRCode.toDataURL(guestUrl, { margin: 1, width: 220, color: { dark: "#0f172a", light: "#ffffff" } }),
      QRCode.toDataURL(camUrl, { margin: 1, width: 220, color: { dark: "#0f172a", light: "#ffffff" } })
    ]);

    return {
      roomId,
      token: guestTok.token,
      guestUrl,
      localGuestUrl,
      camUrl,
      localCamUrl,
      camSlot,
      stageOverlayUrl,
      multicamOverlayUrl,
      guestQrDataUrl,
      camQrDataUrl
    };
  });

  app.post("/api/v1/studio/iso-upload", async (req, reply) => {
    const guard = requireCapability(req, reply, "guest");
    if (!guard.ok) return;
    const query = z
      .object({ peerName: z.string().max(80).default("Guest") })
      .parse(req.query);

    const file = await req.file();
    if (!file) return reply.code(400).send({ error: "No ISO recording file uploaded" });
    const ext = path.extname(file.filename).toLowerCase() || ".webm";
    if (!ALLOWED_UPLOAD_EXTS.iso.has(ext)) {
      return reply.code(400).send({ error: `Unsupported ISO recording extension "${ext}"` });
    }
    const buffer = await file.toBuffer();
    const saved = storage.saveUpload({
      originalName: file.filename,
      buffer,
      subdir: "iso"
    });
    const room = studioRoom.recordIsoFile({
      id: saved.id,
      peerName: query.peerName,
      filename: saved.filename,
      url: saved.url,
      sizeBytes: saved.sizeBytes
    });
    engine.recordExternalAudit(
      guard.actor,
      "studio:iso_saved",
      `Saved ISO track for "${query.peerName}" (${Math.round(saved.sizeBytes / 1024)} KB)`
    );
    return { ok: true, id: saved.id, url: saved.url, sizeBytes: saved.sizeBytes, room };
  });

  // --- Phase 3: Multi-Sport Live Engine, Remote Scorer QR & Instant Slow-Mo Replay ---

  app.get("/api/v1/sports", async () => {
    return {
      sports: sports.getState(),
      designs: SPORTS_DESIGN_CATALOG
    };
  });

  const requireSportsAccess = (req: FastifyRequest, reply: FastifyReply) => {
    const token = extractToken(req);
    const verified = security.verifyToken(token);
    if (!verified.valid) {
      void reply.code(401).send({ error: verified.reason ?? "Invalid access token" });
      return { actor: "unauthorized", ok: false };
    }
    if (
      verified.role === "admin" ||
      verified.role === "producer" ||
      verified.role === "scorer"
    ) {
      return { actor: verified.actor, ok: true };
    }
    void reply.code(403).send({ error: `Role "${verified.role}" cannot control sports scoring` });
    return { actor: verified.actor, ok: false };
  };

  app.put("/api/v1/sports", async (req, reply) => {
    const guard = requireSportsAccess(req, reply);
    if (!guard.ok) return;
    try {
      return { sports: sports.replaceState(req.body) };
    } catch (err) {
      return reply.code(400).send({
        error: err instanceof Error ? err.message : "Invalid sports state"
      });
    }
  });

  app.post("/api/v1/sports/cricket/ball", async (req, reply) => {
    const guard = requireSportsAccess(req, reply);
    if (!guard.ok) return;
    const parsed = z
      .object({
        runs: z.number().int().min(0).max(7).default(0),
        extra: z.enum(["none", "wide", "noball", "bye", "legbye"]).default("none"),
        wicket: z.boolean().default(false),
        newBatterName: z.string().max(60).optional(),
        nextBowlerName: z.string().max(60).optional()
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    const next = sports.recordCricketBall(parsed.data);
    engine.recordExternalAudit(
      guard.actor,
      "sports:cricket",
      `Score ${next.cricket.runs}/${next.cricket.wickets} (${Math.floor(next.cricket.balls / 6)}.${next.cricket.balls % 6})`
    );
    return { sports: next };
  });

  app.post("/api/v1/sports/cricket/swap-strike", async (req, reply) => {
    const guard = requireSportsAccess(req, reply);
    if (!guard.ok) return;
    return { sports: sports.swapCricketStrike() };
  });

  app.post("/api/v1/sports/score", async (req, reply) => {
    const guard = requireSportsAccess(req, reply);
    if (!guard.ok) return;
    const parsed = z
      .object({
        team: z.enum(["home", "away"]),
        deltaScore: z.number().int().min(-10).max(10).optional(),
        deltaSets: z.number().int().min(-5).max(5).optional(),
        yellowCard: z.boolean().optional(),
        redCard: z.boolean().optional(),
        periodLabel: z.string().max(30).optional(),
        eventNote: z.string().max(120).optional(),
        stingerType: SportsStingerTypeSchema.optional()
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    return { sports: sports.recordGenericScore(parsed.data) };
  });

  app.post("/api/v1/sports/clock", async (req, reply) => {
    const guard = requireSportsAccess(req, reply);
    if (!guard.ok) return;
    const parsed = z
      .object({
        action: z.enum(["start", "pause", "reset", "set"]),
        seconds: z.number().int().min(0).optional()
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    return { sports: sports.controlClock(parsed.data.action, parsed.data.seconds) };
  });

  app.post("/api/v1/sports/stinger", async (req, reply) => {
    const guard = requireSportsAccess(req, reply);
    if (!guard.ok) return;
    const parsed = z
      .object({
        type: SportsStingerTypeSchema,
        title: z.string().max(80).optional(),
        subtitle: z.string().max(140).optional()
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    return {
      sports: sports.triggerStinger(parsed.data.type, parsed.data.title, parsed.data.subtitle)
    };
  });

  app.post("/api/v1/sports/card", async (req, reply) => {
    const guard = requireSportsAccess(req, reply);
    if (!guard.ok) return;
    const parsed = z.object({ activeCard: SportsCardModeSchema }).safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    return { sports: sports.setCardMode(parsed.data.activeCard) };
  });

  app.post("/api/v1/sports/tournament/match-result", async (req, reply) => {
    const guard = requireSportsAccess(req, reply);
    if (!guard.ok) return;
    const parsed = z
      .object({
        homeTeam: z.string().min(1).max(60),
        awayTeam: z.string().min(1).max(60),
        winner: z.enum(["home", "away", "draw"]),
        homeNrrDelta: z.number().optional(),
        awayNrrDelta: z.number().optional()
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    return { sports: sports.recordTournamentResult(parsed.data) };
  });

  app.post("/api/v1/sports/undo", async (req, reply) => {
    const guard = requireSportsAccess(req, reply);
    if (!guard.ok) return;
    return { sports: sports.undo() };
  });

  app.post("/api/v1/sports/reset", async (req, reply) => {
    const guard = requireSportsAccess(req, reply);
    if (!guard.ok) return;
    return { sports: sports.resetMatch() };
  });

  app.get("/api/v1/sports/scorer-qr", async (req) => {
    const reqHost = req.headers.host ?? `127.0.0.1:${port}`;
    const lanIps = getLanIpv4Addresses();
    const remoteBase = lanIps[0] ? `http://${lanIps[0]}:${port}` : `http://${reqHost}`;

    // Reuse or issue a dedicated 24h scorer token for zero-login QR scoring
    const existing = security
      .listTokens()
      .find(
        (t) =>
          t.role === "scorer" &&
          t.revokedAt === null &&
          (t.expiresAt === null || t.expiresAt > Date.now() + 3600_000)
      );
    const scorerTok =
      existing ??
      security.createToken({
        label: "রিমোট স্কোরার (QR)",
        role: "scorer",
        expiresInHours: 24
      });

    const scorerUrl = `${remoteBase}/?view=scorer&token=${scorerTok.token}`;
    const localScorerUrl = `http://${reqHost}/?view=scorer&token=${scorerTok.token}`;
    const sportsOverlayUrl = `http://${reqHost}/overlay/?view=sports&aspect=16x9&mode=live`;
    const qrDataUrl = await QRCode.toDataURL(scorerUrl, {
      margin: 1,
      width: 220,
      color: { dark: "#0f172a", light: "#ffffff" }
    });
    return { scorerUrl, localScorerUrl, sportsOverlayUrl, token: scorerTok.token, qrDataUrl };
  });

  app.post("/api/v1/sports/replay", async (req, reply) => {
    const guard = requireSportsAccess(req, reply);
    if (!guard.ok) return;
    const body = z
      .object({
        speedPercent: z.union([z.literal(25), z.literal(50), z.literal(75)]).default(50),
        durationSec: z.number().int().min(3).max(45).default(10),
        saveHighlight: z.boolean().default(true)
      })
      .parse(req.body ?? {});

    const speedLabel = `${(body.speedPercent / 100).toFixed(2).replace(/0$/, "")}x`;
    const nextSports = sports.activateReplayBadge(speedLabel, body.durationSec);

    let obsResult: { savedPath: string; highlightCopyPath: string; speedPercent: number } | null =
      null;
    let obsNote = "OBS অফলাইন — শুধুমাত্র ওভারলে REPLAY স্ট্রিংগার/ব্যাজ চালু হয়েছে";

    if (obsBridge.getLatestTelemetry().connected) {
      try {
        obsResult = await obsBridge.triggerInstantReplay({
          speedPercent: body.speedPercent,
          durationSec: body.durationSec,
          highlightDir: body.saveHighlight ? path.join(uploadsRoot, "highlights") : undefined
        });
        obsNote = `OBS Replay Buffer (${speedLabel}) চালু হয়েছে`;
      } catch (err) {
        obsNote = err instanceof Error ? err.message : "OBS Replay failed";
      }
    }

    engine.recordExternalAudit(guard.actor, "sports:replay", `Triggered ${speedLabel} replay`);
    return { ok: true, sports: nextSports, obsResult, note: obsNote };
  });

  // --- Phase 3: Social Live Engagement (Comments Pin, Polls & Viewers) ---

  app.get("/api/v1/social", async () => {
    return { social: social.getState() };
  });

  app.post("/api/v1/social/comments/ingest", async (req, reply) => {
    const guard = requireCapability(req, reply, "preview");
    if (!guard.ok) return;
    const parsed = z
      .object({
        platform: SocialPlatformSchema.default("facebook"),
        authorName: z.string().min(1).max(80),
        authorAvatar: z.string().optional(),
        message: z.string().min(1).max(300)
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    return { social: social.ingestComment(parsed.data) };
  });

  app.post("/api/v1/social/comments/:id/pin", async (req, reply) => {
    const guard = requireCapability(req, reply, "live");
    if (!guard.ok) return;
    const { id } = req.params as { id: string };
    const next = social.pinComment(id);
    engine.recordExternalAudit(guard.actor, "social:pin", `Pinned viewer comment ${id}`);
    return { social: next };
  });

  app.post("/api/v1/social/comments/unpin", async (req, reply) => {
    const guard = requireCapability(req, reply, "live");
    if (!guard.ok) return;
    return { social: social.unpinComment() };
  });

  app.post("/api/v1/social/poll", async (req, reply) => {
    const guard = requireCapability(req, reply, "live");
    if (!guard.ok) return;
    const body = req.body as { poll?: unknown; resetVotes?: boolean };
    try {
      return { social: social.updatePoll(body.poll ?? req.body, Boolean(body.resetVotes)) };
    } catch (err) {
      return reply.code(400).send({
        error: err instanceof Error ? err.message : "Invalid poll payload"
      });
    }
  });

  app.post("/api/v1/social/poll/vote", async (req, reply) => {
    const guard = requireCapability(req, reply, "preview");
    if (!guard.ok) return;
    const parsed = z.object({ optionId: z.string().min(1) }).safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: "optionId required" });
    return { social: social.castManualVote(parsed.data.optionId) };
  });

  app.put("/api/v1/social/viewers", async (req, reply) => {
    const guard = requireCapability(req, reply, "preview");
    if (!guard.ok) return;
    const parsed = z
      .object({
        showOnScreen: z.boolean().optional(),
        facebookViewers: z.number().int().min(0).optional(),
        youtubeViewers: z.number().int().min(0).optional()
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    return { social: social.updateViewers(parsed.data) };
  });

  app.put("/api/v1/social/connectors", async (req, reply) => {
    const guard = requireCapability(req, reply, "obs");
    if (!guard.ok) return;
    const next = social.updateConnectors(req.body as Partial<typeof social extends never ? never : Record<string, never>>);
    return { social: next };
  });

  // --- Phase 3: Audio Ducking & A/V Sync Offset (F-PROD-09) ---

  app.post("/api/v1/obs/sync-offset", async (req, reply) => {
    const guard = requireCapability(req, reply, "obs");
    if (!guard.ok) return;
    const parsed = z
      .object({
        sourceName: z.string().min(1),
        offsetMs: z.number().min(-950).max(2000)
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    try {
      await obsBridge.setInputAudioSyncOffset(parsed.data.sourceName, parsed.data.offsetMs);
      engine.recordExternalAudit(
        guard.actor,
        "obs:av_sync",
        `Set A/V sync offset ${parsed.data.offsetMs}ms on "${parsed.data.sourceName}"`
      );
      return { ok: true, ...parsed.data };
    } catch (err) {
      return reply.code(400).send({
        error: err instanceof Error ? err.message : "Failed to set A/V sync offset"
      });
    }
  });

  app.post("/api/v1/obs/audio-duck", async (req, reply) => {
    const guard = requireCapability(req, reply, "sfx");
    if (!guard.ok) return;
    const parsed = z
      .object({
        targetInputName: z.string().min(1),
        duckVolumeMul: z.number().min(0.05).max(1).default(0.25),
        durationMs: z.number().int().min(1000).max(60000).default(6000)
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    try {
      const result = await obsBridge.triggerAudioDuck(parsed.data);
      engine.recordExternalAudit(
        guard.actor,
        "obs:audio_duck",
        `Ducked "${parsed.data.targetInputName}" to ${Math.round(parsed.data.duckVolumeMul * 100)}%`
      );
      return { ok: true, ...result };
    } catch (err) {
      return reply.code(400).send({
        error: err instanceof Error ? err.message : "Audio ducking failed"
      });
    }
  });

  // --- OBS Bridge Endpoints (Including HW Encoder Detector & 1-Click Audio Preset) ---

  app.get("/api/v1/obs/status", async () => {
    return {
      telemetry: obsBridge.getLatestTelemetry(),
      candidates: getObsConfigCandidates(),
      encoders: detectHardwareEncoders(process.platform)
    };
  });

  app.get("/api/v1/obs/encoders", async () => {
    return detectHardwareEncoders(process.platform);
  });

  app.post("/api/v1/obs/connect", async (req, reply) => {
    const guard = requireCapability(req, reply, "obs");
    if (!guard.ok) return;
    const parsed = ObsConnectionConfigSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: parsed.error.message });
    }
    try {
      const telemetry = await obsBridge.connect(parsed.data);
      db.db
        .prepare(
          "INSERT OR REPLACE INTO obs_settings (id, host, port, password, updated_at) VALUES (1, ?, ?, ?, ?)"
        )
        .run(parsed.data.host, parsed.data.port, parsed.data.password, Date.now());
      return { telemetry };
    } catch (err) {
      return reply.code(502).send({
        error: err instanceof Error ? err.message : "Could not connect to OBS WebSocket",
        telemetry: obsBridge.getLatestTelemetry()
      });
    }
  });

  app.post("/api/v1/obs/disconnect", async (req, reply) => {
    const guard = requireCapability(req, reply, "obs");
    if (!guard.ok) return;
    await obsBridge.disconnect();
    return { telemetry: obsBridge.getLatestTelemetry() };
  });

  app.post("/api/v1/obs/auto-setup", async (req, reply) => {
    const guard = requireCapability(req, reply, "obs");
    if (!guard.ok) return;
    const body = z
      .object({
        aspectRatio: AspectRatioSchema.default("16x9"),
        fpsMode: FpsModeSchema.default(60),
        dualCanvas: z.boolean().default(false)
      })
      .parse(req.body ?? {});

    const serverBaseUrl = `http://127.0.0.1:${port}`;
    try {
      const result = await obsBridge.autoSetupScenes({
        serverBaseUrl,
        aspectRatio: body.aspectRatio,
        fpsMode: body.fpsMode,
        dualCanvas: body.dualCanvas,
        overlayToken: auth.getOverlayToken()
      });
      return { ok: true, ...result };
    } catch (err) {
      return reply.code(400).send({
        error: err instanceof Error ? err.message : "OBS auto-setup failed"
      });
    }
  });

  app.post("/api/v1/obs/audio-preset", async (req, reply) => {
    const guard = requireCapability(req, reply, "obs");
    if (!guard.ok) return;
    const parsed = z.object({ sourceName: z.string().min(1) }).safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "sourceName (OBS Mic input name) is required" });
    }
    try {
      const result = await obsBridge.applyBroadcastAudioPreset(parsed.data.sourceName);
      engine.recordExternalAudit(
        guard.actor,
        "obs:audio_preset",
        `Applied broadcast audio preset to "${parsed.data.sourceName}"`
      );
      return { ok: true, ...result };
    } catch (err) {
      return reply.code(400).send({
        error: err instanceof Error ? err.message : "Audio preset failed"
      });
    }
  });

  app.post("/api/v1/obs/switch-scene", async (req, reply) => {
    const guard = requireCapability(req, reply, "obs");
    if (!guard.ok) return;
    const parsed = z.object({ sceneName: z.string().min(1) }).safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "sceneName is required" });
    }
    try {
      await obsBridge.switchScene(parsed.data.sceneName);
      return { ok: true, telemetry: obsBridge.getLatestTelemetry() };
    } catch (err) {
      return reply.code(400).send({
        error: err instanceof Error ? err.message : "Failed to switch OBS scene"
      });
    }
  });

  app.post("/api/v1/obs/install-local-profile", async (req, reply) => {
    const guard = requireCapability(req, reply, "obs");
    if (!guard.ok) return;
    const body = z
      .object({
        aspectRatio: AspectRatioSchema.default("16x9"),
        fpsMode: FpsModeSchema.default(60)
      })
      .parse(req.body ?? {});

    const result = installObsBundleLocally({
      serverBaseUrl: `http://127.0.0.1:${port}`,
      aspectRatio: body.aspectRatio,
      fpsMode: body.fpsMode,
      targetPlatform: process.platform,
      overlayToken: auth.getOverlayToken()
    });
    return {
      ok: true,
      installedPaths: result.installedPaths,
      profileName: result.bundle.profileName,
      sceneCollectionName: result.bundle.sceneCollectionName,
      overlayUrl: result.bundle.overlayUrl,
      dockUrl: result.bundle.dockUrl
    };
  });

  app.get("/api/v1/obs/export-bundle", async (req) => {
    const query = z
      .object({
        aspectRatio: AspectRatioSchema.default("16x9"),
        fpsMode: z.coerce.number().pipe(FpsModeSchema).default(60),
        targetOs: z
          .enum(["win32", "linux"])
          .default(process.platform === "win32" ? "win32" : "linux")
      })
      .parse(req.query);

    const bundle = generateObsBundle({
      serverBaseUrl: `http://127.0.0.1:${port}`,
      aspectRatio: query.aspectRatio,
      fpsMode: query.fpsMode,
      targetPlatform: query.targetOs,
      overlayToken: auth.getOverlayToken()
    });
    return { bundle };
  });

  // --- Phase 6: System Performance, FPS Budget Mode, Safe Idle Auto-Updater & 1-Click Diagnostic ZIP ---

  app.get("/api/v1/system/health", async () => {
    const stateNow = engine.getState();
    const obsTelemetry = obsBridge.getLatestTelemetry();
    return {
      system: systemHealth.getSnapshot({
        fpsMode: stateNow.onAir.fpsMode,
        wsClientCount: wsClients.size
      }),
      updateStatus: updater.getStatus(obsTelemetry),
      obsTelemetry
    };
  });

  app.put("/api/v1/system/fps-mode", async (req, reply) => {
    const guard = requireCapability(req, reply, "live");
    if (!guard.ok) return;
    const parsed = z.object({ fpsMode: FpsModeSchema }).safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: "fpsMode must be 30 or 60" });

    const current = engine.getState();
    const nextPreview = structuredClone(current.preview);
    nextPreview.fpsMode = parsed.data.fpsMode;
    engine.replacePreview(nextPreview, guard.actor);
    const nextOnAir = structuredClone(current.onAir);
    nextOnAir.fpsMode = parsed.data.fpsMode;
    engine.replacePreview(nextOnAir, guard.actor);
    const liveState = engine.pushLive(guard.actor);
    // Restore original preview with updated fpsMode if preview differed
    engine.replacePreview(nextPreview, guard.actor);
    engine.recordExternalAudit(
      guard.actor,
      "system:fps_mode",
      `Switched render budget to ${parsed.data.fpsMode}fps (${parsed.data.fpsMode === 30 ? "Lite Mode" : "GPU Mode"})`
    );

    return {
      ok: true,
      fpsMode: parsed.data.fpsMode,
      state: engine.getState(),
      system: systemHealth.getSnapshot({
        fpsMode: liveState.onAir.fpsMode,
        wsClientCount: wsClients.size
      })
    };
  });

  app.get("/api/v1/system/update/status", async () => {
    return { updateStatus: updater.getStatus(obsBridge.getLatestTelemetry()) };
  });

  app.post("/api/v1/system/update/check", async (req, reply) => {
    const guard = requireCapability(req, reply, "obs");
    if (!guard.ok) return;
    const parsed = z
      .object({
        manifestUrl: z.string().max(300).optional(),
        overrideManifest: z
          .object({
            version: z.string().max(30),
            releaseDate: z.string().max(30).optional(),
            notes: z.string().max(400).optional(),
            windowsUrl: z.string().max(300).optional(),
            linuxDebUrl: z.string().max(300).optional(),
            linuxAppImageUrl: z.string().max(300).optional()
          })
          .optional()
      })
      .safeParse(req.body ?? {});
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    const status = await updater.checkForUpdates({
      telemetry: obsBridge.getLatestTelemetry(),
      manifestUrl: parsed.data.manifestUrl,
      overrideManifest: parsed.data.overrideManifest
    });
    return { updateStatus: status };
  });

  app.post("/api/v1/system/update/simulate-live-lock", async (req, reply) => {
    const guard = requireCapability(req, reply, "security");
    if (!guard.ok) return;
    const parsed = z.object({ active: z.boolean() }).safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: "active boolean required" });
    updater.setSimulatedLiveLock(parsed.data.active);
    return { updateStatus: updater.getStatus(obsBridge.getLatestTelemetry()) };
  });

  app.post("/api/v1/system/update/apply", async (req, reply) => {
    const guard = requireCapability(req, reply, "security");
    if (!guard.ok) return;
    const result = updater.attemptApplyUpdate(obsBridge.getLatestTelemetry());
    engine.recordExternalAudit(
      guard.actor,
      result.blockedByLive ? "update:blocked_on_air" : "update:ready_idle",
      result.message
    );
    if (result.blockedByLive) {
      return reply.code(409).send(result);
    }
    return result;
  });

  app.get("/api/v1/system/diagnostics.zip", async (req, reply) => {
    const guard = requireCapability(req, reply, "security");
    if (!guard.ok) return;

    const stateNow = engine.getState();
    const obsTelemetry = obsBridge.getLatestTelemetry();
    const sysSnap = systemHealth.getSnapshot({
      fpsMode: stateNow.onAir.fpsMode,
      wsClientCount: wsClients.size
    });
    const tokens = security.listTokens().map((t, idx) => ({
      id: `tok_${idx + 1}`,
      label: t.label,
      role: t.role,
      revoked: t.revokedAt !== null
    }));

    const bundle = generateDiagnosticZip({
      system: sysSnap,
      obsTelemetry,
      updateStatus: updater.getStatus(obsTelemetry),
      brands: engine.listBrands(),
      activeBrandId: engine.getActiveBrandId(),
      auditLogs: engine.listAuditLogs(200),
      production: production.getState(),
      tokenSummary: tokens,
      activeSessionsCount: security.listSessions().length
    });

    engine.recordExternalAudit(
      guard.actor,
      "system:diagnostics_zip",
      `Exported redacted diagnostic bundle ${bundle.filename} (${bundle.buffer.length} bytes)`
    );

    reply.header("Content-Type", "application/zip");
    reply.header("Content-Disposition", `attachment; filename="${bundle.filename}"`);
    return reply.send(bundle.buffer);
  });

  // --- Cross-Platform Dependency Health Checker & Safe 1-Click Installer ---

  const DependencyIdSchema = z.enum(["node", "ffmpeg", "obs", "cloudflared", "tailscale", "git"]);

  app.get("/api/v1/system/dependencies", async () => {
    return dependencies.scanAll();
  });

  app.post("/api/v1/system/dependencies/rescan", async () => {
    return dependencies.scanAll();
  });

  app.post("/api/v1/system/dependencies/:id/install", async (req, reply) => {
    const guard = requireCapability(req, reply, "security");
    if (!guard.ok) return;
    const parsedId = DependencyIdSchema.safeParse((req.params as { id: string }).id);
    if (!parsedId.success) {
      return reply.code(400).send({ error: "Unsupported dependency ID" });
    }
    const body = z
      .object({ dryRun: z.boolean().default(false) })
      .safeParse(req.body ?? {});
    const dryRun = body.success ? body.data.dryRun : false;
    const result = await dependencies.installDependency(parsedId.data as DependencyId, { dryRun });
    engine.recordExternalAudit(
      guard.actor,
      "system:dep_install",
      `Dependency "${parsedId.data}" install -> ${result.status} (${result.message.slice(0, 100)})`
    );
    return result;
  });

  // --- Phase 7: Real Multi-Platform Connect Hub, Active Dual-Canvas Relay, Unified Chat & Donation Alerts ---

  app.get("/api/v1/multiplatform", async () => {
    return {
      multiplatform: multiPlatform.getState(),
      catalog: STREAM_PLATFORM_CATALOG
    };
  });

  app.post("/api/v1/multiplatform/accounts", async (req, reply) => {
    const guard = requireCapability(req, reply, "obs");
    if (!guard.ok) return;
    const parsed = z
      .object({
        id: z.string().max(80).optional(),
        platform: StreamPlatformIdSchema,
        label: z.string().min(1).max(80),
        channelHandle: z.string().max(80).optional(),
        rtmpUrl: z.string().max(260).optional(),
        streamKey: z.string().max(260).optional(),
        apiToken: z.string().max(500).optional(),
        liveTargetId: z.string().max(160).optional(),
        canvas: z.enum(["16x9", "9x16"]).optional(),
        enabledForGoLive: z.boolean().optional(),
        chatEnabled: z.boolean().optional()
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    const res = multiPlatform.upsertAccount(parsed.data);
    engine.recordExternalAudit(
      guard.actor,
      "mp:account_upsert",
      `Saved ${res.account.platform} channel "${res.account.label}" (${res.account.canvas})`
    );
    return { account: res.account, multiplatform: res.state };
  });

  app.delete("/api/v1/multiplatform/accounts/:id", async (req, reply) => {
    const guard = requireCapability(req, reply, "obs");
    if (!guard.ok) return;
    const { id } = req.params as { id: string };
    return { multiplatform: multiPlatform.deleteAccount(id) };
  });

  app.put("/api/v1/multiplatform/broadcast", async (req, reply) => {
    const guard = requireCapability(req, reply, "obs");
    if (!guard.ok) return;
    const parsed = z
      .object({
        title: z.string().max(140).optional(),
        description: z.string().max(2000).optional(),
        category: z.string().max(60).optional(),
        privacy: z.enum(["public", "unlisted", "private"]).optional(),
        thumbnailUrl: z.string().max(300).optional(),
        relayInput16x9Url: z.string().max(260).optional(),
        relayInput9x16Url: z.string().max(260).optional()
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    return { multiplatform: multiPlatform.updateBroadcastMetadata(parsed.data) };
  });

  app.post("/api/v1/multiplatform/go-live", async (req, reply) => {
    const guard = requireCapability(req, reply, "live");
    if (!guard.ok) return;
    const parsed = z
      .object({ simulateOnly: z.boolean().default(false) })
      .safeParse(req.body ?? {});
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    const res = multiPlatform.startSimultaneousLive(parsed.data);
    engine.recordExternalAudit(
      guard.actor,
      "mp:go_live",
      `Multi-Platform Go Live (${res.startedCount} platforms, canvases=${res.canvasesActive.join(",") || "none"})`
    );
    return {
      startedCount: res.startedCount,
      canvasesActive: res.canvasesActive,
      note: res.note,
      multiplatform: res.state
    };
  });

  app.post("/api/v1/multiplatform/stop-live", async (req, reply) => {
    const guard = requireCapability(req, reply, "live");
    if (!guard.ok) return;
    const next = multiPlatform.stopSimultaneousLive();
    engine.recordExternalAudit(guard.actor, "mp:stop_live", "Stopped all Multi-Platform RTMP relays");
    return { multiplatform: next };
  });

  app.post("/api/v1/multiplatform/accounts/:id/chat/connect", async (req, reply) => {
    const guard = requireCapability(req, reply, "obs");
    if (!guard.ok) return;
    const { id } = req.params as { id: string };
    const res = multiPlatform.connectAccountChat(id);
    return { ok: res.ok, message: res.message, multiplatform: res.state };
  });

  app.post("/api/v1/multiplatform/accounts/:id/chat/disconnect", async (req, reply) => {
    const guard = requireCapability(req, reply, "obs");
    if (!guard.ok) return;
    const { id } = req.params as { id: string };
    return { multiplatform: multiPlatform.disconnectAccountChat(id) };
  });

  app.put("/api/v1/multiplatform/moderation", async (req, reply) => {
    const guard = requireCapability(req, reply, "preview");
    if (!guard.ok) return;
    const parsed = z
      .object({
        enabled: z.boolean().optional(),
        blockUrls: z.boolean().optional(),
        blockRepeatedSpam: z.boolean().optional(),
        maxMessageLength: z.number().int().min(40).max(500).optional(),
        blockedWords: z.array(z.string().max(60)).optional(),
        blockedAuthors: z.array(z.string().max(80)).optional()
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    return { multiplatform: multiPlatform.updateModerationConfig(parsed.data) };
  });

  app.post("/api/v1/multiplatform/chat/ingest", async (req, reply) => {
    const guard = requireCapability(req, reply, "preview");
    if (!guard.ok) return;
    const parsed = z
      .object({
        platform: StreamPlatformIdSchema.default("facebook"),
        accountId: z.string().max(80).optional(),
        authorName: z.string().min(1).max(80),
        authorBadge: z.string().max(40).optional(),
        message: z.string().min(1).max(360)
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    const res = multiPlatform.ingestUnifiedChat(parsed.data);
    return { message: res.message, quarantined: res.quarantined, multiplatform: res.state };
  });

  app.post("/api/v1/multiplatform/quarantine/:id/resolve", async (req, reply) => {
    const guard = requireCapability(req, reply, "preview");
    if (!guard.ok) return;
    const { id } = req.params as { id: string };
    const parsed = z
      .object({ action: z.enum(["approve", "reject", "ban_author"]) })
      .safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: "Invalid quarantine action" });
    return { multiplatform: multiPlatform.resolveQuarantine(id, parsed.data.action) };
  });

  app.post("/api/v1/multiplatform/chat/reply", async (req, reply) => {
    const guard = requireCapability(req, reply, "preview");
    if (!guard.ok) return;
    const parsed = z
      .object({
        text: z.string().min(1).max(300),
        platforms: z.array(StreamPlatformIdSchema).optional()
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    return { multiplatform: multiPlatform.sendCrossPostReply(parsed.data) };
  });

  app.post("/api/v1/multiplatform/chat/:id/pin-on-air", async (req, reply) => {
    const guard = requireCapability(req, reply, "live");
    if (!guard.ok) return;
    const { id } = req.params as { id: string };
    const msg = multiPlatform.getState().chatInbox.find((c) => c.id === id);
    if (!msg) return reply.code(404).send({ error: "Chat message not found in clean inbox" });
    const mappedPlat =
      msg.platform === "facebook"
        ? "facebook"
        : msg.platform === "youtube"
          ? "youtube"
          : "manual";
    const updated = social.ingestComment({
      platform: mappedPlat,
      authorName: `${msg.authorName} (${msg.platform.toUpperCase()})`,
      message: msg.message
    });
    const latestId = updated.comments[0]?.id;
    const pinned = latestId ? social.pinComment(latestId) : updated;
    return { social: pinned };
  });

  app.put("/api/v1/multiplatform/alerts/settings", async (req, reply) => {
    const guard = requireCapability(req, reply, "preview");
    if (!guard.ok) return;
    const parsed = z
      .object({
        enabled: z.boolean().optional(),
        durationSeconds: z.number().int().min(3).max(30).optional(),
        minAmountThreshold: z.number().min(0).optional(),
        playSfxChime: z.boolean().optional()
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    return { multiplatform: multiPlatform.updateAlertSettings(parsed.data) };
  });

  app.post("/api/v1/multiplatform/alerts/trigger", async (req, reply) => {
    const guard = requireCapability(req, reply, "live");
    if (!guard.ok) return;
    const parsed = z
      .object({
        kind: DonationAlertKindSchema,
        platform: StreamPlatformIdSchema.optional(),
        senderName: z.string().min(1).max(80),
        amountDisplay: z.string().min(1).max(40),
        amountNumeric: z.number().min(0).optional(),
        currency: z.string().max(16).optional(),
        message: z.string().max(240).optional()
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    const res = multiPlatform.triggerDonationAlert(parsed.data);
    if (res.triggered && res.alert) {
      engine.recordExternalAudit(
        guard.actor,
        "mp:donation_alert",
        `${res.alert.kind}: ${res.alert.senderName} (${res.alert.amountDisplay})`
      );
    }
    return { triggered: res.triggered, alert: res.alert, multiplatform: res.state };
  });

  app.post("/api/v1/multiplatform/alerts/dismiss", async (req, reply) => {
    const guard = requireCapability(req, reply, "live");
    if (!guard.ok) return;
    return { multiplatform: multiPlatform.dismissActiveAlert() };
  });

  // --- Phase 8: AI Auto-Director, News Script/SEO Generator, Offline Whisper + Translation, Viral Bangla Reels, MoJo Bot & 1-Click Tunnel ---

  app.get("/api/v1/aidirector", async () => {
    aiDirector.refreshTunnelBinaries();
    return { aidirector: aiDirector.getState() };
  });

  app.put("/api/v1/aidirector/director", async (req, reply) => {
    const guard = requireCapability(req, reply, "studio");
    if (!guard.ok) return;
    const parsed = z
      .object({
        enabled: z.boolean().optional(),
        cooldownSeconds: z.number().int().min(1).max(30).optional(),
        switchObsScenes: z.boolean().optional(),
        switchGuestSpotlight: z.boolean().optional(),
        speakerSceneMap: z.record(z.string(), z.string()).optional()
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    return { aidirector: aiDirector.updateDirectorConfig(parsed.data) };
  });

  app.post("/api/v1/aidirector/director/simulate-speaker", async (req, reply) => {
    const guard = requireCapability(req, reply, "studio");
    if (!guard.ok) return;
    const parsed = z
      .object({
        peerId: z.string().min(1).max(64),
        peerName: z.string().min(1).max(80),
        forceNow: z.boolean().default(true)
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    const res = aiDirector.evaluateSpeakerSwitch({
      peerId: parsed.data.peerId,
      peerName: parsed.data.peerName,
      speaking: true,
      forceNow: parsed.data.forceNow
    });
    if (res.switched && res.targetSpotlightPeerId) {
      studioRoom.updateConfig({ spotlightPeerId: res.targetSpotlightPeerId });
    }
    if (res.switched && res.targetObsScene && obsBridge.getLatestTelemetry().connected) {
      void obsBridge.switchScene(res.targetObsScene).catch(() => {});
    }
    return { ...res, aidirector: res.state };
  });

  app.post("/api/v1/aidirector/news/generate", async (req, reply) => {
    const guard = requireCapability(req, reply, "preview");
    if (!guard.ok) return;
    const parsed = z
      .object({
        rawText: z.string().max(4000).default(""),
        sourceUrl: z.string().max(400).optional(),
        provider: z.enum(["offline_heuristic", "ollama_local", "openai_compatible"]).optional(),
        endpointUrl: z.string().max(240).optional(),
        modelName: z.string().max(80).optional()
      })
      .safeParse(req.body ?? {});
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    const next = await aiDirector.generateNewsPackage(parsed.data);
    engine.recordExternalAudit(
      guard.actor,
      "ai:news_generate",
      `Generated TV headline, ${next.newsDraft.tickers.length} tickers & teleprompter script`
    );
    return { aidirector: next };
  });

  app.post("/api/v1/aidirector/news/apply", async (req, reply) => {
    const guard = requireCapability(req, reply, "preview");
    if (!guard.ok) return;
    const draft = aiDirector.getState().newsDraft;
    if (!draft.headline) {
      return reply.code(400).send({ error: "প্রথমে AI নিউজ ড্রাফট জেনারেট করুন" });
    }
    const nextPreview = structuredClone(engine.getState().preview);
    nextPreview.lowerThird.visible = true;
    nextPreview.lowerThird.headline = draft.headline;
    nextPreview.lowerThird.subheadline = draft.subheadline;
    nextPreview.ticker.visible = true;
    const aiTickerItems = draft.tickers.map((text, i) => ({
      id: `${EASYOBS_META.obsIdPrefix}ai_tk_${Date.now()}_${i}`,
      text,
      source: "AI ডেস্ক",
      enabled: true
    }));
    nextPreview.ticker.items = [...aiTickerItems, ...nextPreview.ticker.items].slice(0, 25);
    const updatedState = await engine.replacePreview(nextPreview, guard.actor);
    const updatedProd = production.updateTeleprompter({ script: draft.teleprompterScript });
    return { ok: true, state: updatedState, production: updatedProd };
  });

  app.put("/api/v1/aidirector/whisper", async (req, reply) => {
    const guard = requireCapability(req, reply, "preview");
    if (!guard.ok) return;
    const parsed = z
      .object({
        whisperServerUrl: z.string().max(240).optional(),
        bilingualEnabled: z.boolean().optional(),
        sourceLang: z.enum(["bn", "en"]).optional(),
        targetLang: z.enum(["en", "bn"]).optional(),
        translationProvider: z.enum(["offline_glossary", "libretranslate", "ollama_local"]).optional(),
        translationEndpointUrl: z.string().max(240).optional()
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    return { aidirector: aiDirector.updateWhisperConfig(parsed.data) };
  });

  app.post("/api/v1/aidirector/whisper/check", async () => {
    const res = await aiDirector.checkWhisperServerHealth();
    return { online: res.online, aidirector: res.state };
  });

  app.post("/api/v1/aidirector/whisper/bilingual-push", async (req, reply) => {
    const guard = requireCapability(req, reply, "preview");
    if (!guard.ok) return;
    const parsed = z.object({ text: z.string().min(1).max(360) }).safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    production.updateCaptionsConfig({ enabled: true });
    const nextProd = production.pushCaptionText({ text: parsed.data.text, isFinal: true });
    aiDirector.updateWhisperConfig({ bilingualEnabled: true });
    const tr = await aiDirector.translateCaptionLive(parsed.data.text);
    return { translated: tr.translated, production: nextProd, aidirector: tr.state };
  });

  app.post("/api/v1/aidirector/viral-reel", async (req, reply) => {
    const guard = requireCapability(req, reply, "preview");
    if (!guard.ok) return;
    const parsed = z
      .object({
        reason: z.string().max(140).optional(),
        captionText: z.string().min(1).max(120),
        intensityScore: z.number().int().min(1).max(100).default(95),
        durationSec: z.number().int().min(2).max(60).default(4),
        cropMode: z.enum(["center_crop", "blur_pad"]).default("center_crop"),
        autoRender: z.boolean().default(true)
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    const res = await aiDirector.createViralCaptionedReel(parsed.data);
    engine.recordExternalAudit(
      guard.actor,
      "ai:viral_reel",
      `Captioned 9:16 Viral Reel "${res.event.captionText}" (${res.event.status})`
    );
    return { event: res.event, aidirector: res.state };
  });

  app.put("/api/v1/mojo/config", async (req, reply) => {
    const guard = requireCapability(req, reply, "obs");
    if (!guard.ok) return;
    const parsed = z
      .object({
        telegramBotToken: z.string().max(240).optional(),
        telegramEnabled: z.boolean().optional(),
        whatsappWebhookEnabled: z.boolean().optional()
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    return { aidirector: aiDirector.saveMojoBotConfig(parsed.data) };
  });

  const handleMojoIngest = async (req: FastifyRequest, reply: FastifyReply) => {
    const guard = requireCapability(req, reply, "preview");
    if (!guard.ok) return;
    const parsed = z
      .object({
        source: z.enum(["telegram", "whatsapp", "web_mojo"]).default("telegram"),
        reporterName: z.string().min(1).max(80),
        location: z.string().max(60).optional(),
        text: z.string().min(1).max(1200),
        mediaUrl: z.string().max(400).optional(),
        mediaType: z.enum(["none", "image", "video"]).optional()
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    const res = aiDirector.ingestMojoSubmission(parsed.data);
    return { submission: res.submission, aidirector: res.state };
  };
  app.post("/api/v1/mojo/submit", handleMojoIngest);
  app.post("/api/v1/mojo/webhook", handleMojoIngest);

  app.post("/api/v1/mojo/submissions/:id/approve", async (req, reply) => {
    const guard = requireCapability(req, reply, "live");
    if (!guard.ok) return;
    const { id } = req.params as { id: string };
    const parsed = z
      .object({
        target: z.enum(["ticker", "lower_third", "pip", "reject"]),
        pushLiveNow: z.boolean().default(false)
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });

    const sub = aiDirector.getState().mojo.submissions.find((s) => s.id === id);
    if (!sub) return reply.code(404).send({ error: "MoJo submission not found" });

    if (parsed.data.target === "reject") {
      const res = aiDirector.markMojoSubmissionStatus(id, "rejected");
      return { aidirector: res.state, state: engine.getState() };
    }

    const nextPreview = structuredClone(engine.getState().preview);
    const statusMap = {
      ticker: "approved_ticker",
      lower_third: "approved_lower_third",
      pip: "approved_pip"
    } as const;

    if (parsed.data.target === "ticker") {
      nextPreview.ticker.visible = true;
      nextPreview.ticker.items = [
        {
          id: `${EASYOBS_META.obsIdPrefix}mojo_tk_${Date.now()}`,
          text: sub.text.slice(0, 180),
          source: sub.location || sub.reporterName,
          enabled: true
        },
        ...nextPreview.ticker.items
      ].slice(0, 25);
    } else if (parsed.data.target === "lower_third") {
      nextPreview.lowerThird.visible = true;
      nextPreview.lowerThird.headline = sub.text.slice(0, 120);
      nextPreview.lowerThird.reporterName = sub.reporterName;
      nextPreview.lowerThird.reporterRole = sub.location || `${sub.source.toUpperCase()} MoJo`;
    } else if (parsed.data.target === "pip") {
      nextPreview.infoCard.mode = sub.mediaUrl ? "pip" : "quote";
      nextPreview.infoCard.title = `ফিল্ড রিপোর্ট · ${sub.location || sub.reporterName}`;
      nextPreview.infoCard.quoteText = sub.text.slice(0, 220);
      nextPreview.infoCard.quoteAuthor = sub.reporterName;
      if (sub.mediaUrl) {
        nextPreview.infoCard.mediaUrl = sub.mediaUrl;
        nextPreview.infoCard.mediaType = sub.mediaType === "video" ? "video" : "image";
      }
    }

    await engine.replacePreview(nextPreview, guard.actor);
    const finalState = parsed.data.pushLiveNow
      ? engine.pushLive(guard.actor)
      : engine.getState();
    const res = aiDirector.markMojoSubmissionStatus(id, statusMap[parsed.data.target]);
    engine.recordExternalAudit(
      guard.actor,
      "mojo:approve",
      `Approved MoJo report from "${sub.reporterName}" -> ${parsed.data.target} (live=${parsed.data.pushLiveNow})`
    );
    return { aidirector: res.state, state: finalState };
  });

  app.post("/api/v1/tunnel/start", async (req, reply) => {
    const guard = requireCapability(req, reply, "security");
    if (!guard.ok) return;
    const parsed = z
      .object({ provider: z.enum(["cloudflare", "tailscale"]).default("cloudflare") })
      .safeParse(req.body ?? {});
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    const res = aiDirector.startPublicTunnel(parsed.data.provider);
    return { started: res.started, message: res.message, aidirector: res.state };
  });

  app.post("/api/v1/tunnel/stop", async (req, reply) => {
    const guard = requireCapability(req, reply, "security");
    if (!guard.ok) return;
    return { aidirector: aiDirector.stopPublicTunnel() };
  });

  // --- Phase 9 (`v2.0.0`): Election/Market Data Overlays, 64-District Weather/Prayer, Sheets CSV Sync, Logo Stinger, 24/7 Playout, WebMIDI/Stream Deck & Full Studio Backup ---

  app.get("/api/v1/tvdata", async () => {
    return {
      tvdata: tvData.getState(),
      districts: BANGLADESH_64_DISTRICTS
    };
  });

  app.put("/api/v1/tvdata/overlay", async (req, reply) => {
    const guard = requireCapability(req, reply, "live");
    if (!guard.ok) return;
    const parsed = z
      .object({
        enabled: z.boolean().optional(),
        mode: z.enum(["election_tally", "bar_chart", "market_board"]).optional(),
        title: z.string().max(100).optional(),
        subtitle: z.string().max(120).optional(),
        totalSeats: z.number().int().min(1).max(1000).optional()
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    return { tvdata: tvData.updateDataOverlay(parsed.data) };
  });

  app.post("/api/v1/tvdata/election/seat", async (req, reply) => {
    const guard = requireCapability(req, reply, "live");
    if (!guard.ok) return;
    const parsed = z
      .object({
        partyId: z.string().min(1),
        deltaSeats: z.number().int().min(-50).max(50).default(1),
        deltaLeading: z.number().int().min(-50).max(50).default(0)
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    return {
      tvdata: tvData.adjustPartySeats(
        parsed.data.partyId,
        parsed.data.deltaSeats,
        parsed.data.deltaLeading
      )
    };
  });

  app.post("/api/v1/tvdata/weather-prayer/sync", async (req, reply) => {
    const guard = requireCapability(req, reply, "preview");
    if (!guard.ok) return;
    const parsed = z
      .object({
        districtId: z.string().max(40).optional(),
        showPrayerBadgeOnAir: z.boolean().optional(),
        showMarketStripOnAir: z.boolean().optional(),
        fetchLiveWeather: z.boolean().default(true),
        applyToTopBar: z.boolean().default(false)
      })
      .safeParse(req.body ?? {});
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    const res = await tvData.syncDistrictWeatherAndPrayer(parsed.data);
    let updatedBroadcast = engine.getState();
    if (parsed.data.applyToTopBar) {
      const nextPrev = structuredClone(updatedBroadcast.preview);
      nextPrev.clockWeather.locationText = res.state.weatherPrayer.districtNameBn;
      if (res.state.weatherPrayer.temperatureC !== null) {
        nextPrev.clockWeather.weatherText = `${res.state.weatherPrayer.temperatureC}°সে · ${res.state.weatherPrayer.weatherConditionBn}`;
      }
      updatedBroadcast = await engine.replacePreview(nextPrev, guard.actor);
    }
    return { weatherFetched: res.weatherFetched, tvdata: res.state, state: updatedBroadcast };
  });

  app.post("/api/v1/tvdata/sheets/sync", async (req, reply) => {
    const guard = requireCapability(req, reply, "preview");
    if (!guard.ok) return;
    const parsed = z
      .object({
        csvUrl: z.string().max(400).optional(),
        csvText: z.string().max(50_000).optional(),
        target: z.enum(["election", "market", "ticker"]).default("election")
      })
      .safeParse(req.body ?? {});
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    try {
      const res = await tvData.syncFromCsv(parsed.data);
      let updatedBroadcast = engine.getState();
      if (parsed.data.target === "ticker" && res.tickerRows.length > 0) {
        const nextPrev = structuredClone(updatedBroadcast.preview);
        const items = res.tickerRows.map((r, i) => ({
          id: `${EASYOBS_META.obsIdPrefix}csv_tk_${Date.now()}_${i}`,
          text: r.text,
          source: r.source,
          enabled: true
        }));
        nextPrev.ticker.items = [...items, ...nextPrev.ticker.items].slice(0, 30);
        updatedBroadcast = await engine.replacePreview(nextPrev, guard.actor);
      }
      return { rowsSynced: res.rowsSynced, tvdata: res.state, state: updatedBroadcast };
    } catch (err) {
      return reply.code(400).send({
        error: err instanceof Error ? err.message : "CSV sync failed"
      });
    }
  });

  app.post("/api/v1/tvdata/stingers/generate", async (req, reply) => {
    const guard = requireCapability(req, reply, "preview");
    if (!guard.ok) return;
    const currentBrand = engine.getState().preview.branding;
    const parsed = z
      .object({
        label: z.string().max(80).optional(),
        channelName: z.string().max(60).default(currentBrand.channelName),
        primaryColor: z.string().max(20).default(currentBrand.primaryColor),
        accentColor: z.string().max(20).default(currentBrand.accentColor)
      })
      .safeParse(req.body ?? {});
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    try {
      const res = await tvData.createBrandedStinger(parsed.data);
      engine.recordExternalAudit(
        guard.actor,
        "tv:stinger_generate",
        `Generated transparent WebM stinger ${res.stinger.filename}`
      );
      return { stinger: res.stinger, tvdata: res.state };
    } catch (err) {
      return reply.code(400).send({
        error: err instanceof Error ? err.message : "Stinger generation failed"
      });
    }
  });

  app.post("/api/v1/tvdata/playout/items", async (req, reply) => {
    const guard = requireCapability(req, reply, "obs");
    if (!guard.ok) return;
    const parsed = z
      .object({
        title: z.string().min(1).max(100),
        mediaPath: z.string().min(1).max(300),
        durationSec: z.number().int().min(5).max(14400).default(300),
        kind: z.enum(["bulletin", "program", "ad", "bumper"]).default("bulletin")
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    return { tvdata: tvData.addPlayoutItem(parsed.data) };
  });

  app.delete("/api/v1/tvdata/playout/items/:id", async (req, reply) => {
    const guard = requireCapability(req, reply, "obs");
    if (!guard.ok) return;
    const { id } = req.params as { id: string };
    return { tvdata: tvData.removePlayoutItem(id) };
  });

  app.post("/api/v1/tvdata/playout/control", async (req, reply) => {
    const guard = requireCapability(req, reply, "obs");
    if (!guard.ok) return;
    const parsed = z
      .object({ action: z.enum(["start", "stop", "next"]) })
      .safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: "Invalid playout action" });
    const next =
      parsed.data.action === "start"
        ? tvData.startPlayout()
        : parsed.data.action === "stop"
          ? tvData.stopPlayout()
          : tvData.nextPlayoutItem();
    return { tvdata: next };
  });

  app.put("/api/v1/hardware/midi-mappings", async (req, reply) => {
    const guard = requireCapability(req, reply, "obs");
    if (!guard.ok) return;
    const parsed = z.object({ mappings: z.array(MidiMappingSchema) }).safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    return { tvdata: tvData.updateMidiMappings(parsed.data.mappings) };
  });

  app.post("/api/v1/hardware/trigger/:action", async (req, reply) => {
    const guard = requireCapability(req, reply, "live");
    if (!guard.ok) return;
    const parsedAction = HardwareActionIdSchema.safeParse(
      (req.params as { action: string }).action
    );
    if (!parsedAction.success) return reply.code(400).send({ error: "Unknown hardware action" });

    const act = parsedAction.data;
    let detail: string = act;
    if (act === "push_live") {
      engine.pushLive(guard.actor);
    } else if (act === "undo") {
      engine.undoLive(guard.actor);
    } else if (act === "panic_hide") {
      const curr = engine.getState().panicMode;
      engine.setPanicMode(curr === "hide_all" ? "none" : "hide_all", { actor: guard.actor });
    } else if (act === "toggle_breaking") {
      const nextPrev = structuredClone(engine.getState().preview);
      nextPrev.badges.breakingEnabled = !nextPrev.badges.breakingEnabled;
      await engine.replacePreview(nextPrev, guard.actor);
      engine.pushLive(guard.actor);
    } else if (act === "toggle_lband") {
      const nextPrev = structuredClone(engine.getState().preview);
      nextPrev.ads.lband.enabled = !nextPrev.ads.lband.enabled;
      await engine.replacePreview(nextPrev, guard.actor);
      engine.pushLive(guard.actor);
    } else if (act.startsWith("cam_")) {
      const slot = Number(act.slice(4));
      studioRoom.updateConfig({ activeProgramCameraSlot: slot });
      detail = `Switched Program to Camera Slot #${slot}`;
    } else if (act === "sfx_breaking") {
      broadcastMessage({
        type: "sfx:play",
        sfx: {
          clipId: "hw_breaking_sting",
          name: "Hardware Breaking Sting",
          kind: "builtin",
          builtinPreset: "breaking_sting",
          url: "",
          volume: 0.9,
          triggeredAt: Date.now()
        }
      });
    }
    engine.recordExternalAudit(guard.actor, "hardware:trigger", `MIDI/StreamDeck executed ${detail}`);
    return { ok: true, action: act, state: engine.getState(), room: studioRoom.getRoom() };
  });

  app.put("/api/v1/backup/cloud-folder", async (req, reply) => {
    const guard = requireCapability(req, reply, "security");
    if (!guard.ok) return;
    const parsed = z.object({ folderPath: z.string().max(300) }).safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.message });
    return { tvdata: tvData.setCloudSyncFolder(parsed.data.folderPath) };
  });

  app.get("/api/v1/backup/full.zip", async (req, reply) => {
    const guard = requireCapability(req, reply, "security");
    if (!guard.ok) return;
    const snap = tvData.createFullStudioBackupZip();
    engine.recordExternalAudit(
      guard.actor,
      "backup:snapshot",
      `Created full Studio Backup ${snap.filename} (${snap.entryCount} files, ${snap.buffer.length} bytes)`
    );
    reply.header("Content-Type", "application/zip");
    reply.header("Content-Disposition", `attachment; filename="${snap.filename}"`);
    return reply.send(snap.buffer);
  });

  app.post("/api/v1/backup/verify", async (req, reply) => {
    const guard = requireCapability(req, reply, "security");
    if (!guard.ok) return;
    const file = await req.file();
    if (!file) return reply.code(400).send({ error: "Upload a .zip backup archive" });
    const buf = await file.toBuffer();
    const result = tvData.verifyBackupZip(buf);
    if (!result.valid) {
      return reply.code(400).send({ error: "Invalid easyOBS backup archive", ...result });
    }
    return { ok: true, ...result };
  });

  const close = async (): Promise<void> => {
    clearInterval(rssInterval);
    adService.dispose();
    sports.dispose();
    social.dispose();
    production.dispose();
    multiPlatform.dispose();
    aiDirector.dispose();
    tvData.dispose();
    systemHealth.dispose();
    await obsBridge.disconnect();
    await app.close();
    db.close();
  };

  return {
    app,
    db,
    engine,
    obsBridge,
    adService,
    rundown,
    soundboard,
    security,
    sports,
    social,
    studioRoom,
    production,
    multiPlatform,
    aiDirector,
    tvData,
    systemHealth,
    dependencies,
    updater,
    dataDir,
    close
  };
}
