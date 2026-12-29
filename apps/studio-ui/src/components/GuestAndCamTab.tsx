import React, { useEffect, useState } from "react";
import {
  Camera,
  Copy,
  Disc,
  Download,
  MessageCircle,
  Mic,
  MicOff,
  Plus,
  QrCode,
  Radio,
  Server,
  Star,
  Trash2,
  UserCheck,
  UserMinus,
  Users
} from "lucide-react";
import { GuestLayout, StudioRoomMode, StudioRoomState } from "@kawsar/shared";
import { apiFetch } from "../api.js";

interface InviteQrInfo {
  roomId: string;
  guestUrl: string;
  localGuestUrl: string;
  camUrl: string;
  localCamUrl: string;
  camSlot: number;
  stageOverlayUrl: string;
  multicamOverlayUrl: string;
  guestQrDataUrl: string;
  camQrDataUrl: string;
}

interface Props {
  room: StudioRoomState;
  onRoomChanged: (next: StudioRoomState) => void;
  copyText: (text: string, label: string) => Promise<void>;
  notify: (msg: string) => void;
}

const LAYOUT_OPTIONS: Array<{ id: GuestLayout; label: string }> = [
  { id: "side_by_side", label: "পাশাপাশি (Side-by-Side)" },
  { id: "main_plus_side", label: "১ জন বড় + সাইড" },
  { id: "pip", label: "কর্নার PiP" },
  { id: "grid", label: "গ্রিড (সর্বোচ্চ ৮)" },
  { id: "solo", label: "সোলো (১ জন)" },
  { id: "screen_focus", label: "স্ক্রিন-শেয়ার ফোকাস" }
];

export function GuestAndCamTab({ room, onRoomChanged, copyText, notify }: Props) {
  const [monitorView, setMonitorView] = useState<"guest-stage" | "multicam">("guest-stage");
  const [camQrSlot, setCamQrSlot] = useState(1);
  const [invite, setInvite] = useState<InviteQrInfo | null>(null);
  const [chatText, setChatText] = useState("");
  const [chatTarget, setChatTarget] = useState("all");
  const [newGuestName, setNewGuestName] = useState("");
  const [newGuestRole, setNewGuestRole] = useState("");
  const [newGuestLoc, setNewGuestLoc] = useState("ঢাকা");
  const [turnUrl, setTurnUrl] = useState(room.webrtcConfig.iceServers[1]?.urls ?? "");
  const [turnUser, setTurnUser] = useState(room.webrtcConfig.iceServers[1]?.username ?? "");
  const [turnPass, setTurnPass] = useState(room.webrtcConfig.iceServers[1]?.credential ?? "");
  const [livekitUrl, setLivekitUrl] = useState(room.webrtcConfig.livekitUrl);

  useEffect(() => {
    void apiFetch(`/api/v1/studio/invite-qr?slot=${camQrSlot}`)
      .then((r) => r.json())
      .then((d) => setInvite(d as InviteQrInfo))
      .catch(() => {});
  }, [camQrSlot]);

  const updateConfig = async (patch: Record<string, unknown>, msg?: string) => {
    const res = await apiFetch("/api/v1/studio/room/config", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch)
    });
    if (res.ok) {
      onRoomChanged(((await res.json()) as { room: StudioRoomState }).room);
      if (msg) notify(msg);
    }
  };

  const patchPeer = async (peerId: string, patch: Record<string, unknown>, msg?: string) => {
    const res = await apiFetch(`/api/v1/studio/participants/${peerId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch)
    });
    if (res.ok) {
      onRoomChanged(((await res.json()) as { room: StudioRoomState }).room);
      if (msg) notify(msg);
    }
  };

  const guestPeers = room.participants.filter((p) => p.kind !== "camera");
  const camPeers = room.participants.filter((p) => p.kind === "camera");

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {/* Live Stage / Multi-Cam Program Monitor */}
      <div className="eo-monitor-card live">
        <div className="eo-monitor-header">
          <div className="eo-row">
            <span className="eo-pill live">
              <Radio size={12} />{" "}
              {monitorView === "guest-stage"
                ? `GUEST / PODCAST STAGE (${room.layout})`
                : `MULTI-CAM PROGRAM (CAM ${room.activeProgramCameraSlot})`}
            </span>
            <span className="eo-pill ok">
              On-Stage: {guestPeers.filter((p) => p.stageStatus === "on_stage").length} · Green Room:{" "}
              {guestPeers.filter((p) => p.stageStatus === "green_room").length}
            </span>
          </div>
          <div className="eo-row">
            <button
              className={`eo-btn ${monitorView === "guest-stage" ? "primary" : ""}`}
              onClick={() => setMonitorView("guest-stage")}
            >
              গেস্ট স্টেজ ভিউ
            </button>
            <button
              className={`eo-btn ${monitorView === "multicam" ? "primary" : ""}`}
              onClick={() => setMonitorView("multicam")}
            >
              মাল্টি-ক্যাম প্রোগ্রাম ভিউ
            </button>
          </div>
        </div>
        <div className="eo-monitor-frame" style={{ maxHeight: 360 }}>
          <iframe
            src={`/overlay/?view=${monitorView}&aspect=16x9&mode=live&bg=demo`}
            title="easyOBS Guest Stage Preview"
          />
        </div>
      </div>

      {/* Layout Switcher, Green Room & Producer Chat */}
      <div className="eo-grid-2">
        <div className="eo-card">
          <h3>
            <Users size={16} /> পডকাস্ট / গেস্ট লেআউট ও গ্রিন রুম কন্ট্রোল
          </h3>

          <div className="eo-row">
            {(
              [
                ["podcast", "পডকাস্ট (২ জন)"],
                ["guest_live", "গেস্ট লাইভ (৮+ জন)"],
                ["multicam", "মাল্টি-ক্যাম (৮টি)"]
              ] as Array<[StudioRoomMode, string]>
            ).map(([m, label]) => (
              <button
                key={m}
                className={`eo-btn ${room.roomMode === m ? "primary" : ""}`}
                onClick={() => void updateConfig({ roomMode: m })}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="eo-field">
            <label>অনুষ্ঠানের শিরোনাম (Stage Header)</label>
            <input
              className="eo-input"
              value={room.title}
              onChange={(e) => void updateConfig({ title: e.target.value })}
            />
          </div>

          <div>
            <label style={{ fontSize: 12, color: "#94a3b8" }}>ডায়নামিক লেআউট সুইচার:</label>
            <div className="eo-row" style={{ marginTop: 6 }}>
              {LAYOUT_OPTIONS.map((l) => (
                <button
                  key={l.id}
                  className={`eo-btn ${room.layout === l.id ? "primary" : ""}`}
                  onClick={() => void updateConfig({ layout: l.id }, `লেআউট: ${l.label}`)}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>

          {/* Add Studio Guest / Preview Slot */}
          <div className="eo-row" style={{ borderTop: "1px solid var(--border)", paddingTop: 10 }}>
            <input
              className="eo-input"
              style={{ flex: "1 1 130px" }}
              placeholder="অতিথির নাম"
              value={newGuestName}
              onChange={(e) => setNewGuestName(e.target.value)}
            />
            <input
              className="eo-input"
              style={{ flex: "1 1 120px" }}
              placeholder="পদবি"
              value={newGuestRole}
              onChange={(e) => setNewGuestRole(e.target.value)}
            />
            <input
              className="eo-input"
              style={{ width: 95 }}
              placeholder="লোকেশন"
              value={newGuestLoc}
              onChange={(e) => setNewGuestLoc(e.target.value)}
            />
            <button
              className="eo-btn primary"
              onClick={async () => {
                if (!newGuestName.trim()) return;
                const res = await apiFetch("/api/v1/studio/participants", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    name: newGuestName.trim(),
                    roleTitle: newGuestRole.trim(),
                    location: newGuestLoc.trim(),
                    kind: "guest",
                    stageStatus: "green_room"
                  })
                });
                if (res.ok) {
                  onRoomChanged(((await res.json()) as { room: StudioRoomState }).room);
                  setNewGuestName("");
                  setNewGuestRole("");
                  notify("অতিথি গ্রিন রুমে যুক্ত হয়েছেন");
                }
              }}
            >
              <Plus size={14} /> গ্রিন রুমে যোগ
            </button>
          </div>

          {/* Participant Roster (Green Room <-> On Stage) */}
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {guestPeers.map((p) => (
              <div key={p.peerId} className="eo-list-item">
                <span className={`eo-pill ${p.stageStatus === "on_stage" ? "live" : "warn"}`}>
                  {p.stageStatus === "on_stage" ? "ON STAGE" : "GREEN ROOM"}
                </span>
                <div style={{ flex: "1 1 150px" }}>
                  <strong>{p.name}</strong>
                  {p.roleTitle ? (
                    <span style={{ fontSize: 12, color: "#94a3b8" }}> · {p.roleTitle}</span>
                  ) : null}
                </div>
                <button
                  className={`eo-btn ${p.stageStatus === "on_stage" ? "" : "primary"}`}
                  onClick={() =>
                    void patchPeer(
                      p.peerId,
                      {
                        stageStatus: p.stageStatus === "on_stage" ? "green_room" : "on_stage"
                      },
                      p.stageStatus === "on_stage" ? "ব্যাকস্টেজে নেওয়া হয়েছে" : "পর্দায় আনা হয়েছে!"
                    )
                  }
                >
                  {p.stageStatus === "on_stage" ? (
                    <>
                      <UserMinus size={13} /> ব্যাকস্টেজ
                    </>
                  ) : (
                    <>
                      <UserCheck size={13} /> পর্দায় আনুন
                    </>
                  )}
                </button>
                <button
                  className={`eo-btn ${room.spotlightPeerId === p.peerId ? "primary" : ""}`}
                  aria-label="স্পটলাইট"
                  title="স্পটলাইট"
                  onClick={() => void updateConfig({ spotlightPeerId: p.peerId })}
                >
                  <Star size={13} />
                </button>
                <button
                  className={`eo-btn ${p.audioMuted ? "danger" : ""}`}
                  aria-label="মিউট টগল"
                  title="মিউট টগল"
                  onClick={() => void patchPeer(p.peerId, { audioMuted: !p.audioMuted })}
                >
                  {p.audioMuted ? <MicOff size={13} /> : <Mic size={13} />}
                </button>
                <button
                  className="eo-btn danger"
                  style={{ padding: "6px 8px" }}
                  aria-label="অতিথি সরান"
                  onClick={async () => {
                    const res = await apiFetch(`/api/v1/studio/participants/${p.peerId}`, {
                      method: "DELETE"
                    });
                    if (res.ok) onRoomChanged(((await res.json()) as { room: StudioRoomState }).room);
                  }}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Private Backstage Producer Chat / IFB */}
        <div className="eo-card">
          <h3>
            <MessageCircle size={16} /> ব্যাকস্টেজ প্রাইভেট প্রডিউসার চ্যাট / IFB (অন-এয়ারে যাবে না)
          </h3>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 6,
              maxHeight: 240,
              overflowY: "auto",
              padding: 8,
              borderRadius: 8,
              background: "#070b14",
              border: "1px solid var(--border)"
            }}
          >
            {room.backstageChat.map((m) => (
              <div key={m.id} className="eo-list-item" style={{ padding: "6px 8px" }}>
                <span className="eo-pill ok">{m.sender}</span>
                {m.targetPeerId !== "all" && <span className="eo-pill warn">DM</span>}
                <span style={{ flex: 1 }}>{m.text}</span>
                <span style={{ fontSize: 11, color: "#94a3b8" }}>
                  {new Date(m.createdAt).toLocaleTimeString()}
                </span>
              </div>
            ))}
          </div>

          <div className="eo-row">
            <select
              className="eo-select"
              style={{ width: 135 }}
              value={chatTarget}
              onChange={(e) => setChatTarget(e.target.value)}
            >
              <option value="all">সব অতিথি (All)</option>
              {guestPeers.map((p) => (
                <option key={p.peerId} value={p.peerId}>
                  শুধু: {p.name}
                </option>
              ))}
            </select>
            <input
              className="eo-input"
              style={{ flex: 1 }}
              placeholder="প্রাইভেট নির্দেশনা লিখুন (যেমন: ১০ সেকেন্ড পর লাইভে নিচ্ছি)..."
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
            />
            <button
              className="eo-btn primary"
              onClick={async () => {
                if (!chatText.trim()) return;
                const res = await apiFetch("/api/v1/studio/chat", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    sender: "প্রডিউসার",
                    senderRole: "producer",
                    targetPeerId: chatTarget,
                    text: chatText.trim()
                  })
                });
                if (res.ok) {
                  onRoomChanged(((await res.json()) as { room: StudioRoomState }).room);
                  setChatText("");
                }
              }}
            >
              পাঠান
            </button>
          </div>
        </div>
      </div>

      {/* 8-Camera Multi-Cam Switcher Grid (F-SPT-06) */}
      <div className="eo-card">
        <h3>
          <Camera size={16} /> মাল্টি-ক্যামেরা ইনজেস্ট ও প্রোগ্রাম সুইচার (সর্বোচ্চ ৮টি মোবাইল / HDMI ক্যামেরা)
        </h3>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(175px, 1fr))",
            gap: 10
          }}
        >
          {[1, 2, 3, 4, 5, 6, 7, 8].map((slot) => {
            const cam = camPeers.find((p) => p.cameraSlot === slot);
            const active = room.activeProgramCameraSlot === slot;
            return (
              <div
                key={slot}
                className="eo-card"
                style={{
                  padding: 10,
                  borderColor: active ? "#dc2626" : "var(--border)",
                  background: active ? "rgba(220, 38, 38, 0.14)" : "#0a1020"
                }}
              >
                <div className="eo-row" style={{ justifyContent: "space-between" }}>
                  <strong>CAM {slot}</strong>
                  <span className={`eo-pill ${active ? "live" : cam ? "ok" : ""}`}>
                    {active ? "ON PGM" : cam ? "READY" : "EMPTY"}
                  </span>
                </div>
                <div style={{ fontSize: 12, color: "#94a3b8" }}>
                  {cam ? `${cam.name} (${cam.syncDelayMs}ms)` : "ফোন QR দিয়ে যুক্ত করুন"}
                </div>
                {cam && (
                  <input
                    type="range"
                    min={0}
                    max={1500}
                    step={25}
                    value={cam.syncDelayMs}
                    onChange={(e) =>
                      void patchPeer(cam.peerId, { syncDelayMs: Number(e.target.value) })
                    }
                    title="Camera A/V Sync Delay (ms)"
                  />
                )}
                <button
                  className={`eo-btn ${active ? "danger active" : "primary"}`}
                  onClick={() =>
                    void updateConfig(
                      { activeProgramCameraSlot: slot },
                      `CAM ${slot} প্রোগ্রামে কাট করা হয়েছে`
                    )
                  }
                >
                  {active ? "লাইভে চলছে" : `CAM ${slot} কাট`}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Invite QR Links + STUN/TURN + Mix-Minus + ISO Recordings */}
      <div className="eo-grid-2">
        {invite && (
          <div className="eo-card">
            <h3>
              <QrCode size={16} /> অ্যাপ ছাড়াই গেস্ট ও মোবাইল ক্যামেরা ইনভাইট QR
            </h3>
            <div className="eo-row" style={{ alignItems: "center" }}>
              <img
                src={invite.guestQrDataUrl}
                alt="Guest Invite QR"
                style={{ width: 112, height: 112, borderRadius: 8 }}
              />
              <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 6 }}>
                <strong>গেস্ট ইনভাইট লিংক (Chrome/Safari — কোনো অ্যাপ লাগবে না):</strong>
                <div className="eo-row">
                  <span className="eo-code">{invite.guestUrl}</span>
                  <button
                    className="eo-btn"
                    aria-label="গেস্ট লিংক কপি করুন"
                    onClick={() => void copyText(invite.guestUrl, "গেস্ট লিংক")}
                  >
                    <Copy size={13} />
                  </button>
                  <a
                    href={invite.localGuestUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="eo-btn primary"
                    style={{ textDecoration: "none" }}
                  >
                    গেস্ট ভিউ খুলুন
                  </a>
                </div>
              </div>
            </div>

            <div className="eo-row" style={{ alignItems: "center", borderTop: "1px solid var(--border)", paddingTop: 10 }}>
              <img
                src={invite.camQrDataUrl}
                alt="Mobile Camera QR"
                style={{ width: 112, height: 112, borderRadius: 8 }}
              />
              <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 6 }}>
                <div className="eo-row">
                  <strong>মোবাইল ক্যামেরা QR:</strong>
                  <select
                    className="eo-select"
                    style={{ width: 110 }}
                    value={camQrSlot}
                    onChange={(e) => setCamQrSlot(Number(e.target.value))}
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                      <option key={n} value={n}>
                        CAM {n}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="eo-row">
                  <span className="eo-code">{invite.camUrl}</span>
                  <a
                    href={invite.localCamUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="eo-btn"
                    style={{ textDecoration: "none" }}
                  >
                    ক্যাম ভিউ খুলুন
                  </a>
                </div>
              </div>
            </div>

            <div className="eo-row" style={{ borderTop: "1px solid var(--border)", paddingTop: 8 }}>
              <span className="eo-code">{invite.stageOverlayUrl}</span>
              <button
                className="eo-btn"
                aria-label="গেস্ট স্টেজ OBS URL কপি করুন"
                onClick={() => void copyText(invite.stageOverlayUrl, "Guest Stage OBS URL")}
              >
                <Copy size={13} /> OBS Stage URL
              </button>
            </div>
          </div>
        )}

        <div className="eo-card">
          <h3>
            <Server size={16} /> STUN/TURN (Coturn / LiveKit), Mix-Minus ও ISO রেকর্ডিং
          </h3>
          <div className="eo-row">
            <label className="eo-switch">
              <input
                type="checkbox"
                checked={room.webrtcConfig.mixMinusEnabled}
                onChange={(e) =>
                  void updateConfig({
                    webrtcConfig: {
                      ...room.webrtcConfig,
                      mixMinusEnabled: e.target.checked
                    }
                  })
                }
              />
              Mix-Minus (ইকো-ফ্রি)
            </label>
            <label className="eo-switch">
              <input
                type="checkbox"
                checked={room.webrtcConfig.echoCancellation}
                onChange={(e) =>
                  void updateConfig({
                    webrtcConfig: {
                      ...room.webrtcConfig,
                      echoCancellation: e.target.checked
                    }
                  })
                }
              />
              WebRTC AEC
            </label>
            <label className="eo-switch">
              <input
                type="checkbox"
                checked={room.webrtcConfig.activeSpeakerAutoFocus}
                onChange={(e) =>
                  void updateConfig({
                    webrtcConfig: {
                      ...room.webrtcConfig,
                      activeSpeakerAutoFocus: e.target.checked
                    }
                  })
                }
              />
              অ্যাক্টিভ-স্পিকার ফোকাস
            </label>
          </div>

          <div className="eo-field">
            <label>TURN সার্ভার URL (বাংলাদেশি ৪জি/CGNAT নেটওয়ার্কের জন্য Coturn)</label>
            <input
              className="eo-input"
              placeholder="turn:your-vps.example.com:3478"
              value={turnUrl}
              onChange={(e) => setTurnUrl(e.target.value)}
            />
          </div>
          <div className="eo-row">
            <input
              className="eo-input"
              style={{ flex: 1 }}
              placeholder="TURN Username"
              value={turnUser}
              onChange={(e) => setTurnUser(e.target.value)}
            />
            <input
              type="password"
              className="eo-input"
              style={{ flex: 1 }}
              placeholder="TURN Credential"
              value={turnPass}
              onChange={(e) => setTurnPass(e.target.value)}
            />
          </div>
          <div className="eo-row">
            <input
              className="eo-input"
              style={{ flex: 1 }}
              placeholder="অপশনাল LiveKit SFU URL (https://...)"
              value={livekitUrl}
              onChange={(e) => setLivekitUrl(e.target.value)}
            />
            <button
              className="eo-btn primary"
              onClick={() => {
                const servers = [
                  { urls: "stun:stun.l.google.com:19302", username: "", credential: "" }
                ];
                if (turnUrl.trim()) {
                  servers.push({
                    urls: turnUrl.trim(),
                    username: turnUser.trim(),
                    credential: turnPass
                  });
                }
                void updateConfig(
                  {
                    webrtcConfig: {
                      ...room.webrtcConfig,
                      iceServers: servers,
                      livekitUrl: livekitUrl.trim()
                    }
                  },
                  "STUN/TURN ও WebRTC কনফিগ সেভ হয়েছে"
                );
              }}
            >
              ICE কনফিগ সেভ
            </button>
          </div>

          <div style={{ borderTop: "1px solid var(--border)", paddingTop: 8 }}>
            <div style={{ fontWeight: 700, marginBottom: 6, display: "flex", alignItems: "center", gap: 6 }}>
              <Disc size={14} /> সেভকৃত ISO আলাদা ট্র্যাক রেকর্ডিং ({room.isoRecordings.length})
            </div>
            {room.isoRecordings.length === 0 ? (
              <p style={{ fontSize: 12, color: "#94a3b8" }}>
                গেস্ট ব্রাউজার থেকে ISO Record চালু করে থামালে প্রতিটি গেস্টের আলাদা ট্র্যাক এখানে সেভ হবে।
              </p>
            ) : (
              room.isoRecordings.map((rec) => (
                <div key={rec.id} className="eo-list-item">
                  <strong>{rec.peerName}</strong>
                  <span style={{ flex: 1, fontSize: 12, color: "#94a3b8" }}>
                    {Math.round(rec.sizeBytes / 1024)} KB
                  </span>
                  <a
                    href={rec.url}
                    download={rec.filename}
                    className="eo-btn"
                    style={{ textDecoration: "none" }}
                  >
                    <Download size={13} /> ডাউনলোড
                  </a>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
