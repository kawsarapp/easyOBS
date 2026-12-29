import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Disc,
  Mic,
  MicOff,
  MonitorUp,
  Send,
  Video,
  VideoOff
} from "lucide-react";
import { StudioRoomState, WsServerMessageSchema } from "@kawsar/shared";
import { apiFetch, getActiveUrlToken } from "../api.js";

/**
 * Zero-App Browser Guest Portal (`/?view=guest&room=...&token=...`)
 * Supports Green Room check, Mix-Minus echo cancellation, WebRTC publishing,
 * Screen Share, Active-Speaker detection, ISO local track recording & Producer IFB chat.
 */
export function GuestJoinView({ notify }: { notify: (msg: string) => void }) {
  const peerId = useMemo(
    () => `kawsar_guest_${Math.random().toString(36).slice(2, 8)}`,
    []
  );
  const [name, setName] = useState("");
  const [roleTitle, setRoleTitle] = useState("অতিথি আলোচক");
  const [location, setLocation] = useState("ঢাকা");
  const [joined, setJoined] = useState(false);
  const [room, setRoom] = useState<StudioRoomState | null>(null);
  const [micMuted, setMicMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [screenSharing, setScreenSharing] = useState(false);
  const [isoRecording, setIsoRecording] = useState(false);
  const [chatText, setChatText] = useState("");
  const [mediaNote, setMediaNote] = useState("");

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const pcsRef = useRef(new Map<string, RTCPeerConnection>());
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    void apiFetch("/api/v1/studio/room")
      .then((r) => r.json())
      .then((d: { room?: StudioRoomState }) => {
        if (d.room) setRoom(d.room);
      })
      .catch(() => {});
  }, []);

  const startLocalMedia = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setMediaNote("ক্যামেরা ও Mix-Minus মাইক প্রস্তুত");
    } catch {
      setMediaNote("ক্যামেরা/মাইক পাওয়া যায়নি — স্ট্যান্ডবাই/চ্যাট মোডে যুক্ত হয়েছেন");
    }
  };

  const joinGreenRoom = async () => {
    if (!name.trim()) {
      notify("আপনার নাম লিখুন");
      return;
    }
    await startLocalMedia();
    const res = await apiFetch("/api/v1/studio/participants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        peerId,
        name: name.trim(),
        roleTitle: roleTitle.trim(),
        location: location.trim(),
        kind: "guest",
        stageStatus: "green_room"
      })
    });
    if (!res.ok) {
      notify("রুমে যুক্ত হতে ব্যর্থ — টোকেন চেক করুন");
      return;
    }
    const data = (await res.json()) as { room: StudioRoomState };
    setRoom(data.room);
    setJoined(true);

    const token = getActiveUrlToken();
    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const params = new URLSearchParams({ client: "remote" });
    if (token) params.set("token", token);
    const ws = new WebSocket(`${proto}//${window.location.host}/ws?${params.toString()}`);
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(
        JSON.stringify({
          type: "webrtc:register_peer",
          peerId,
          roomId: data.room.roomId
        })
      );
    };

    ws.onmessage = async (event) => {
      try {
        const parsed = WsServerMessageSchema.parse(JSON.parse(String(event.data)));
        if (parsed.type === "studio:sync") {
          setRoom(parsed.room);
        } else if (parsed.type === "webrtc:signal" && parsed.targetPeerId === peerId) {
          const remoteId = parsed.fromPeerId;
          if (parsed.signalType === "request_offer" && streamRef.current) {
            const iceServers: RTCIceServer[] = (
              data.room.webrtcConfig.iceServers ?? []
            ).map((s) => ({
              urls: s.urls,
              username: s.username || undefined,
              credential: s.credential || undefined
            }));
            const pc = new RTCPeerConnection({ iceServers });
            for (const track of streamRef.current.getTracks()) {
              pc.addTrack(track, streamRef.current);
            }
            pc.onicecandidate = (ev) => {
              if (ev.candidate && ws.readyState === WebSocket.OPEN) {
                ws.send(
                  JSON.stringify({
                    type: "webrtc:signal",
                    roomId: data.room.roomId,
                    fromPeerId: peerId,
                    targetPeerId: remoteId,
                    signalType: "ice",
                    data: ev.candidate.toJSON()
                  })
                );
              }
            };
            pcsRef.current.set(remoteId, pc);
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            ws.send(
              JSON.stringify({
                type: "webrtc:signal",
                roomId: data.room.roomId,
                fromPeerId: peerId,
                targetPeerId: remoteId,
                signalType: "offer",
                data: offer
              })
            );
          } else if (parsed.signalType === "answer") {
            const pc = pcsRef.current.get(remoteId);
            if (pc) {
              await pc.setRemoteDescription(
                new RTCSessionDescription(parsed.data as RTCSessionDescriptionInit)
              );
            }
          } else if (parsed.signalType === "ice") {
            const pc = pcsRef.current.get(remoteId);
            if (pc) {
              await pc.addIceCandidate(
                new RTCIceCandidate(parsed.data as RTCIceCandidateInit)
              );
            }
          }
        }
      } catch {
        // Ignore transient signaling error
      }
    };
  };

  const toggleIsoRecord = async () => {
    if (!isoRecording) {
      if (!streamRef.current || typeof MediaRecorder === "undefined") {
        notify("ISO রেকর্ডিংয়ের জন্য ক্যামেরা/মাইক অ্যাক্সেস প্রয়োজন");
        return;
      }
      chunksRef.current = [];
      const rec = new MediaRecorder(streamRef.current);
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      rec.onstop = async () => {
        const blob = new Blob(chunksRef.current, { type: "video/webm" });
        const form = new FormData();
        form.append("file", blob, `iso_${name.replace(/\s+/g, "_")}.webm`);
        const up = await apiFetch(
          `/api/v1/studio/iso-upload?peerName=${encodeURIComponent(name)}`,
          { method: "POST", body: form }
        );
        notify(up.ok ? "ISO ট্র্যাক স্টুডিওতে সেভ হয়েছে!" : "ISO আপলোড ব্যর্থ");
      };
      rec.start(1000);
      recorderRef.current = rec;
      setIsoRecording(true);
      notify("ISO লোকাল ট্র্যাক রেকর্ডিং শুরু হয়েছে");
    } else {
      recorderRef.current?.stop();
      setIsoRecording(false);
    }
  };

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      for (const pc of pcsRef.current.values()) pc.close();
      wsRef.current?.close();
    };
  }, []);

  const me = room?.participants.find((p) => p.peerId === peerId);
  const myMessages = (room?.backstageChat ?? []).filter(
    (m) => m.targetPeerId === "all" || m.targetPeerId === peerId
  );

  return (
    <div className="eo-shell">
      <header className="eo-topbar">
        <div className="eo-brand">
          <div className="eo-logo-badge">eO</div>
          <div>
            <div className="eo-title">easyOBS Guest Studio</div>
            <div className="eo-subtitle">{room?.title ?? "গ্রিন রুম"} · Mix-Minus Active</div>
          </div>
        </div>
        {joined && (
          <span className={`eo-pill ${me?.stageStatus === "on_stage" ? "live" : "warn"}`}>
            {me?.stageStatus === "on_stage" ? "● ON AIR (পর্দায় আছেন)" : "গ্রিন রুমে অপেক্ষমাণ"}
          </span>
        )}
      </header>

      <main className="eo-main" style={{ maxWidth: 960 }}>
        {!joined ? (
          <div className="eo-card" style={{ maxWidth: 520, margin: "24px auto", width: "100%" }}>
            <h3>লাইভ স্টুডিও গ্রিন রুমে যোগ দিন</h3>
            <div className="eo-field">
              <label>আপনার নাম</label>
              <input
                className="eo-input"
                placeholder="যেমন: ড. সাদমান সাকিব"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="eo-field">
              <label>পদবি / পরিচয়</label>
              <input
                className="eo-input"
                value={roleTitle}
                onChange={(e) => setRoleTitle(e.target.value)}
              />
            </div>
            <div className="eo-field">
              <label>লোকেশন</label>
              <input
                className="eo-input"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </div>
            <button className="eo-btn primary" onClick={() => void joinGreenRoom()}>
              গ্রিন রুমে প্রবেশ করুন
            </button>
          </div>
        ) : (
          <div className="eo-grid-2">
            <div className="eo-card">
              <h3>আপনার প্রিভিউ ({mediaNote})</h3>
              <div className="eo-monitor-frame">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
              </div>
              <div className="eo-row">
                <button
                  className={`eo-btn ${micMuted ? "danger active" : ""}`}
                  onClick={() => {
                    const next = !micMuted;
                    setMicMuted(next);
                    streamRef.current?.getAudioTracks().forEach((t) => (t.enabled = !next));
                    void apiFetch(`/api/v1/studio/participants/${peerId}`, {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ audioMuted: next })
                    });
                  }}
                >
                  {micMuted ? <MicOff size={15} /> : <Mic size={15} />}
                  {micMuted ? "আনমিউট" : "মিউট"}
                </button>
                <button
                  className={`eo-btn ${camOff ? "danger active" : ""}`}
                  onClick={() => {
                    const next = !camOff;
                    setCamOff(next);
                    streamRef.current?.getVideoTracks().forEach((t) => (t.enabled = !next));
                    void apiFetch(`/api/v1/studio/participants/${peerId}`, {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ videoMuted: next })
                    });
                  }}
                >
                  {camOff ? <VideoOff size={15} /> : <Video size={15} />}
                  {camOff ? "ক্যামেরা চালু" : "ক্যামেরা বন্ধ"}
                </button>
                <button
                  className={`eo-btn ${screenSharing ? "primary" : ""}`}
                  onClick={async () => {
                    try {
                      const display = await navigator.mediaDevices.getDisplayMedia({ video: true });
                      const screenTrack = display.getVideoTracks()[0];
                      if (screenTrack && videoRef.current) {
                        videoRef.current.srcObject = display;
                        setScreenSharing(true);
                        void apiFetch(`/api/v1/studio/participants/${peerId}`, {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ screenSharing: true })
                        });
                      }
                    } catch {
                      notify("স্ক্রিন-শেয়ার বাতিল করা হয়েছে");
                    }
                  }}
                >
                  <MonitorUp size={15} /> স্ক্রিন শেয়ার
                </button>
                <button
                  className={`eo-btn ${isoRecording ? "danger active" : ""}`}
                  onClick={() => void toggleIsoRecord()}
                >
                  <Disc size={15} /> {isoRecording ? "ISO থামান" : "ISO রেকর্ড"}
                </button>
              </div>
            </div>

            <div className="eo-card">
              <h3>ব্যাকস্টেজ চ্যাট (প্রডিউসার নির্দেশনা)</h3>
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                  minHeight: 220,
                  maxHeight: 300,
                  overflowY: "auto"
                }}
              >
                {myMessages.map((m) => (
                  <div key={m.id} className="eo-list-item">
                    <span className="eo-pill ok">{m.sender}</span>
                    <span style={{ flex: 1 }}>{m.text}</span>
                  </div>
                ))}
              </div>
              <div className="eo-row">
                <input
                  className="eo-input"
                  style={{ flex: 1 }}
                  placeholder="প্রডিউসারকে মেসেজ দিন..."
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                />
                <button
                  className="eo-btn primary"
                  onClick={async () => {
                    if (!chatText.trim()) return;
                    await apiFetch("/api/v1/studio/chat", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        sender: name,
                        senderRole: "guest",
                        targetPeerId: "all",
                        text: chatText.trim()
                      })
                    });
                    setChatText("");
                  }}
                >
                  <Send size={14} />
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
