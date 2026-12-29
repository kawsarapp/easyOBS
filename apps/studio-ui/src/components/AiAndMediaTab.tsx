import React, { useEffect, useRef, useState } from "react";
import {
  Bookmark,
  Captions,
  Download,
  ExternalLink,
  FlipHorizontal2,
  FlipVertical2,
  Mic,
  MicOff,
  Pause,
  Play,
  Plus,
  Radio,
  RotateCcw,
  Scissors,
  Trash2,
  WifiOff
} from "lucide-react";
import { ProductionToolsState, SttProvider } from "@kawsar/shared";
import { apiFetch } from "../api.js";

interface Props {
  production: ProductionToolsState;
  onProductionChanged: (next: ProductionToolsState) => void;
  notify: (msg: string) => void;
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function AiAndMediaTab({ production, onProductionChanged, notify }: Props) {
  const [manualCaption, setManualCaption] = useState("");
  const [sttRunning, setSttRunning] = useState(false);
  const [clipLabel, setClipLabel] = useState("");
  const [clipDuration, setClipDuration] = useState(30);
  const [clipCropMode, setClipCropMode] = useState<"center_crop" | "blur_pad">("center_crop");
  const [clipBusy, setClipBusy] = useState(false);

  const [rtmpName, setRtmpName] = useState("");
  const [rtmpPlatform, setRtmpPlatform] = useState<"facebook" | "youtube" | "custom">("facebook");
  const [rtmpUrl, setRtmpUrl] = useState("rtmps://live-api-s.facebook.com:443/rtmp/");
  const [rtmpKey, setRtmpKey] = useState("");

  const speechRef = useRef<BrowserSpeechRecognition | null>(null);

  useEffect(() => {
    return () => {
      speechRef.current?.stop();
    };
  }, []);

  const toggleBrowserStt = () => {
    if (sttRunning) {
      speechRef.current?.stop();
      speechRef.current = null;
      setSttRunning(false);
      notify("লাইভ স্পিচ-টু-টেক্সট বন্ধ করা হয়েছে");
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Ctor) {
      notify("এই ব্রাউজারে Web Speech API নেই — নিচের ম্যানুয়াল/Whisper পুশ ব্যবহার করুন");
      return;
    }

    const rec = new Ctor();
    rec.lang = production.captions.language;
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (ev) => {
      const last = ev.results[ev.results.length - 1];
      if (!last?.[0]?.transcript) return;
      void apiFetch("/api/v1/captions/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: last[0].transcript,
          isFinal: Boolean(last.isFinal)
        })
      });
    };
    rec.onerror = (ev) => {
      notify(`STT সতর্কতা: ${ev.error}`);
      setSttRunning(false);
    };
    rec.onend = () => {
      setSttRunning(false);
    };
    rec.start();
    speechRef.current = rec;
    setSttRunning(true);
    notify(`লাইভ অটো ক্যাপশন চালু (${production.captions.language})`);
  };

  const updateCaptions = async (patch: Record<string, unknown>) => {
    const res = await apiFetch("/api/v1/captions/config", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch)
    });
    if (res.ok) {
      onProductionChanged(((await res.json()) as { production: ProductionToolsState }).production);
    }
  };

  const updatePrompter = async (patch: Record<string, unknown>) => {
    const res = await apiFetch("/api/v1/teleprompter", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch)
    });
    if (res.ok) {
      onProductionChanged(((await res.json()) as { production: ProductionToolsState }).production);
    }
  };

  const updateSrt = async (patch: Record<string, unknown>, msg?: string) => {
    const res = await apiFetch("/api/v1/streaming/srt", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch)
    });
    if (res.ok) {
      onProductionChanged(((await res.json()) as { production: ProductionToolsState }).production);
      if (msg) notify(msg);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div className="eo-grid-2">
        {/* 1. Real-Time Bangla/English Auto Captions (F-AI-01) */}
        <div className="eo-card">
          <h3>
            <Captions size={16} /> রিয়েল-টাইম বাংলা/ইংরেজি অটো ক্যাপশন (Subtitles)
          </h3>
          <div className="eo-row">
            <label className="eo-switch">
              <input
                type="checkbox"
                checked={production.captions.enabled}
                onChange={(e) => void updateCaptions({ enabled: e.target.checked })}
              />
              অন-এয়ার সাবটাইটেল চালু
            </label>
            <select
              className="eo-select"
              style={{ width: 130 }}
              value={production.captions.language}
              onChange={(e) => void updateCaptions({ language: e.target.value })}
            >
              <option value="bn-BD">বাংলা (bn-BD)</option>
              <option value="en-US">English (en-US)</option>
            </select>
            <select
              className="eo-select"
              style={{ width: "auto", minWidth: 175 }}
              value={production.captions.provider}
              onChange={(e) =>
                void updateCaptions({ provider: e.target.value as SttProvider })
              }
            >
              <option value="browser_speech">Browser Web Speech</option>
              <option value="whisper_local">Local Whisper (Offline)</option>
              <option value="vosk_local">Vosk Local</option>
              <option value="cloud_webhook">Cloud STT API</option>
            </select>
          </div>

          <div className="eo-row">
            <button
              className={`eo-btn ${sttRunning ? "danger active" : "primary"}`}
              onClick={toggleBrowserStt}
            >
              {sttRunning ? <MicOff size={14} /> : <Mic size={14} />}
              {sttRunning ? "লাইভ মাইক STT থামান" : "লাইভ মাইক STT চালু"}
            </button>
            <span style={{ fontSize: 12, color: "#94a3b8" }}>
              ফন্ট: {production.captions.fontSizePx}px
            </span>
            <input
              type="range"
              min={22}
              max={48}
              value={production.captions.fontSizePx}
              onChange={(e) => void updateCaptions({ fontSizePx: Number(e.target.value) })}
            />
            <button
              className="eo-btn"
              onClick={async () => {
                const res = await apiFetch("/api/v1/captions/clear", { method: "POST" });
                if (res.ok) {
                  onProductionChanged(
                    ((await res.json()) as { production: ProductionToolsState }).production
                  );
                }
              }}
            >
              মুছুন
            </button>
          </div>

          <div className="eo-row">
            <input
              className="eo-input"
              style={{ flex: 1 }}
              placeholder="লাইভ সাবটাইটেল লিখুন বা টেস্ট পুশ করুন..."
              value={manualCaption}
              onChange={(e) => setManualCaption(e.target.value)}
            />
            <button
              className="eo-btn primary"
              onClick={async () => {
                if (!manualCaption.trim()) return;
                const res = await apiFetch("/api/v1/captions/push", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ text: manualCaption.trim(), isFinal: true })
                });
                if (res.ok) {
                  onProductionChanged(
                    ((await res.json()) as { production: ProductionToolsState }).production
                  );
                  setManualCaption("");
                  notify("সাবটাইটেল অন-এয়ারে পাঠানো হয়েছে");
                }
              }}
            >
              ক্যাপশন পুশ
            </button>
          </div>
          {production.captions.currentText && (
            <div className="eo-code">সর্বশেষ ক্যাপশন: {production.captions.currentText}</div>
          )}
        </div>

        {/* 2. 1-Click 9:16 Reels / Shorts Clip Maker (F-AI-02) */}
        <div className="eo-card">
          <h3>
            <Scissors size={16} /> ১-ক্লিক ৯:১৬ রিলস / শর্টস ক্লিপ মেকার (FFmpeg)
          </h3>
          <div className="eo-row">
            <input
              className="eo-input"
              style={{ flex: "1 1 160px" }}
              placeholder="হাইলাইটের নাম (যেমন: দুর্দান্ত বক্তব্য)"
              value={clipLabel}
              onChange={(e) => setClipLabel(e.target.value)}
            />
            <select
              className="eo-select"
              style={{ width: 95 }}
              value={clipDuration}
              onChange={(e) => setClipDuration(Number(e.target.value))}
            >
              <option value={15}>১৫ সে.</option>
              <option value={30}>৩০ সে.</option>
              <option value={60}>৬০ সে.</option>
            </select>
            <select
              className="eo-select"
              style={{ width: "auto", minWidth: 162 }}
              value={clipCropMode}
              onChange={(e) =>
                setClipCropMode(e.target.value as "center_crop" | "blur_pad")
              }
            >
              <option value="center_crop">Center Crop 9:16</option>
              <option value="blur_pad">Blur Pad 9:16</option>
            </select>
          </div>

          <button
            className="eo-btn primary"
            disabled={clipBusy}
            onClick={async () => {
              setClipBusy(true);
              try {
                const res = await apiFetch("/api/v1/clips/bookmark", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    label: clipLabel.trim() || undefined,
                    durationSec: clipDuration,
                    cropMode: clipCropMode,
                    autoRenderNow: true
                  })
                });
                if (res.ok) {
                  const data = (await res.json()) as {
                    bookmark: { status: string; label: string };
                    state: ProductionToolsState;
                  };
                  onProductionChanged(data.state);
                  setClipLabel("");
                  notify(
                    data.bookmark.status === "ready"
                      ? `৯:১৬ রিলস ক্লিপ প্রস্তুত: ${data.bookmark.label}`
                      : `ক্লিপ স্ট্যাটাস: ${data.bookmark.status}`
                  );
                }
              } finally {
                setClipBusy(false);
              }
            }}
          >
            <Bookmark size={14} />{" "}
            {clipBusy ? "FFmpeg ৯:১৬ রেন্ডার হচ্ছে..." : "Bookmark ও ৯:১৬ রিলস ক্লিপ বানান"}
          </button>

          <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 190, overflowY: "auto" }}>
            {production.bookmarks.map((bm) => (
              <div key={bm.id} className="eo-list-item">
                <span className={`eo-pill ${bm.status === "ready" ? "ok" : bm.status === "error" ? "live" : "warn"}`}>
                  {bm.status}
                </span>
                <span style={{ flex: "1 1 130px", fontWeight: 600 }}>{bm.label}</span>
                {bm.outputUrl && (
                  <a
                    href={bm.outputUrl}
                    download={bm.outputFilename}
                    className="eo-btn primary"
                    style={{ textDecoration: "none", padding: "5px 10px" }}
                  >
                    <Download size={13} /> MP4
                  </a>
                )}
                <button
                  className="eo-btn danger"
                  style={{ padding: "5px 8px" }}
                  aria-label="ক্লিপ মুছুন"
                  onClick={async () => {
                    const res = await apiFetch(`/api/v1/clips/${bm.id}`, { method: "DELETE" });
                    if (res.ok) {
                      onProductionChanged(
                        ((await res.json()) as { production: ProductionToolsState }).production
                      );
                    }
                  }}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 3. Synchronized Mirrored Teleprompter Producer (F-AI-03) */}
      <div className="eo-card">
        <div className="eo-row" style={{ justifyContent: "space-between" }}>
          <h3>টেলিপ্রম্পটার প্রডিউসার কন্ট্রোল (সিঙ্কড ও মিররড অ্যাঙ্কর ভিউ)</h3>
          <a
            href="/?view=prompter"
            target="_blank"
            rel="noreferrer"
            className="eo-btn primary"
            style={{ textDecoration: "none" }}
          >
            <ExternalLink size={14} /> অ্যাঙ্কর টেলিপ্রম্পটার খুলুন
          </a>
        </div>

        <div className="eo-row">
          <button
            className={`eo-btn ${production.teleprompter.scrolling ? "danger active" : "primary"}`}
            onClick={() =>
              void updatePrompter({ scrolling: !production.teleprompter.scrolling })
            }
          >
            {production.teleprompter.scrolling ? <Pause size={14} /> : <Play size={14} />}
            {production.teleprompter.scrolling ? "স্ক্রল থামান" : "স্ক্রল চালু করুন"}
          </button>

          <button
            className="eo-btn"
            onClick={() =>
              void updatePrompter({ scrolling: false, scrollPositionPx: 0 })
            }
          >
            <RotateCcw size={14} /> শুরুতে নিন
          </button>

          <button
            className={`eo-btn ${production.teleprompter.mirrorHorizontal ? "primary" : ""}`}
            onClick={() =>
              void updatePrompter({
                mirrorHorizontal: !production.teleprompter.mirrorHorizontal
              })
            }
          >
            <FlipHorizontal2 size={14} /> মিরর (H)
          </button>

          <button
            className={`eo-btn ${production.teleprompter.mirrorVertical ? "primary" : ""}`}
            onClick={() =>
              void updatePrompter({
                mirrorVertical: !production.teleprompter.mirrorVertical
              })
            }
          >
            <FlipVertical2 size={14} /> ফ্লিপ (V)
          </button>

          <span style={{ fontSize: 12, color: "#94a3b8" }}>
            স্পিড: {production.teleprompter.speedPxPerSec}px/s
          </span>
          <input
            type="range"
            min={10}
            max={150}
            value={production.teleprompter.speedPxPerSec}
            onChange={(e) =>
              void updatePrompter({ speedPxPerSec: Number(e.target.value) })
            }
          />
          <span style={{ fontSize: 12, color: "#94a3b8" }}>
            ফন্ট: {production.teleprompter.fontSizePx}px
          </span>
          <input
            type="range"
            min={30}
            max={100}
            value={production.teleprompter.fontSizePx}
            onChange={(e) =>
              void updatePrompter({ fontSizePx: Number(e.target.value) })
            }
          />
        </div>

        <textarea
          rows={5}
          className="eo-textarea"
          value={production.teleprompter.script}
          onChange={(e) => void updatePrompter({ script: e.target.value })}
          placeholder="এখানে নিউজ প্রেজেন্টারের বাংলা/ইংরেজি স্ক্রিপ্ট লিখুন..."
        />
      </div>

      {/* 4. Multi-Destination RTMP, Clean/Dirty Recording & SRT Field Fallback Slate */}
      <div className="eo-grid-2">
        <div className="eo-card">
          <h3>
            <Radio size={16} /> মাল্টি-ডেস্টিনেশন স্ট্রিমিং (FB + YT + RTMP) ও ক্লিন/ডার্টি রেকর্ডিং
          </h3>

          <div className="eo-row">
            <label style={{ fontSize: 12, color: "#94a3b8" }}>লোকাল রেকর্ডিং মোড:</label>
            <select
              className="eo-select"
              style={{ width: "auto" }}
              value={production.cleanDirtyRecordingMode}
              onChange={async (e) => {
                const res = await apiFetch("/api/v1/streaming/recording-mode", {
                  method: "PUT",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ mode: e.target.value })
                });
                if (res.ok) {
                  onProductionChanged(
                    ((await res.json()) as { production: ProductionToolsState }).production
                  );
                }
              }}
            >
              <option value="clean_and_dirty">ক্লিন ফিড (ওভারলে ছাড়া) + ডার্টি ফিড (ওভারলেসহ)</option>
              <option value="dirty_only">শুধু ডার্টি ফিড (ওভারলেসহ)</option>
            </select>
          </div>

          <div className="eo-row">
            <input
              className="eo-input"
              style={{ flex: "1 1 160px" }}
              placeholder="নাম (যেমন: পেজ ২)"
              value={rtmpName}
              onChange={(e) => setRtmpName(e.target.value)}
            />
            <select
              className="eo-select"
              style={{ width: "auto", minWidth: 130 }}
              value={rtmpPlatform}
              onChange={(e) => {
                const p = e.target.value as "facebook" | "youtube" | "custom";
                setRtmpPlatform(p);
                if (p === "facebook") setRtmpUrl("rtmps://live-api-s.facebook.com:443/rtmp/");
                else if (p === "youtube") setRtmpUrl("rtmp://a.rtmp.youtube.com/live2/");
              }}
            >
              <option value="facebook">Facebook</option>
              <option value="youtube">YouTube</option>
              <option value="custom">Custom RTMP</option>
            </select>
          </div>
          <div className="eo-row">
            <input
              className="eo-input"
              style={{ flex: "2 1 240px" }}
              placeholder="RTMP Server URL"
              value={rtmpUrl}
              onChange={(e) => setRtmpUrl(e.target.value)}
            />
            <input
              type="password"
              className="eo-input"
              style={{ flex: "1 1 140px" }}
              placeholder="Stream Key"
              value={rtmpKey}
              onChange={(e) => setRtmpKey(e.target.value)}
            />
            <button
              className="eo-btn primary"
              onClick={async () => {
                if (!rtmpName.trim() || !rtmpUrl.trim()) return;
                const res = await apiFetch("/api/v1/streaming/destinations", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    name: rtmpName.trim(),
                    platform: rtmpPlatform,
                    rtmpUrl: rtmpUrl.trim(),
                    streamKey: rtmpKey.trim() || undefined,
                    enabled: true
                  })
                });
                if (res.ok) {
                  onProductionChanged(
                    ((await res.json()) as { production: ProductionToolsState }).production
                  );
                  setRtmpName("");
                  setRtmpKey("");
                  notify("RTMP ডেস্টিনেশন সেভ হয়েছে (Stream Key নিরাপদভাবে মাস্ক করা হয়েছে)");
                }
              }}
            >
              <Plus size={14} /> যোগ
            </button>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {production.rtmpDestinations.map((dest) => (
              <div key={dest.id} className="eo-list-item">
                <span className={`eo-pill ${dest.enabled ? "ok" : ""}`}>
                  {dest.platform.toUpperCase()}
                </span>
                <div style={{ flex: "1 1 160px" }}>
                  <strong>{dest.name}</strong>
                  <div style={{ fontSize: 11, color: "#94a3b8" }}>
                    {dest.rtmpUrl} {dest.streamKeyMasked ? `(${dest.streamKeyMasked})` : "(No key)"}
                  </div>
                </div>
                <button
                  className="eo-btn danger"
                  style={{ padding: "5px 8px" }}
                  aria-label="RTMP মুছুন"
                  onClick={async () => {
                    const res = await apiFetch(`/api/v1/streaming/destinations/${dest.id}`, {
                      method: "DELETE"
                    });
                    if (res.ok) {
                      onProductionChanged(
                        ((await res.json()) as { production: ProductionToolsState }).production
                      );
                    }
                  }}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* SRT Field Ingest & Fallback Slate (F-PROD-05) */}
        <div className="eo-card">
          <h3>
            <WifiOff size={16} /> SRT ফিল্ড ইনজেস্ট ও অটো ফলব্যাক স্লেট (৪জি রিপোর্টার)
          </h3>
          <div className="eo-row">
            <label className="eo-switch">
              <input
                type="checkbox"
                checked={production.srt.enabled}
                onChange={(e) => void updateSrt({ enabled: e.target.checked })}
              />
              SRT অটো-ফলব্যাক সক্রিয়
            </label>
            <span
              className={`eo-pill ${
                production.srt.signalStatus === "connected"
                  ? "ok"
                  : production.srt.signalStatus === "reconnecting"
                    ? "live"
                    : ""
              }`}
            >
              Signal: {production.srt.signalStatus.toUpperCase()}
            </span>
          </div>

          <div className="eo-field">
            <label>SRT Listener URL (OBS Media Source / Larix Broadcaster)</label>
            <input
              className="eo-input"
              value={production.srt.listenUrl}
              onChange={(e) => void updateSrt({ listenUrl: e.target.value })}
            />
          </div>

          <div className="eo-field">
            <label>ফলব্যাক স্লেট শিরোনাম (সিগন্যাল ড্রপ করলে দেখাবে)</label>
            <input
              className="eo-input"
              value={production.srt.fallbackTitle}
              onChange={(e) => void updateSrt({ fallbackTitle: e.target.value })}
            />
          </div>

          <div className="eo-row">
            <button
              className={`eo-btn danger ${production.srt.fallbackSlateActive ? "active" : ""}`}
              onClick={() =>
                void updateSrt(
                  {
                    enabled: true,
                    signalStatus: production.srt.fallbackSlateActive
                      ? "connected"
                      : "reconnecting",
                    fallbackSlateActive: !production.srt.fallbackSlateActive
                  },
                  production.srt.fallbackSlateActive
                    ? "SRT সিগন্যাল স্বাভাবিক — ফলব্যাক স্লেট বন্ধ"
                    : "SRT ফলব্যাক স্লেট অন-এয়ারে চালু হয়েছে!"
                )
              }
            >
              {production.srt.fallbackSlateActive
                ? "সিগন্যাল ফিরেছে (স্লেট বন্ধ)"
                : "সিগন্যাল ড্রপ সিমুলেট (ফলব্যাক স্লেট)"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
