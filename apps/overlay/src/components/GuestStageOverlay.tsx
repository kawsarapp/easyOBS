import React, { useEffect, useMemo, useRef, useState } from "react";
import { NewsroomPayload, StudioParticipant, StudioRoomState } from "@kawsar/shared";
import { IncomingSignal } from "../hooks/useBroadcastSocket.js";

function StreamVideo({
  stream,
  muted
}: {
  stream?: MediaStream;
  muted: boolean;
}) {
  const ref = useRef<HTMLVideoElement | null>(null);
  useEffect(() => {
    if (ref.current && stream) {
      ref.current.srcObject = stream;
    }
  }, [stream]);

  if (!stream) return null;
  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      muted={muted}
      className="kawsar-guest-video"
    />
  );
}

function ParticipantTile({
  participant,
  stream,
  muted,
  isSpotlight
}: {
  participant: StudioParticipant;
  stream?: MediaStream;
  muted: boolean;
  isSpotlight?: boolean;
}) {
  const initials = participant.name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2);

  return (
    <div
      className={`kawsar-guest-tile ${participant.speaking ? "speaking" : ""} ${
        isSpotlight ? "spotlight" : ""
      }`}
    >
      {stream && !participant.videoMuted ? (
        <StreamVideo stream={stream} muted={muted || participant.audioMuted} />
      ) : (
        <div className="kawsar-guest-placeholder">
          <div className="kawsar-guest-avatar-circle">{initials || "G"}</div>
          <div className="kawsar-guest-standby">
            {participant.videoMuted ? "ক্যামেরা বন্ধ" : "স্টুডিও ফিড প্রস্তুত"}
          </div>
        </div>
      )}

      {participant.location && (
        <div className="kawsar-guest-loc-badge">
          <span className="kawsar-live-dot" style={{ width: 9, height: 9 }} />
          {participant.location}
        </div>
      )}

      {participant.screenSharing && (
        <div className="kawsar-guest-screen-tag">SCREEN SHARE</div>
      )}

      <div className="kawsar-guest-lower">
        <div className="kawsar-guest-name">
          {participant.name}
          {participant.audioMuted ? " (মিউট)" : ""}
        </div>
        {participant.roleTitle ? (
          <div className="kawsar-guest-role">{participant.roleTitle}</div>
        ) : null}
      </div>
    </div>
  );
}

export function GuestStageOverlay({
  room,
  payload,
  viewMode,
  demoBg,
  connected,
  sendWs,
  latestSignal
}: {
  room: StudioRoomState;
  payload: NewsroomPayload;
  viewMode: "guest-stage" | "multicam";
  demoBg: boolean;
  connected: boolean;
  sendWs: (msg: Record<string, unknown>) => void;
  latestSignal: IncomingSignal | null;
}) {
  const receiverPeerId = useMemo(
    () => `kawsar_stage_rx_${Math.random().toString(36).slice(2, 8)}`,
    []
  );
  const pcsRef = useRef(new Map<string, RTCPeerConnection>());
  const [streams, setStreams] = useState<Record<string, MediaStream>>({});

  // Register stage receiver on WebSocket signaling hub
  useEffect(() => {
    if (!connected) return;
    sendWs({
      type: "webrtc:register_peer",
      peerId: receiverPeerId,
      roomId: room.roomId
    });
  }, [connected, receiverPeerId, room.roomId, sendWs]);

  // Request WebRTC offers from live on-stage guests/cameras
  useEffect(() => {
    if (!connected) return;
    const targets = room.participants.filter(
      (p) => p.stageStatus === "on_stage" || p.kind === "camera"
    );
    for (const p of targets) {
      if (!pcsRef.current.has(p.peerId)) {
        sendWs({
          type: "webrtc:signal",
          roomId: room.roomId,
          fromPeerId: receiverPeerId,
          targetPeerId: p.peerId,
          signalType: "request_offer",
          data: {}
        });
      }
    }
  }, [connected, room.participants, room.roomId, receiverPeerId, sendWs]);

  // Handle incoming SDP offers & ICE candidates from Guest / Mobile Cam publishers
  useEffect(() => {
    if (!latestSignal || latestSignal.targetPeerId !== receiverPeerId) return;
    const fromId = latestSignal.fromPeerId;

    const getOrCreatePc = () => {
      let pc = pcsRef.current.get(fromId);
      if (!pc) {
        const iceServers: RTCIceServer[] = room.webrtcConfig.iceServers.map((s) => ({
          urls: s.urls,
          username: s.username || undefined,
          credential: s.credential || undefined
        }));
        pc = new RTCPeerConnection({ iceServers });
        pc.ontrack = (ev) => {
          const mediaStream = ev.streams[0];
          if (mediaStream) {
            setStreams((prev) => ({ ...prev, [fromId]: mediaStream }));
          }
        };
        pc.onicecandidate = (ev) => {
          if (ev.candidate) {
            sendWs({
              type: "webrtc:signal",
              roomId: room.roomId,
              fromPeerId: receiverPeerId,
              targetPeerId: fromId,
              signalType: "ice",
              data: ev.candidate.toJSON()
            });
          }
        };
        pcsRef.current.set(fromId, pc);
      }
      return pc;
    };

    void (async () => {
      try {
        const pc = getOrCreatePc();
        if (latestSignal.signalType === "offer") {
          await pc.setRemoteDescription(
            new RTCSessionDescription(latestSignal.data as RTCSessionDescriptionInit)
          );
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          sendWs({
            type: "webrtc:signal",
            roomId: room.roomId,
            fromPeerId: receiverPeerId,
            targetPeerId: fromId,
            signalType: "answer",
            data: answer
          });
        } else if (latestSignal.signalType === "ice") {
          await pc.addIceCandidate(
            new RTCIceCandidate(latestSignal.data as RTCIceCandidateInit)
          );
        }
      } catch {
        // Ignore transient signaling race
      }
    })();
  }, [latestSignal, receiverPeerId, room.roomId, room.webrtcConfig.iceServers, sendWs]);

  useEffect(() => {
    return () => {
      for (const pc of pcsRef.current.values()) pc.close();
      pcsRef.current.clear();
    };
  }, []);

  // MULTI-CAMERA PROGRAM OUTPUT (`?view=multicam`)
  if (viewMode === "multicam") {
    const activeCam = room.participants.find(
      (p) => p.kind === "camera" && p.cameraSlot === room.activeProgramCameraSlot
    );
    return (
      <div className="kawsar-multicam-program">
        {activeCam && streams[activeCam.peerId] ? (
          <StreamVideo stream={streams[activeCam.peerId]} muted={demoBg} />
        ) : (
          <div className="kawsar-guest-placeholder" style={{ height: "100%" }}>
            <div className="kawsar-guest-avatar-circle" style={{ width: 140, height: 140, fontSize: 44 }}>
              CAM {room.activeProgramCameraSlot}
            </div>
            <div className="kawsar-guest-standby" style={{ fontSize: 30 }}>
              {activeCam
                ? `${activeCam.name} — সংযোগ অপেক্ষমাণ (Sync ${activeCam.syncDelayMs}ms)`
                : `ক্যামেরা স্লট #${room.activeProgramCameraSlot} যুক্ত করুন (QR স্ক্যান করে)`}
            </div>
          </div>
        )}
        <div className="kawsar-cam-tally">
          <span className="kawsar-live-dot" />
          <span>
            CAM {room.activeProgramCameraSlot}
            {activeCam ? ` · ${activeCam.name}` : ""}
          </span>
        </div>
      </div>
    );
  }

  // PODCAST & MULTI-GUEST STAGE (`?view=guest-stage`)
  const onStage = room.participants.filter(
    (p) => p.kind !== "camera" && p.stageStatus === "on_stage"
  );
  const spotlight =
    onStage.find((p) => p.peerId === room.spotlightPeerId) ?? onStage[0] ?? null;
  const others = onStage.filter((p) => p.peerId !== spotlight?.peerId);

  return (
    <div className="kawsar-guest-stage-root">
      {/* Talk-Show / Podcast Header Banner */}
      <div className="kawsar-stage-header">
        <div className="kawsar-live-pill">
          <span className="kawsar-live-dot" />
          <span>{payload.badges.liveLabel || "সরাসরি"}</span>
        </div>
        <div className="kawsar-stage-title">{room.title}</div>
        <div className="kawsar-stage-brand">{payload.branding.channelName}</div>
      </div>

      {/* Dynamic Layout Area */}
      <div className={`kawsar-stage-grid layout-${room.layout} count-${Math.min(8, onStage.length)}`}>
        {onStage.length === 0 ? (
          <div className="kawsar-guest-placeholder" style={{ height: "100%", borderRadius: 14 }}>
            <div className="kawsar-guest-standby" style={{ fontSize: 32 }}>
              স্টুডিও কন্ট্রোল থেকে অতিথিকে “পর্দায় আনুন” ক্লিক করুন
            </div>
          </div>
        ) : room.layout === "solo" && spotlight ? (
          <ParticipantTile
            participant={spotlight}
            stream={streams[spotlight.peerId]}
            muted={demoBg}
            isSpotlight
          />
        ) : (room.layout === "main_plus_side" || room.layout === "screen_focus") && spotlight ? (
          <>
            <div className="kawsar-stage-main-pane">
              <ParticipantTile
                participant={spotlight}
                stream={streams[spotlight.peerId]}
                muted={demoBg}
                isSpotlight
              />
            </div>
            {others.length > 0 && (
              <div className="kawsar-stage-side-pane">
                {others.slice(0, 4).map((p) => (
                  <ParticipantTile
                    key={p.peerId}
                    participant={p}
                    stream={streams[p.peerId]}
                    muted={demoBg}
                  />
                ))}
              </div>
            )}
          </>
        ) : room.layout === "pip" && spotlight ? (
          <div className="kawsar-stage-pip-wrap">
            <ParticipantTile
              participant={spotlight}
              stream={streams[spotlight.peerId]}
              muted={demoBg}
              isSpotlight
            />
            {others[0] && (
              <div className="kawsar-stage-pip-box">
                <ParticipantTile
                  participant={others[0]}
                  stream={streams[others[0].peerId]}
                  muted={demoBg}
                />
              </div>
            )}
          </div>
        ) : (
          onStage.slice(0, 8).map((p) => (
            <ParticipantTile
              key={p.peerId}
              participant={p}
              stream={streams[p.peerId]}
              muted={demoBg}
              isSpotlight={p.peerId === spotlight?.peerId}
            />
          ))
        )}
      </div>
    </div>
  );
}
