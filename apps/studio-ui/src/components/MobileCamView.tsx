import React, { useEffect, useMemo, useRef, useState } from "react";
import { Camera, RefreshCw } from "lucide-react";
import { StudioRoomState, WsServerMessageSchema } from "@kawsar/shared";
import { apiFetch, getActiveUrlToken } from "../api.js";

/**
 * Zero-App Mobile Multi-Camera Publisher (`/?view=cam&slot=1..8&token=...`)
 * Publishes rear/front phone camera via WebRTC and shows live red ON PROGRAM tally.
 */
export function MobileCamView({ notify }: { notify: (msg: string) => void }) {
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const slot = Math.max(1, Math.min(8, Number(params.get("slot") ?? 1) || 1));
  const peerId = useMemo(() => `kawsar_cam_slot_${slot}`, [slot]);
  const [facing, setFacing] = useState<"environment" | "user">("environment");
  const [room, setRoom] = useState<StudioRoomState | null>(null);
  const [active, setActive] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const pcsRef = useRef(new Map<string, RTCPeerConnection>());

  const startCamera = async (mode: "environment" | "user") => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: mode, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false
      });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
    } catch {
      notify("ক্যামেরা অ্যাক্সেস পাওয়া যায়নি — স্ট্যান্ডবাই মোড চালু");
    }

    const res = await apiFetch("/api/v1/studio/participants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        peerId,
        name: `মোবাইল ক্যামেরা #${slot}`,
        kind: "camera",
        cameraSlot: slot,
        stageStatus: "on_stage"
      })
    });
    if (res.ok) {
      const data = (await res.json()) as { room: StudioRoomState };
      setRoom(data.room);
      setActive(true);

      const token = getActiveUrlToken();
      const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
      const wsParams = new URLSearchParams({ client: "remote" });
      if (token) wsParams.set("token", token);
      const ws = new WebSocket(`${proto}//${window.location.host}/ws?${wsParams.toString()}`);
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
              const pc = new RTCPeerConnection({
                iceServers: data.room.webrtcConfig.iceServers.map((s) => ({
                  urls: s.urls,
                  username: s.username || undefined,
                  credential: s.credential || undefined
                }))
              });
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
              await pcsRef.current
                .get(remoteId)
                ?.setRemoteDescription(
                  new RTCSessionDescription(parsed.data as RTCSessionDescriptionInit)
                );
            } else if (parsed.signalType === "ice") {
              await pcsRef.current
                .get(remoteId)
                ?.addIceCandidate(
                  new RTCIceCandidate(parsed.data as RTCIceCandidateInit)
                );
            }
          }
        } catch {
          // Ignore
        }
      };
    }
  };

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      for (const pc of pcsRef.current.values()) pc.close();
      wsRef.current?.close();
    };
  }, []);

  const onProgram = room?.activeProgramCameraSlot === slot;

  return (
    <div
      className="eo-shell"
      style={{
        border: onProgram ? "6px solid #dc2626" : "6px solid #10b981",
        minHeight: "100vh"
      }}
    >
      <header className="eo-topbar">
        <div className="eo-brand">
          <Camera size={20} />
          <div className="eo-title">easyOBS Mobile CAM #{slot}</div>
        </div>
        <span className={`eo-pill ${onProgram ? "live" : "ok"}`}>
          {onProgram ? "● ON PROGRAM (লাইভে আছে)" : "STANDBY"}
        </span>
      </header>
      <main className="eo-main">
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
          {!active ? (
            <button className="eo-btn primary" onClick={() => void startCamera(facing)}>
              <Camera size={15} /> ক্যামেরা #{slot} চালু করুন
            </button>
          ) : (
            <button
              className="eo-btn"
              onClick={() => {
                const next = facing === "environment" ? "user" : "environment";
                setFacing(next);
                void startCamera(next);
              }}
            >
              <RefreshCw size={15} /> ফ্রন্ট / ব্যাক ক্যামেরা বদল
            </button>
          )}
        </div>
      </main>
    </div>
  );
}
