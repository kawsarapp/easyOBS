import React, { useEffect, useRef, useState } from "react";
import {
  BarChart3,
  Eye,
  MessageSquare,
  Pin,
  PinOff,
  Sliders,
  Volume1
} from "lucide-react";
import { ObsTelemetry, SocialPlatform, SocialState } from "@kawsar/shared";
import { apiFetch } from "../api.js";

interface Props {
  social: SocialState;
  obsTelemetry: ObsTelemetry | null;
  onSocialChanged: (next: SocialState) => void;
  notify: (msg: string) => void;
}

export function SocialAndAudioTab({
  social,
  obsTelemetry,
  onSocialChanged,
  notify
}: Props) {
  const [simAuthor, setSimAuthor] = useState("রাকিবুল ইসলাম");
  const [simPlatform, setSimPlatform] = useState<SocialPlatform>("facebook");
  const [simMessage, setSimMessage] = useState("দুর্দান্ত লাইভ সম্প্রচার! #A");
  const [pollQuestion, setPollQuestion] = useState(social.poll.question);
  const [optALabel, setOptALabel] = useState(social.poll.options[0]?.label ?? "হ্যাঁ (#A)");
  const [optBLabel, setOptBLabel] = useState(social.poll.options[1]?.label ?? "না (#B)");

  // Audio Ducking & A/V Sync Calibrator (F-PROD-09)
  const [duckSource, setDuckSource] = useState("Desktop Audio");
  const [duckPercent, setDuckPercent] = useState(25);
  const [duckDurationSec, setDuckDurationSec] = useState(6);
  const [syncSource, setSyncSource] = useState("Mic/Aux");
  const [syncOffsetMs, setSyncOffsetMs] = useState(0);
  const [clapRunning, setClapRunning] = useState(false);
  const [clapFlash, setClapFlash] = useState(false);
  const clapTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!clapRunning) {
      if (clapTimerRef.current) clearInterval(clapTimerRef.current);
      setClapFlash(false);
      return;
    }

    const triggerPulse = () => {
      setClapFlash(true);
      setTimeout(() => setClapFlash(false), 120);
      try {
        const AudioCtx = window.AudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.frequency.value = 1000;
          g.gain.value = 0.25;
          osc.connect(g);
          g.connect(ctx.destination);
          osc.start();
          osc.stop(ctx.currentTime + 0.06);
          setTimeout(() => void ctx.close(), 150);
        }
      } catch {
        // Ignore if AudioContext blocked
      }
    };

    triggerPulse();
    clapTimerRef.current = setInterval(triggerPulse, 1000);
    return () => {
      if (clapTimerRef.current) clearInterval(clapTimerRef.current);
    };
  }, [clapRunning]);

  const totalViewers = social.viewers.facebookViewers + social.viewers.youtubeViewers;
  const totalVotes = social.poll.options.reduce((s, o) => s + o.votes, 0);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div className="eo-grid-2">
        {/* Live Comment Ingestion & 1-Click On-Screen Pin (F-SOC-01) */}
        <div className="eo-card">
          <div className="eo-row" style={{ justifyContent: "space-between" }}>
            <h3>
              <MessageSquare size={16} /> Facebook ও YouTube লাইভ কমেন্ট পিন
            </h3>
            {social.pinnedComment && (
              <button
                className="eo-btn danger"
                onClick={async () => {
                  const res = await apiFetch("/api/v1/social/comments/unpin", {
                    method: "POST"
                  });
                  if (res.ok) {
                    onSocialChanged(((await res.json()) as { social: SocialState }).social);
                    notify("কমেন্ট আনপিন হয়েছে");
                  }
                }}
              >
                <PinOff size={14} /> আনপিন করুন
              </button>
            )}
          </div>

          <div className="eo-row">
            <select
              className="eo-select"
              style={{ width: 120 }}
              value={simPlatform}
              onChange={(e) => setSimPlatform(e.target.value as SocialPlatform)}
            >
              <option value="facebook">Facebook</option>
              <option value="youtube">YouTube</option>
              <option value="manual">Manual</option>
            </select>
            <input
              className="eo-input"
              style={{ flex: "1 1 130px" }}
              placeholder="দর্শকের নাম"
              value={simAuthor}
              onChange={(e) => setSimAuthor(e.target.value)}
            />
            <input
              className="eo-input"
              style={{ flex: "2 1 180px" }}
              placeholder="কমেন্ট (#A বা #B দিলে পোলে ভোট যোগ হবে)"
              value={simMessage}
              onChange={(e) => setSimMessage(e.target.value)}
            />
            <button
              className="eo-btn primary"
              onClick={async () => {
                if (!simAuthor.trim() || !simMessage.trim()) return;
                const res = await apiFetch("/api/v1/social/comments/ingest", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    platform: simPlatform,
                    authorName: simAuthor.trim(),
                    message: simMessage.trim()
                  })
                });
                if (res.ok) {
                  onSocialChanged(((await res.json()) as { social: SocialState }).social);
                  notify("কমেন্ট যুক্ত হয়েছে");
                }
              }}
            >
              কমেন্ট যোগ
            </button>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 280, overflowY: "auto" }}>
            {social.comments.map((c) => {
              const pinned = social.pinnedComment?.id === c.id;
              return (
                <div key={c.id} className="eo-list-item">
                  <span className={`eo-pill ${c.platform === "facebook" ? "ok" : "live"}`}>
                    {c.platform === "facebook" ? "FB" : c.platform === "youtube" ? "YT" : "MSG"}
                  </span>
                  <div style={{ flex: "1 1 180px" }}>
                    <strong>{c.authorName}:</strong> {c.message}
                  </div>
                  <button
                    className={`eo-btn ${pinned ? "primary" : ""}`}
                    onClick={async () => {
                      const res = await apiFetch(`/api/v1/social/comments/${c.id}/pin`, {
                        method: "POST"
                      });
                      if (res.ok) {
                        onSocialChanged(((await res.json()) as { social: SocialState }).social);
                        notify("কমেন্ট স্ক্রিনে পিন হয়েছে!");
                      }
                    }}
                  >
                    <Pin size={13} /> {pinned ? "Pinned" : "স্ক্রিনে দেখান"}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Live Poll & Unified Viewer Count (F-SOC-02, F-SOC-04) */}
        <div className="eo-card">
          <h3>
            <BarChart3 size={16} /> লাইভ কমেন্ট পোল ও ইউনিফায়েড ভিউয়ার ({totalViewers})
          </h3>

          <div className="eo-row">
            <label className="eo-switch">
              <input
                type="checkbox"
                checked={social.poll.visible}
                onChange={async (e) => {
                  const res = await apiFetch("/api/v1/social/poll", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      poll: { ...social.poll, visible: e.target.checked }
                    })
                  });
                  if (res.ok) onSocialChanged(((await res.json()) as { social: SocialState }).social);
                }}
              />
              স্ক্রিনে পোল দেখান
            </label>
            <label className="eo-switch">
              <input
                type="checkbox"
                checked={social.poll.active}
                onChange={async (e) => {
                  const res = await apiFetch("/api/v1/social/poll", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      poll: { ...social.poll, active: e.target.checked }
                    })
                  });
                  if (res.ok) onSocialChanged(((await res.json()) as { social: SocialState }).social);
                }}
              />
              কমেন্ট থেকে অটো ভোট নিন
            </label>
          </div>

          <input
            className="eo-input"
            value={pollQuestion}
            onChange={(e) => setPollQuestion(e.target.value)}
            placeholder="পোলের প্রশ্ন..."
          />
          <div className="eo-row">
            <input
              className="eo-input"
              style={{ flex: 1 }}
              value={optALabel}
              onChange={(e) => setOptALabel(e.target.value)}
            />
            <input
              className="eo-input"
              style={{ flex: 1 }}
              value={optBLabel}
              onChange={(e) => setOptBLabel(e.target.value)}
            />
            <button
              className="eo-btn primary"
              onClick={async () => {
                const res = await apiFetch("/api/v1/social/poll", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    resetVotes: false,
                    poll: {
                      ...social.poll,
                      question: pollQuestion,
                      options: [
                        { id: "opt_a", label: optALabel, keyword: "#A", votes: social.poll.options[0]?.votes ?? 0 },
                        { id: "opt_b", label: optBLabel, keyword: "#B", votes: social.poll.options[1]?.votes ?? 0 }
                      ]
                    }
                  })
                });
                if (res.ok) {
                  onSocialChanged(((await res.json()) as { social: SocialState }).social);
                  notify("পোল আপডেট হয়েছে");
                }
              }}
            >
              পোল সেভ
            </button>
          </div>

          <div className="eo-row">
            {social.poll.options.map((opt) => (
              <button
                key={opt.id}
                className="eo-btn"
                onClick={async () => {
                  const res = await apiFetch("/api/v1/social/poll/vote", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ optionId: opt.id })
                  });
                  if (res.ok) onSocialChanged(((await res.json()) as { social: SocialState }).social);
                }}
              >
                +১ ভোট: {opt.label} ({opt.votes} / {totalVotes > 0 ? Math.round((opt.votes / totalVotes) * 100) : 0}%)
              </button>
            ))}
          </div>

          {/* Unified Viewer Counter */}
          <div style={{ borderTop: "1px solid var(--border)", paddingTop: 10 }}>
            <div className="eo-row">
              <label className="eo-switch">
                <input
                  type="checkbox"
                  checked={social.viewers.showOnScreen}
                  onChange={async (e) => {
                    const res = await apiFetch("/api/v1/social/viewers", {
                      method: "PUT",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ showOnScreen: e.target.checked })
                    });
                    if (res.ok) onSocialChanged(((await res.json()) as { social: SocialState }).social);
                  }}
                />
                <Eye size={14} /> স্ক্রিনে মোট ভিউয়ার দেখান ({totalViewers})
              </label>
              <span className="eo-pill ok">FB: {social.viewers.facebookViewers}</span>
              <span className="eo-pill live">YT: {social.viewers.youtubeViewers}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Auto Audio Ducking & Interactive A/V Sync Calibrator (F-PROD-09) */}
      <div className="eo-grid-2">
        <div className="eo-card">
          <h3>
            <Volume1 size={16} /> অটো অডিও ডাকিং (Auto Audio Ducking)
          </h3>
          <p style={{ fontSize: 12, color: "#94a3b8" }}>
            হোস্ট কথা বলার সময় ব্যাকগ্রাউন্ড মিউজিক/ডেস্কটপ অডিও সাময়িকভাবে কমিয়ে আবার স্বয়ংক্রিয়ভাবে স্বাভাবিক লেভেলে ফিরিয়ে আনে।
          </p>
          <div className="eo-row">
            <input
              className="eo-input"
              style={{ flex: "1 1 180px" }}
              value={duckSource}
              onChange={(e) => setDuckSource(e.target.value)}
              placeholder="OBS BGM/Audio Input"
            />
            <span className="eo-pill">লেভেল: {duckPercent}%</span>
            <input
              type="range"
              min={10}
              max={70}
              value={duckPercent}
              onChange={(e) => setDuckPercent(Number(e.target.value))}
            />
            <input
              type="number"
              className="eo-input"
              style={{ width: 76 }}
              min={2}
              max={60}
              value={duckDurationSec}
              onChange={(e) => setDuckDurationSec(Number(e.target.value) || 6)}
            />
            <span style={{ fontSize: 12, color: "#94a3b8" }}>সেকেন্ড</span>
            <button
              className="eo-btn primary"
              disabled={!obsTelemetry?.connected}
              onClick={async () => {
                const res = await apiFetch("/api/v1/obs/audio-duck", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    targetInputName: duckSource,
                    duckVolumeMul: duckPercent / 100,
                    durationMs: duckDurationSec * 1000
                  })
                });
                const data = (await res.json()) as { ok?: boolean; error?: string };
                notify(
                  data.ok
                    ? `"${duckSource}" ${duckDurationSec} সেকেন্ডের জন্য ${duckPercent}%-এ ডাউন করা হয়েছে`
                    : `ডাকিং ব্যর্থ: ${data.error}`
                );
              }}
            >
              অডিও ডাক করুন
            </button>
          </div>
        </div>

        <div className="eo-card">
          <h3>
            <Sliders size={16} /> A/V সিঙ্ক ক্যালিব্রেটর (মিলিসেকেন্ড অফসেট)
          </h3>
          <div className="eo-row" style={{ alignItems: "center" }}>
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: 10,
                background: clapFlash ? "#facc15" : "#0f172a",
                border: "2px solid #38bdf8",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 800,
                color: clapFlash ? "#0f172a" : "#94a3b8",
                transition: "background 0.05s"
              }}
            >
              SYNC
            </div>
            <button
              className={`eo-btn ${clapRunning ? "danger active" : "primary"}`}
              onClick={() => setClapRunning((v) => !v)}
            >
              {clapRunning ? "ক্ল্যাপ পালস বন্ধ" : "১-সেকেন্ড ক্ল্যাপ/ফ্ল্যাশ টেস্ট"}
            </button>
            <input
              className="eo-input"
              style={{ flex: 1 }}
              value={syncSource}
              onChange={(e) => setSyncSource(e.target.value)}
              placeholder="OBS Mic/Camera Source"
            />
          </div>
          <div className="eo-row">
            <label style={{ fontSize: 12, color: "#94a3b8" }}>
              Sync Offset: <strong>{syncOffsetMs} ms</strong>
            </label>
            <input
              type="range"
              style={{ flex: 1 }}
              min={-500}
              max={1000}
              step={10}
              value={syncOffsetMs}
              onChange={(e) => setSyncOffsetMs(Number(e.target.value))}
            />
            <button
              className="eo-btn"
              disabled={!obsTelemetry?.connected}
              onClick={async () => {
                const res = await apiFetch("/api/v1/obs/sync-offset", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ sourceName: syncSource, offsetMs: syncOffsetMs })
                });
                const data = (await res.json()) as { ok?: boolean; error?: string };
                notify(
                  data.ok
                    ? `"${syncSource}"-এ ${syncOffsetMs}ms সিঙ্ক অফসেট সেট হয়েছে`
                    : `সিঙ্ক সেট ব্যর্থ: ${data.error}`
                );
              }}
            >
              OBS-এ অ্যাপ্লাই
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
