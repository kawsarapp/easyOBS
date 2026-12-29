import React, { useState } from "react";
import {
  AlertTriangle,
  Play,
  Plus,
  RotateCcw,
  Send,
  ShieldAlert,
  Smartphone,
  Trash2,
  Volume2
} from "lucide-react";
import { BroadcastState, NewsroomPayload, PanicMode, RundownCue, SoundboardClip } from "@kawsar/shared";
import { apiFetch } from "../api.js";

interface Props {
  cues: RundownCue[];
  clips: SoundboardClip[];
  state: BroadcastState;
  draft: NewsroomPayload;
  touchUrl: string;
  onCuesChanged: (cues: RundownCue[]) => void;
  onStateChanged: (state: BroadcastState) => void;
  onPushLive: () => Promise<void>;
  onUndo: () => Promise<void>;
  onPanic: (mode: PanicMode) => Promise<void>;
  onQuickToggle: (updater: (prev: NewsroomPayload) => NewsroomPayload, pushImmediately?: boolean) => Promise<void>;
  onPlaySfx: (clipId: string) => Promise<void>;
  notify: (msg: string) => void;
  touchOnly?: boolean;
}

export function RundownAndTouchTab({
  cues,
  clips,
  state,
  draft,
  touchUrl,
  onCuesChanged,
  onStateChanged,
  onPushLive,
  onUndo,
  onPanic,
  onQuickToggle,
  onPlaySfx,
  notify,
  touchOnly = false
}: Props) {
  const [title, setTitle] = useState("");
  const [headline, setHeadline] = useState("");
  const [subheadline, setSubheadline] = useState("");
  const [breakingText, setBreakingText] = useState("");
  const [infoCardMode, setInfoCardMode] = useState<"none" | "quote" | "highlights">("none");

  const touchPadSection = (
    <div className="eo-card">
      <div className="eo-row" style={{ justifyContent: "space-between" }}>
        <h3>
          <Smartphone size={16} /> মোবাইল টাচ-ডেক ও কুইক কন্ট্রোল প্যাড (Stream Deck স্টাইল)
        </h3>
        {!touchOnly && (
          <a
            href="/?view=touch"
            target="_blank"
            rel="noreferrer"
            className="eo-btn"
            style={{ textDecoration: "none" }}
          >
            ফুল-স্ক্রিন টাচ প্যাড খুলুন
          </a>
        )}
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))",
          gap: 10
        }}
      >
        <button
          className="eo-btn primary dirty"
          style={{ minHeight: 72, flexDirection: "column" }}
          onClick={() => void onPushLive()}
        >
          <Send size={20} />
          <span>এয়ারে পাঠান</span>
          <small style={{ opacity: 0.8 }}>Ctrl + Enter</small>
        </button>

        <button
          className="eo-btn"
          style={{ minHeight: 72, flexDirection: "column" }}
          disabled={state.undoDepth === 0}
          onClick={() => void onUndo()}
        >
          <RotateCcw size={20} />
          <span>আগেরটি ফেরান ({state.undoDepth})</span>
          <small style={{ opacity: 0.7 }}>Alt + Z</small>
        </button>

        <button
          className={`eo-btn ${draft.badges.breakingEnabled ? "danger active" : ""}`}
          style={{ minHeight: 72, flexDirection: "column" }}
          onClick={() =>
            void onQuickToggle(
              (p) => ({
                ...p,
                badges: {
                  ...p.badges,
                  breakingEnabled: !p.badges.breakingEnabled,
                  breakingText: p.badges.breakingText || p.lowerThird.headline
                }
              }),
              true
            )
          }
        >
          <AlertTriangle size={20} />
          <span>BREAKING {draft.badges.breakingEnabled ? "ON" : "OFF"}</span>
          <small style={{ opacity: 0.7 }}>Alt + B</small>
        </button>

        <button
          className={`eo-btn ${draft.ads.lband.enabled ? "primary" : ""}`}
          style={{ minHeight: 72, flexDirection: "column" }}
          onClick={() =>
            void onQuickToggle(
              (p) => ({
                ...p,
                ads: {
                  ...p.ads,
                  lband: { ...p.ads.lband, enabled: !p.ads.lband.enabled }
                }
              }),
              true
            )
          }
        >
          <span>L-BAND অ্যাড</span>
          <strong>{draft.ads.lband.enabled ? "ON AIR" : "OFF"}</strong>
          <small style={{ opacity: 0.7 }}>Alt + L</small>
        </button>

        <button
          className={`eo-btn ${draft.infoCard.mode === "quote" ? "primary" : ""}`}
          style={{ minHeight: 72, flexDirection: "column" }}
          onClick={() =>
            void onQuickToggle(
              (p) => ({
                ...p,
                infoCard: {
                  ...p.infoCard,
                  mode: p.infoCard.mode === "quote" ? "none" : "quote"
                }
              }),
              true
            )
          }
        >
          <span>উক্তি কার্ড</span>
          <strong>{draft.infoCard.mode === "quote" ? "ON" : "OFF"}</strong>
        </button>

        <button
          className={`eo-btn ${draft.infoCard.mode === "highlights" ? "primary" : ""}`}
          style={{ minHeight: 72, flexDirection: "column" }}
          onClick={() =>
            void onQuickToggle(
              (p) => ({
                ...p,
                infoCard: {
                  ...p.infoCard,
                  mode: p.infoCard.mode === "highlights" ? "none" : "highlights"
                }
              }),
              true
            )
          }
        >
          <span>মূল পয়েন্ট</span>
          <strong>{draft.infoCard.mode === "highlights" ? "ON" : "OFF"}</strong>
        </button>

        <button
          className={`eo-btn danger ${state.panicMode === "hide_all" ? "active" : ""}`}
          style={{ minHeight: 72, flexDirection: "column" }}
          onClick={() =>
            void onPanic(state.panicMode === "hide_all" ? "none" : "hide_all")
          }
        >
          <ShieldAlert size={20} />
          <span>সব হাইড (Panic)</span>
          <small style={{ opacity: 0.8 }}>Alt + H</small>
        </button>

        <button
          className={`eo-btn danger ${state.panicMode === "brb_slate" ? "active" : ""}`}
          style={{ minHeight: 72, flexDirection: "column" }}
          onClick={() =>
            void onPanic(state.panicMode === "brb_slate" ? "none" : "brb_slate")
          }
        >
          <AlertTriangle size={20} />
          <span>BRB স্লেট</span>
        </button>

        {clips.slice(0, 4).map((clip) => (
          <button
            key={clip.id}
            className="eo-btn"
            style={{ minHeight: 72, flexDirection: "column", borderColor: "#38bdf8" }}
            onClick={() => void onPlaySfx(clip.id)}
          >
            <Volume2 size={18} />
            <span>{clip.name}</span>
            <small style={{ opacity: 0.7 }}>SFX</small>
          </button>
        ))}
      </div>
    </div>
  );

  if (touchOnly) {
    return touchPadSection;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {touchPadSection}

      <div className="eo-grid-2">
        {/* Create Rundown Cue */}
        <div className="eo-card">
          <h3>নতুন রানডাউন / স্ক্রিপ্ট কিউ যোগ করুন</h3>
          <div className="eo-field">
            <label>কিউ নাম (যেমন: সংবাদ ১ — প্রধান খবর)</label>
            <input
              className="eo-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="সংবাদ ১ — শিরোনাম"
            />
          </div>
          <div className="eo-field">
            <label>লোয়ার-থার্ড মূল শিরোনাম</label>
            <input
              className="eo-input"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
            />
          </div>
          <div className="eo-field">
            <label>সাব-ক্যাপশন</label>
            <input
              className="eo-input"
              value={subheadline}
              onChange={(e) => setSubheadline(e.target.value)}
            />
          </div>
          <div className="eo-row">
            <input
              className="eo-input"
              style={{ flex: 2 }}
              placeholder="ব্রেকিং টেক্সট (অপশনাল)"
              value={breakingText}
              onChange={(e) => setBreakingText(e.target.value)}
            />
            <select
              className="eo-select"
              style={{ flex: 1 }}
              value={infoCardMode}
              onChange={(e) =>
                setInfoCardMode(e.target.value as "none" | "quote" | "highlights")
              }
            >
              <option value="none">ইনফো কার্ড: বন্ধ</option>
              <option value="quote">উক্তি কার্ড</option>
              <option value="highlights">মূল পয়েন্ট</option>
            </select>
          </div>
          <button
            className="eo-btn primary"
            onClick={async () => {
              if (!title.trim()) {
                notify("কিউ-এর নাম দিন");
                return;
              }
              const res = await apiFetch("/api/v1/rundown", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  title: title.trim(),
                  headline: headline.trim(),
                  subheadline: subheadline.trim(),
                  breakingEnabled: Boolean(breakingText.trim()),
                  breakingText: breakingText.trim(),
                  infoCardMode
                })
              });
              if (res.ok) {
                const data = (await res.json()) as { cues: RundownCue[] };
                onCuesChanged(data.cues);
                setTitle("");
                setHeadline("");
                setSubheadline("");
                setBreakingText("");
                notify("রানডাউন কিউ যোগ হয়েছে");
              }
            }}
          >
            <Plus size={14} /> রানডাউনে যোগ করুন
          </button>
        </div>

        {/* Active Rundown Playlist */}
        <div className="eo-card">
          <div className="eo-row" style={{ justifyContent: "space-between" }}>
            <h3>নিউজ রানডাউন প্লেলিস্ট ({cues.length})</h3>
            <button
              className="eo-btn primary"
              disabled={!cues.some((c) => c.status === "pending")}
              onClick={async () => {
                const res = await apiFetch("/api/v1/rundown/next-live", {
                  method: "POST"
                });
                if (res.ok) {
                  const data = (await res.json()) as {
                    state: BroadcastState;
                    cues: RundownCue[];
                    activeCue: RundownCue;
                  };
                  onStateChanged(data.state);
                  onCuesChanged(data.cues);
                  notify(`অন-এয়ারে গেছে: ${data.activeCue.title}`);
                }
              }}
            >
              <Play size={14} /> Next &amp; Go Live
            </button>
          </div>

          {cues.length === 0 ? (
            <p style={{ color: "#94a3b8" }}>
              অনুষ্ঠান শুরুর আগে এখানে কিউ সাজিয়ে রাখুন, তারপর ১ ক্লিকে Next চেপে চালান।
            </p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {cues.map((cue, idx) => (
                <div key={cue.id} className="eo-list-item">
                  <span className={`eo-pill ${cue.status === "live" ? "live" : cue.status === "done" ? "ok" : ""}`}>
                    #{idx + 1} {cue.status.toUpperCase()}
                  </span>
                  <div style={{ flex: "1 1 180px" }}>
                    <div style={{ fontWeight: 700 }}>{cue.title}</div>
                    {cue.headline && (
                      <div style={{ fontSize: 12, color: "#94a3b8" }}>{cue.headline}</div>
                    )}
                  </div>
                  <button
                    className="eo-btn"
                    onClick={async () => {
                      const res = await apiFetch(`/api/v1/rundown/${cue.id}/cue`, {
                        method: "POST"
                      });
                      if (res.ok) {
                        const data = (await res.json()) as { state: BroadcastState };
                        onStateChanged(data.state);
                        notify(`Preview-এ লোড হয়েছে: ${cue.title}`);
                      }
                    }}
                  >
                    Preview
                  </button>
                  <button
                    className="eo-btn danger"
                    style={{ padding: "6px 8px" }}
                    aria-label="কিউ মুছুন"
                    onClick={async () => {
                      const res = await apiFetch(`/api/v1/rundown/${cue.id}`, {
                        method: "DELETE"
                      });
                      if (res.ok) {
                        const data = (await res.json()) as { cues: RundownCue[] };
                        onCuesChanged(data.cues);
                      }
                    }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
