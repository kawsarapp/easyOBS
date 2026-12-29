import React, { useEffect, useState } from "react";
import { Copy, Cpu, Mic, Trash2, Upload, Volume2 } from "lucide-react";
import { NewsroomPayload, ObsTelemetry, SoundboardClip } from "@kawsar/shared";
import { apiFetch } from "../api.js";

interface EncoderReport {
  platform: string;
  ffmpegAvailable: boolean;
  recommended: { id: string; label: string; obsEncoderId: string };
  encoders: Array<{
    id: string;
    label: string;
    obsEncoderId: string;
    detected: boolean;
    recommendedBitrateKbps: number;
  }>;
}

interface NetworkQrInfo {
  remoteUrl: string;
  touchUrl: string;
  localUrl: string;
  overlay16x9Url: string;
  overlay9x16Url: string;
  dockUrl: string;
  qrDataUrl: string;
}

interface Props {
  draft: NewsroomPayload;
  obsTelemetry: ObsTelemetry | null;
  clips: SoundboardClip[];
  qrInfo: NetworkQrInfo | null;
  onObsTelemetry: (t: ObsTelemetry) => void;
  onClipsChanged: (clips: SoundboardClip[]) => void;
  onPlaySfx: (clipId: string) => Promise<void>;
  uploadAsset: (
    kind: "logos" | "ads" | "fonts" | "audio",
    file: File
  ) => Promise<{ url: string; filename: string; mimeType: string } | null>;
  copyText: (text: string, label: string) => Promise<void>;
  notify: (msg: string) => void;
}

export function SoundboardAndObsTab({
  draft,
  obsTelemetry,
  clips,
  qrInfo,
  onObsTelemetry,
  onClipsChanged,
  onPlaySfx,
  uploadAsset,
  copyText,
  notify
}: Props) {
  const [obsHost, setObsHost] = useState("127.0.0.1");
  const [obsPort, setObsPort] = useState(4455);
  const [obsPassword, setObsPassword] = useState("");
  const [obsBusy, setObsBusy] = useState(false);
  const [micInput, setMicInput] = useState("");
  const [encoders, setEncoders] = useState<EncoderReport | null>(null);
  const [newClipName, setNewClipName] = useState("");

  useEffect(() => {
    void apiFetch("/api/v1/obs/encoders")
      .then((r) => r.json())
      .then((d) => setEncoders(d as EncoderReport))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!micInput && obsTelemetry?.audioInputs?.[0]) {
      setMicInput(obsTelemetry.audioInputs[0]);
    }
  }, [obsTelemetry, micInput]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {/* Broadcast Soundboard SFX (F-GST-06) */}
      <div className="eo-card">
        <div className="eo-row" style={{ justifyContent: "space-between" }}>
          <h3>
            <Volume2 size={16} /> ব্রডকাস্ট সাউন্ডবোর্ড (SFX — সরাসরি OBS অডিও মিক্সারে যায়)
          </h3>
          <div className="eo-row">
            <input
              className="eo-input"
              style={{ width: 170 }}
              placeholder="ক্লিপের নাম..."
              value={newClipName}
              onChange={(e) => setNewClipName(e.target.value)}
            />
            <label className="eo-btn">
              <Upload size={14} /> অডিও আপলোড (.mp3/.wav)
              <input
                type="file"
                accept=".mp3,.wav,.ogg,.webm,.m4a"
                hidden
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const up = await uploadAsset("audio", file);
                  if (up) {
                    const res = await apiFetch("/api/v1/soundboard", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        name: newClipName.trim() || file.name,
                        kind: "upload",
                        url: up.url,
                        volume: 0.85
                      })
                    });
                    if (res.ok) {
                      const data = (await res.json()) as { clips: SoundboardClip[] };
                      onClipsChanged(data.clips);
                      setNewClipName("");
                      notify("নতুন সাউন্ড ক্লিপ যোগ হয়েছে");
                    }
                  }
                }}
              />
            </label>
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(185px, 1fr))",
            gap: 10
          }}
        >
          {clips.map((clip) => (
            <div key={clip.id} className="eo-list-item" style={{ justifyContent: "space-between" }}>
              <button
                className="eo-btn primary"
                style={{ flex: 1 }}
                onClick={() => void onPlaySfx(clip.id)}
              >
                <Volume2 size={14} /> {clip.name}
              </button>
              {clip.kind === "upload" && (
                <button
                  className="eo-btn danger"
                  style={{ padding: "6px 8px" }}
                  aria-label="ক্লিপ মুছুন"
                  onClick={async () => {
                    const res = await apiFetch(`/api/v1/soundboard/${clip.id}`, {
                      method: "DELETE"
                    });
                    if (res.ok) {
                      const data = (await res.json()) as { clips: SoundboardClip[] };
                      onClipsChanged(data.clips);
                    }
                  }}
                >
                  <Trash2 size={13} />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* OBS WebSocket, Audio Cleanup & HW Encoders */}
      <div className="eo-grid-2">
        <div className="eo-card">
          <h3>OBS WebSocket v5, ডুয়াল ক্যানভাস ও ১-ক্লিক অডিও ক্লিনআপ</h3>
          <div className="eo-row">
            <div className="eo-field" style={{ flex: 2 }}>
              <label>OBS Host</label>
              <input
                className="eo-input"
                value={obsHost}
                onChange={(e) => setObsHost(e.target.value)}
              />
            </div>
            <div className="eo-field" style={{ flex: 1 }}>
              <label>Port</label>
              <input
                type="number"
                className="eo-input"
                value={obsPort}
                onChange={(e) => setObsPort(Number(e.target.value))}
              />
            </div>
          </div>
          <div className="eo-field">
            <label>OBS WebSocket Password</label>
            <input
              type="password"
              className="eo-input"
              value={obsPassword}
              onChange={(e) => setObsPassword(e.target.value)}
            />
          </div>

          <div className="eo-row">
            <button
              className="eo-btn primary"
              disabled={obsBusy}
              onClick={async () => {
                setObsBusy(true);
                try {
                  const res = await apiFetch("/api/v1/obs/connect", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      host: obsHost,
                      port: obsPort,
                      password: obsPassword
                    })
                  });
                  const data = (await res.json()) as {
                    telemetry?: ObsTelemetry;
                    error?: string;
                  };
                  if (res.ok && data.telemetry) {
                    onObsTelemetry(data.telemetry);
                    notify("OBS Studio কানেক্ট হয়েছে!");
                  } else {
                    notify(`OBS কানেক্ট ব্যর্থ: ${data.error ?? "Check OBS WebSocket"}`);
                  }
                } finally {
                  setObsBusy(false);
                }
              }}
            >
              OBS কানেক্ট
            </button>

            <button
              className="eo-btn"
              disabled={!obsTelemetry?.connected || obsBusy}
              onClick={async () => {
                setObsBusy(true);
                try {
                  const res = await apiFetch("/api/v1/obs/auto-setup", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      aspectRatio: draft.aspectRatio,
                      fpsMode: draft.fpsMode,
                      dualCanvas: true
                    })
                  });
                  const data = (await res.json()) as { ok?: boolean; error?: string };
                  notify(
                    data.ok
                      ? "ডুয়াল ক্যানভাস (16:9 + 9:16) OBS সিন অটো সেটআপ সম্পন্ন!"
                      : `সেটআপ ব্যর্থ: ${data.error}`
                  );
                } finally {
                  setObsBusy(false);
                }
              }}
            >
              ১-ক্লিক ডুয়াল (16:9+9:16) সেটআপ
            </button>

            <button
              className="eo-btn"
              onClick={async () => {
                const res = await apiFetch("/api/v1/obs/install-local-profile", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    aspectRatio: draft.aspectRatio,
                    fpsMode: draft.fpsMode
                  })
                });
                const data = (await res.json()) as { profileName: string };
                notify(`অফলাইন প্রোফাইল ইনস্টল হয়েছে (${data.profileName})`);
              }}
            >
              অফলাইন প্রোফাইল (Win/Linux)
            </button>
          </div>

          {/* 1-Click Broadcast Audio Cleanup Preset (F-PROD-08) */}
          <div
            style={{
              padding: 10,
              borderRadius: 8,
              background: "#0a1020",
              border: "1px solid var(--border)",
              display: "flex",
              flexDirection: "column",
              gap: 8
            }}
          >
            <div style={{ fontWeight: 700, display: "flex", alignItems: "center", gap: 6 }}>
              <Mic size={14} /> ১-ক্লিক ব্রডকাস্ট অডিও ক্লিনআপ (RNNoise + Compressor + -1dB Limiter)
            </div>
            <div className="eo-row">
              <input
                className="eo-input"
                style={{ flex: 1 }}
                placeholder="OBS Mic সোর্সের নাম (যেমন: Mic/Aux)"
                value={micInput}
                onChange={(e) => setMicInput(e.target.value)}
                list="kawsar-obs-audio-inputs"
              />
              <datalist id="kawsar-obs-audio-inputs">
                {(obsTelemetry?.audioInputs ?? []).map((a) => (
                  <option key={a} value={a} />
                ))}
              </datalist>
              <button
                className="eo-btn primary"
                disabled={!obsTelemetry?.connected || !micInput.trim()}
                onClick={async () => {
                  const res = await apiFetch("/api/v1/obs/audio-preset", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ sourceName: micInput.trim() })
                  });
                  const data = (await res.json()) as { ok?: boolean; error?: string };
                  notify(
                    data.ok
                      ? `"${micInput}"-এ ব্রডকাস্ট অডিও প্রিসেট অ্যাপ্লাই হয়েছে!`
                      : `অডিও প্রিসেট ব্যর্থ: ${data.error}`
                  );
                }}
              >
                অডিও প্রিসেট অ্যাপ্লাই
              </button>
            </div>
          </div>

          {/* Hardware Encoder Auto-Detection (F-PROD-07) */}
          {encoders && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ fontWeight: 700, fontSize: 13, display: "flex", alignItems: "center", gap: 6 }}>
                <Cpu size={14} /> হার্ডওয়্যার এনকোডার ডিটেকশন ({encoders.platform})
              </div>
              <div className="eo-row">
                {encoders.encoders.map((enc) => (
                  <span key={enc.id} className={`eo-pill ${enc.detected ? "ok" : ""}`}>
                    {enc.label} ({enc.recommendedBitrateKbps}kbps) {enc.detected ? "✓" : ""}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Dual Overlay URLs, Dock URL & Remote QR */}
        <div className="eo-card">
          <h3>ডুয়াল ক্যানভাস (16:9 + 9:16), OBS Dock ও রিমোট QR</h3>
          {qrInfo && (
            <>
              <div className="eo-field">
                <label>OBS Browser Source URL (16:9 — 1920×1080)</label>
                <div className="eo-row">
                  <span className="eo-code">{qrInfo.overlay16x9Url}</span>
                  <button
                    className="eo-btn"
                    aria-label="16:9 Overlay URL কপি করুন"
                    title="16:9 Overlay URL কপি করুন"
                    onClick={() => void copyText(qrInfo.overlay16x9Url, "16:9 URL")}
                  >
                    <Copy size={14} />
                  </button>
                </div>
              </div>
              <div className="eo-field">
                <label>OBS Browser Source URL (9:16 — 1080×1920)</label>
                <div className="eo-row">
                  <span className="eo-code">{qrInfo.overlay9x16Url}</span>
                  <button
                    className="eo-btn"
                    aria-label="9:16 Overlay URL কপি করুন"
                    title="9:16 Overlay URL কপি করুন"
                    onClick={() => void copyText(qrInfo.overlay9x16Url, "9:16 URL")}
                  >
                    <Copy size={14} />
                  </button>
                </div>
              </div>
              <div className="eo-field">
                <label>OBS Custom Browser Dock URL</label>
                <div className="eo-row">
                  <span className="eo-code">{qrInfo.dockUrl}</span>
                  <button
                    className="eo-btn"
                    aria-label="OBS Dock URL কপি করুন"
                    title="OBS Dock URL কপি করুন"
                    onClick={() => void copyText(qrInfo.dockUrl, "Dock URL")}
                  >
                    <Copy size={14} />
                  </button>
                </div>
              </div>
              <div className="eo-row" style={{ alignItems: "center", marginTop: 4 }}>
                <img
                  src={qrInfo.qrDataUrl}
                  alt="Remote Control QR"
                  style={{ width: 120, height: 120, borderRadius: 8 }}
                />
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, marginBottom: 4 }}>
                    রিমোট কন্ট্রোল ও মোবাইল টাচ-ডেক (একই Wi-Fi)
                  </div>
                  <div className="eo-code">{qrInfo.remoteUrl}</div>
                  <div className="eo-code" style={{ marginTop: 6 }}>
                    {qrInfo.touchUrl}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
