import crypto from "node:crypto";
import {
  BackstageMessage,
  EASYOBS_META,
  GuestLayout,
  IsoRecordingEntry,
  ParticipantKind,
  StageStatus,
  StudioParticipant,
  StudioParticipantSchema,
  StudioRoomMode,
  StudioRoomState,
  StudioRoomStateSchema,
  WebRtcConfig,
  WebRtcConfigSchema,
  createDefaultStudioRoomState,
  sanitizeText
} from "@kawsar/shared";
import { EasyObsDatabase } from "../db/database.js";

export type StudioChangeListener = (room: StudioRoomState) => void;

export class StudioRoomService {
  private readonly db: EasyObsDatabase;
  private brandId: string;
  private room: StudioRoomState;
  private listeners = new Set<StudioChangeListener>();

  constructor(db: EasyObsDatabase, initialBrandId = "kawsar_easyobs_default_brand") {
    this.db = db;
    this.brandId = initialBrandId;
    this.room = this.loadOrInit(initialBrandId);
  }

  onChange(listener: StudioChangeListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getRoom(): StudioRoomState {
    return this.room;
  }

  switchBrand(brandId: string): StudioRoomState {
    this.brandId = brandId;
    this.room = this.loadOrInit(brandId);
    this.emit();
    return this.room;
  }

  updateConfig(params: {
    roomMode?: StudioRoomMode;
    title?: string;
    layout?: GuestLayout;
    spotlightPeerId?: string | null;
    activeProgramCameraSlot?: number;
    webrtcConfig?: Partial<WebRtcConfig>;
  }): StudioRoomState {
    const next = structuredClone(this.room);
    if (params.roomMode) next.roomMode = params.roomMode;
    if (params.title !== undefined) next.title = sanitizeText(params.title, 120);
    if (params.layout) next.layout = params.layout;
    if (params.spotlightPeerId !== undefined) next.spotlightPeerId = params.spotlightPeerId;
    if (params.activeProgramCameraSlot !== undefined) {
      next.activeProgramCameraSlot = Math.max(1, Math.min(8, Math.round(params.activeProgramCameraSlot)));
    }
    if (params.webrtcConfig) {
      next.webrtcConfig = WebRtcConfigSchema.parse({
        ...next.webrtcConfig,
        ...params.webrtcConfig
      });
    }
    next.revision = this.room.revision + 1;
    this.room = next;
    this.persist();
    this.emit();
    return this.room;
  }

  upsertParticipant(params: {
    peerId?: string;
    name: string;
    roleTitle?: string;
    location?: string;
    kind?: ParticipantKind;
    cameraSlot?: number | null;
    stageStatus?: StageStatus;
  }): { participant: StudioParticipant; room: StudioRoomState } {
    const peerId =
      params.peerId?.trim() ||
      `${EASYOBS_META.obsIdPrefix}peer_${crypto.randomBytes(5).toString("hex")}`;

    const next = structuredClone(this.room);
    const existingIdx = next.participants.findIndex((p) => p.peerId === peerId);

    // For mobile camera slots (1..8), replace any prior stale entry occupying the same slot
    if (params.kind === "camera" && params.cameraSlot) {
      next.participants = next.participants.filter(
        (p) => !(p.kind === "camera" && p.cameraSlot === params.cameraSlot && p.peerId !== peerId)
      );
    }

    const participant = StudioParticipantSchema.parse({
      peerId,
      name: params.name,
      roleTitle: params.roleTitle ?? "",
      location: params.location ?? "",
      kind: params.kind ?? "guest",
      cameraSlot: params.cameraSlot ?? null,
      stageStatus:
        params.stageStatus ?? (params.kind === "camera" ? "on_stage" : "green_room"),
      audioMuted: false,
      videoMuted: false,
      screenSharing: false,
      speaking: false,
      syncDelayMs: 0,
      isoRecording: false,
      joinedAt: Date.now()
    });

    if (existingIdx >= 0) {
      next.participants[existingIdx] = {
        ...next.participants[existingIdx]!,
        ...participant
      };
    } else {
      next.participants.push(participant);
    }

    next.revision = this.room.revision + 1;
    this.room = next;
    this.persist();
    this.emit();
    return { participant, room: this.room };
  }

  patchParticipant(
    peerId: string,
    patch: Partial<
      Pick<
        StudioParticipant,
        | "name"
        | "roleTitle"
        | "location"
        | "stageStatus"
        | "audioMuted"
        | "videoMuted"
        | "screenSharing"
        | "speaking"
        | "syncDelayMs"
        | "isoRecording"
      >
    >
  ): StudioRoomState | null {
    const idx = this.room.participants.findIndex((p) => p.peerId === peerId);
    if (idx < 0) return null;

    const next = structuredClone(this.room);
    const target = next.participants[idx]!;
    if (patch.name !== undefined) target.name = sanitizeText(patch.name, 80);
    if (patch.roleTitle !== undefined) target.roleTitle = sanitizeText(patch.roleTitle, 80);
    if (patch.location !== undefined) target.location = sanitizeText(patch.location, 60);
    if (patch.stageStatus !== undefined) target.stageStatus = patch.stageStatus;
    if (patch.audioMuted !== undefined) target.audioMuted = patch.audioMuted;
    if (patch.videoMuted !== undefined) target.videoMuted = patch.videoMuted;
    if (patch.screenSharing !== undefined) {
      target.screenSharing = patch.screenSharing;
      if (patch.screenSharing) {
        next.layout = "screen_focus";
        next.spotlightPeerId = peerId;
      }
    }
    if (patch.speaking !== undefined) {
      target.speaking = patch.speaking;
      if (patch.speaking && next.webrtcConfig.activeSpeakerAutoFocus && target.stageStatus === "on_stage") {
        next.spotlightPeerId = peerId;
      }
    }
    if (patch.syncDelayMs !== undefined) {
      target.syncDelayMs = Math.max(0, Math.min(2000, Math.round(patch.syncDelayMs)));
    }
    if (patch.isoRecording !== undefined) target.isoRecording = patch.isoRecording;

    next.revision = this.room.revision + 1;
    this.room = next;
    this.persist();
    this.emit();
    return this.room;
  }

  removeParticipant(peerId: string): StudioRoomState {
    const next = structuredClone(this.room);
    next.participants = next.participants.filter((p) => p.peerId !== peerId);
    if (next.spotlightPeerId === peerId) {
      next.spotlightPeerId = next.participants.find((p) => p.stageStatus === "on_stage")?.peerId ?? null;
    }
    next.revision = this.room.revision + 1;
    this.room = next;
    this.persist();
    this.emit();
    return this.room;
  }

  addBackstageMessage(params: {
    sender: string;
    senderRole?: string;
    targetPeerId?: string;
    text: string;
  }): StudioRoomState {
    const msg: BackstageMessage = {
      id: `${EASYOBS_META.obsIdPrefix}chat_${crypto.randomBytes(5).toString("hex")}`,
      sender: sanitizeText(params.sender, 60) || "Producer",
      senderRole: sanitizeText(params.senderRole ?? "producer", 30),
      targetPeerId: sanitizeText(params.targetPeerId ?? "all", 64) || "all",
      text: sanitizeText(params.text, 300),
      createdAt: Date.now()
    };
    if (!msg.text) return this.room;

    const next = structuredClone(this.room);
    next.backstageChat = [...next.backstageChat, msg].slice(-100);
    next.revision = this.room.revision + 1;
    this.room = next;
    this.persist();
    this.emit();
    return this.room;
  }

  recordIsoFile(entry: Omit<IsoRecordingEntry, "createdAt">): StudioRoomState {
    const full: IsoRecordingEntry = {
      ...entry,
      createdAt: Date.now()
    };
    this.db.db
      .prepare(
        "INSERT INTO iso_recordings (id, brand_id, room_id, peer_name, filename, url, size_bytes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
      )
      .run(
        full.id,
        this.brandId,
        this.room.roomId,
        full.peerName,
        full.filename,
        full.url,
        full.sizeBytes,
        full.createdAt
      );

    const next = structuredClone(this.room);
    next.isoRecordings = [full, ...next.isoRecordings].slice(0, 50);
    next.revision = this.room.revision + 1;
    this.room = next;
    this.persist();
    this.emit();
    return this.room;
  }

  private loadIsoRecordings(brandId: string): IsoRecordingEntry[] {
    const rows = this.db.db
      .prepare(
        "SELECT id, peer_name, filename, url, size_bytes, created_at FROM iso_recordings WHERE brand_id = ? ORDER BY created_at DESC LIMIT 50"
      )
      .all(brandId) as Array<{
      id: string;
      peer_name: string;
      filename: string;
      url: string;
      size_bytes: number;
      created_at: number;
    }>;

    return rows.map((r) => ({
      id: r.id,
      peerName: r.peer_name,
      filename: r.filename,
      url: r.url,
      sizeBytes: r.size_bytes,
      createdAt: r.created_at
    }));
  }

  private loadOrInit(brandId: string): StudioRoomState {
    const row = this.db.db
      .prepare("SELECT state_json FROM studio_rooms WHERE brand_id = ?")
      .get(brandId) as { state_json: string } | undefined;

    if (row?.state_json) {
      try {
        const parsed = StudioRoomStateSchema.parse(JSON.parse(row.state_json));
        return {
          ...parsed,
          brandId,
          isoRecordings: this.loadIsoRecordings(brandId)
        };
      } catch {
        // Fallback cleanly
      }
    }
    const fresh = createDefaultStudioRoomState(brandId);
    this.room = fresh;
    this.persist();
    return fresh;
  }

  private persist(): void {
    this.db.db
      .prepare("INSERT OR REPLACE INTO studio_rooms (brand_id, state_json, updated_at) VALUES (?, ?, ?)")
      .run(this.brandId, JSON.stringify(this.room), Date.now());
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener(this.room);
    }
  }
}
