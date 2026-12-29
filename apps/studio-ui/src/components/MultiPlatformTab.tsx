import React, { useState } from "react";
import {
  Ban,
  Check,
  Globe,
  Heart,
  MessageCircle,
  Pin,
  Plus,
  Radio,
  Send,
  ShieldAlert,
  Square,
  Trash2,
  X
} from "lucide-react";
import {
  DonationAlertKind,
  MultiPlatformState,
  STREAM_PLATFORM_CATALOG,
  SocialState,
  StreamPlatformId
} from "@kawsar/shared";
import { apiFetch } from "../api.js";

interface Props {
  mp: MultiPlatformState;
  onMpChanged: (next: MultiPlatformState) => void;
  onSocialChanged: (next: SocialState) => void;
  notify: (msg: string) => void;
}

const PLATFORM_COLOR_MAP: Record<StreamPlatformId, string> = {
  facebook: "#1877f2",
  youtube: "#dc2626",
  tiktok: "#e11d48",
  instagram: "#c026d3",
  twitch: "#7c3aed",
  linkedin: "#0284c7",
  kick: "#16a34a",
  x: "#334155",
  custom: "#0ea5e9"
};

export function MultiPlatformTab({ mp, onMpChanged, onSocialChanged, notify }: Props) {
  // Account Add Form
  const [platform, setPlatform] = useState<StreamPlatformId>("facebook");
  const [label, setLabel] = useState("");
  const [handle, setHandle] = useState("");
  const [rtmpUrl, setRtmpUrl] = useState("rtmps://live-api-s.facebook.com:443/rtmp/");
  const [streamKey, setStreamKey] = useState("");
  const [apiToken, setApiToken] = useState("");
  const [liveTargetId, setLiveTargetId] = useState("");
  const [canvas, setCanvas] = useState<"16x9" | "9x16">("16x9");

  // Chat Ingest & Cross-Post Reply
  const [testPlat, setTestPlat] = useState<StreamPlatformId>("youtube");
  const [testAuthor, setTestAuthor] = useState("");
  const [testMsg, setTestMsg] = useState("");
  const [replyText, setReplyText] = useState("");
  const [newBlockedWord, setNewBlockedWord] = useState("");

  // Donation Alert Form
  const [alertKind, setAlertKind] = useState<DonationAlertKind>("bkash_donation");
  const [alertSender, setAlertSender] = useState("রাকিবুল ইসলাম");
  const [alertAmount, setAlertAmount] = useState("৳৫০০");
  const [alertMessage, setAlertMessage] = useState("অসাধারণ সংবাদ পরিবেশনা, এগিয়ে যান কাওসার ভাই!");

  const handlePlatformSelect = (nextPlat: StreamPlatformId) => {
    setPlatform(nextPlat);
    const meta = STREAM_PLATFORM_CATALOG.find((c) => c.id === nextPlat);
    if (meta) {
      setRtmpUrl(meta.defaultRtmpUrl);
      setCanvas(meta.defaultCanvas);
    }
  };

  const updateBroadcast = async (patch: Record<string, unknown>) => {
    const res = await apiFetch("/api/v1/multiplatform/broadcast", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch)
    });
    if (res.ok) {
      onMpChanged(((await res.json()) as { multiplatform: MultiPlatformState }).multiplatform);
    }
  };

  const updateModeration = async (patch: Record<string, unknown>) => {
    const res = await apiFetch("/api/v1/multiplatform/moderation", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch)
    });
    if (res.ok) {
      onMpChanged(((await res.json()) as { multiplatform: MultiPlatformState }).multiplatform);
    }
  };

  const liveCount = mp.accounts.filter((a) => a.status === "live" || a.status === "connecting").length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {/* Row 1: Unified Broadcast Go-Live & All-Platform Connect */}
      <div className="eo-grid-2" style={{ alignItems: "start" }}>
        {/* 1. Unified Broadcast Metadata & Dual-Canvas Simultaneous Go-Live (F-MP-01, F-MP-02) */}
        <div className="eo-card">
          <div className="eo-row" style={{ justifyContent: "space-between" }}>
            <h3>
              <Radio size={16} /> ইউনিফাইড Go-Live (সব প্ল্যাটফর্মে একসাথে)
            </h3>
            <span className={`eo-pill ${mp.broadcast.liveActive ? "live" : "ok"}`}>
              {mp.broadcast.liveActive ? `LIVE (${liveCount} চ্যানেল)` : "STANDBY"}
            </span>
          </div>

          <div className="eo-field">
            <label>ব্রডকাস্ট শিরোনাম (Facebook, YouTube, Twitch ও সব চ্যানেলে)</label>
            <input
              className="eo-input"
              value={mp.broadcast.title}
              onChange={(e) => void updateBroadcast({ title: e.target.value })}
            />
          </div>

          <div className="eo-field">
            <label>বিবরণ (Description)</label>
            <textarea
              rows={2}
              className="eo-textarea"
              value={mp.broadcast.description}
              onChange={(e) => void updateBroadcast({ description: e.target.value })}
            />
          </div>

          <div className="eo-row">
            <select
              className="eo-select"
              style={{ width: "auto", minWidth: 135 }}
              value={mp.broadcast.privacy}
              onChange={(e) => void updateBroadcast({ privacy: e.target.value })}
            >
              <option value="public">Public (সবার জন্য)</option>
              <option value="unlisted">Unlisted (লিংক)</option>
              <option value="private">Private (টেস্ট)</option>
            </select>
            <input
              className="eo-input"
              style={{ flex: 1 }}
              placeholder="১৬:৯ OBS Relay Ingest URL"
              value={mp.broadcast.relayInput16x9Url}
              onChange={(e) => void updateBroadcast({ relayInput16x9Url: e.target.value })}
            />
          </div>

          <div className="eo-row">
            <button
              className={`eo-btn ${mp.broadcast.liveActive ? "danger active" : "primary"}`}
              onClick={async () => {
                if (mp.broadcast.liveActive) {
                  const res = await apiFetch("/api/v1/multiplatform/stop-live", { method: "POST" });
                  if (res.ok) {
                    onMpChanged(
                      ((await res.json()) as { multiplatform: MultiPlatformState }).multiplatform
                    );
                    notify("সব প্ল্যাটফর্মের মাল্টি-স্ট্রিম বন্ধ করা হয়েছে");
                  }
                } else {
                  const res = await apiFetch("/api/v1/multiplatform/go-live", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ simulateOnly: false })
                  });
                  if (res.ok) {
                    const d = (await res.json()) as {
                      note: string;
                      multiplatform: MultiPlatformState;
                    };
                    onMpChanged(d.multiplatform);
                    notify(d.note);
                  }
                }
              }}
            >
              {mp.broadcast.liveActive ? <Square size={14} /> : <Radio size={14} />}
              {mp.broadcast.liveActive ? "সব স্ট্রিম বন্ধ করুন" : "একসাথে Go-Live (FFmpeg)"}
            </button>

            {!mp.broadcast.liveActive && (
              <button
                className="eo-btn"
                onClick={async () => {
                  const res = await apiFetch("/api/v1/multiplatform/go-live", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ simulateOnly: true })
                  });
                  if (res.ok) {
                    const d = (await res.json()) as {
                      note: string;
                      multiplatform: MultiPlatformState;
                    };
                    onMpChanged(d.multiplatform);
                    notify(d.note);
                  }
                }}
              >
                ড্রাই-রান টেস্ট Go-Live
              </button>
            )}
          </div>
        </div>

        {/* 2. All 9 Platforms Account Connect Manager (F-MP-01) */}
        <div className="eo-card">
          <h3>
            <Globe size={16} /> মাল্টি-প্ল্যাটফর্ম কানেক্ট (FB, YT, TikTok, IG, Twitch, LinkedIn, Kick, X)
          </h3>

          <div className="eo-row">
            <select
              className="eo-select"
              style={{ width: "auto", minWidth: 165 }}
              value={platform}
              onChange={(e) => handlePlatformSelect(e.target.value as StreamPlatformId)}
            >
              {STREAM_PLATFORM_CATALOG.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.defaultCanvas})
                </option>
              ))}
            </select>
            <input
              className="eo-input"
              style={{ flex: "1 1 140px" }}
              placeholder="চ্যানেলের নাম (যেমন: পেজ ২)"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
            <select
              className="eo-select"
              style={{ width: "auto", minWidth: 92 }}
              value={canvas}
              onChange={(e) => setCanvas(e.target.value as "16x9" | "9x16")}
            >
              <option value="16x9">16:9</option>
              <option value="9x16">9:16</option>
            </select>
          </div>

          <div className="eo-row">
            <input
              className="eo-input"
              style={{ flex: "2 1 220px" }}
              placeholder="RTMP / RTMPS Server URL"
              value={rtmpUrl}
              onChange={(e) => setRtmpUrl(e.target.value)}
            />
            <input
              className="eo-input"
              style={{ flex: "1 1 130px" }}
              placeholder="Handle (@channel)"
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
            />
          </div>

          <div className="eo-row">
            <input
              type="password"
              className="eo-input"
              style={{ flex: "1 1 200px" }}
              placeholder="Stream Key (মাস্ক ও সুরক্ষিত)"
              value={streamKey}
              onChange={(e) => setStreamKey(e.target.value)}
            />
            <input
              type="password"
              className="eo-input"
              style={{ flex: "1 1 200px" }}
              placeholder="API Key / OAuth Token (ঐচ্ছিক)"
              value={apiToken}
              onChange={(e) => setApiToken(e.target.value)}
            />
          </div>

          <div className="eo-row">
            <input
              className="eo-input"
              style={{ flex: "1 1 220px" }}
              placeholder="Live Chat / Video ID (YouTube / Facebook অটো-পোল)"
              value={liveTargetId}
              onChange={(e) => setLiveTargetId(e.target.value)}
            />
            <button
              className="eo-btn primary"
              onClick={async () => {
                if (!label.trim()) {
                  notify("চ্যানেলের নাম লিখুন");
                  return;
                }
                const res = await apiFetch("/api/v1/multiplatform/accounts", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    platform,
                    label: label.trim(),
                    channelHandle: handle.trim(),
                    rtmpUrl: rtmpUrl.trim(),
                    streamKey: streamKey.trim() || undefined,
                    apiToken: apiToken.trim() || undefined,
                    liveTargetId: liveTargetId.trim() || undefined,
                    canvas,
                    enabledForGoLive: true,
                    chatEnabled: true
                  })
                });
                if (res.ok) {
                  onMpChanged(
                    ((await res.json()) as { multiplatform: MultiPlatformState }).multiplatform
                  );
                  setLabel("");
                  setHandle("");
                  setStreamKey("");
                  setApiToken("");
                  setLiveTargetId("");
                  notify("প্ল্যাটফর্ম অ্যাকাউন্ট নিরাপদভাবে যুক্ত হয়েছে");
                }
              }}
            >
              <Plus size={14} /> যুক্ত করুন
            </button>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 220, overflowY: "auto" }}>
            {mp.accounts.map((acc) => (
              <div key={acc.id} className="eo-list-item">
                <span
                  className="eo-pill"
                  style={{
                    background: PLATFORM_COLOR_MAP[acc.platform],
                    color: "#ffffff",
                    borderColor: "transparent"
                  }}
                >
                  {acc.platform.toUpperCase()} · {acc.canvas}
                </span>
                <div style={{ flex: "1 1 150px" }}>
                  <div style={{ fontWeight: 700, fontSize: 13 }}>
                    {acc.label}{" "}
                    {acc.channelHandle && (
                      <span style={{ color: "#94a3b8", fontWeight: 400 }}>{acc.channelHandle}</span>
                    )}
                  </div>
                  <div style={{ fontSize: 11, color: "#94a3b8" }}>
                    Key: {acc.hasStreamKey ? acc.streamKeyMasked : "নেই"} · Chat:{" "}
                    {acc.chatStatus} {acc.bitrateKbps > 0 ? `· ${acc.bitrateKbps} kbps` : ""}
                  </div>
                </div>
                <span
                  className={`eo-pill ${
                    acc.status === "live"
                      ? "live"
                      : acc.status === "error"
                        ? "warn"
                        : ""
                  }`}
                >
                  {acc.status.toUpperCase()}
                </span>
                <button
                  className={`eo-btn ${acc.chatStatus === "connected" || acc.chatStatus === "polling" ? "primary" : ""}`}
                  style={{ padding: "5px 9px", fontSize: 12 }}
                  onClick={async () => {
                    const active = acc.chatStatus === "connected" || acc.chatStatus === "polling";
                    const res = await apiFetch(
                      `/api/v1/multiplatform/accounts/${acc.id}/chat/${active ? "disconnect" : "connect"}`,
                      { method: "POST" }
                    );
                    if (res.ok) {
                      const d = (await res.json()) as {
                        message?: string;
                        multiplatform: MultiPlatformState;
                      };
                      onMpChanged(d.multiplatform);
                      if (d.message) notify(d.message);
                    }
                  }}
                >
                  {acc.chatStatus === "connected" || acc.chatStatus === "polling"
                    ? "চ্যাট বন্ধ"
                    : "চ্যাট চালু"}
                </button>
                <button
                  className="eo-btn danger"
                  style={{ padding: "5px 8px" }}
                  aria-label="প্ল্যাটফর্ম মুছুন"
                  onClick={async () => {
                    const res = await apiFetch(`/api/v1/multiplatform/accounts/${acc.id}`, {
                      method: "DELETE"
                    });
                    if (res.ok) {
                      onMpChanged(
                        ((await res.json()) as { multiplatform: MultiPlatformState }).multiplatform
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

      {/* Row 2: Unified Multi-Platform Live Chat & Auto-Moderation / Quarantine */}
      <div className="eo-grid-2" style={{ alignItems: "start" }}>
        {/* 3. Unified Live Chat Inbox & Cross-Post Reply (F-MP-03) */}
        <div className="eo-card">
          <h3>
            <MessageCircle size={16} /> ইউনিফাইড অল-প্ল্যাটফর্ম লাইভ চ্যাট ও ক্রস-পোস্ট রিপ্লাই
          </h3>

          <div className="eo-row">
            <select
              className="eo-select"
              style={{ width: "auto", minWidth: 125 }}
              value={testPlat}
              onChange={(e) => setTestPlat(e.target.value as StreamPlatformId)}
            >
              {STREAM_PLATFORM_CATALOG.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <input
              className="eo-input"
              style={{ width: 130 }}
              placeholder="দর্শকের নাম"
              value={testAuthor}
              onChange={(e) => setTestAuthor(e.target.value)}
            />
            <input
              className="eo-input"
              style={{ flex: 1 }}
              placeholder="কমেন্ট টেস্ট (যেমন: দারুণ খবর! বা স্প্যাম লিংক)"
              value={testMsg}
              onChange={(e) => setTestMsg(e.target.value)}
            />
            <button
              className="eo-btn primary"
              onClick={async () => {
                if (!testMsg.trim()) return;
                const res = await apiFetch("/api/v1/multiplatform/chat/ingest", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    platform: testPlat,
                    authorName: testAuthor.trim() || "লাইভ দর্শক",
                    message: testMsg.trim()
                  })
                });
                if (res.ok) {
                  const d = (await res.json()) as {
                    quarantined: boolean;
                    multiplatform: MultiPlatformState;
                  };
                  onMpChanged(d.multiplatform);
                  setTestMsg("");
                  notify(
                    d.quarantined
                      ? "অটো-মডারেশন কমেন্টটি কোয়ারেন্টিনে আটকে দিয়েছে!"
                      : "কমেন্ট ইউনিফাইড ইনবক্সে যুক্ত হয়েছে"
                  );
                }
              }}
            >
              ইনজেস্ট
            </button>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 220, overflowY: "auto" }}>
            {mp.chatInbox.length === 0 ? (
              <div className="eo-code">সব প্ল্যাটফর্মের পরিচ্ছন্ন কমেন্ট এখানে রিয়েল-টাইমে আসবে।</div>
            ) : (
              mp.chatInbox.map((msg) => (
                <div key={msg.id} className="eo-list-item">
                  <span
                    className="eo-pill"
                    style={{
                      background: PLATFORM_COLOR_MAP[msg.platform],
                      color: "#fff",
                      borderColor: "transparent"
                    }}
                  >
                    {msg.platform.toUpperCase()}
                  </span>
                  <div style={{ flex: 1 }}>
                    <strong style={{ fontSize: 12.5 }}>{msg.authorName}</strong>
                    <div style={{ fontSize: 13 }}>{msg.message}</div>
                  </div>
                  <button
                    className="eo-btn primary"
                    style={{ padding: "5px 9px", fontSize: 12 }}
                    onClick={async () => {
                      const res = await apiFetch(`/api/v1/multiplatform/chat/${msg.id}/pin-on-air`, {
                        method: "POST"
                      });
                      if (res.ok) {
                        onSocialChanged(((await res.json()) as { social: SocialState }).social);
                        notify("কমেন্টটি সরাসরি অন-এয়ারে পিন করা হয়েছে!");
                      }
                    }}
                  >
                    <Pin size={13} /> পিন
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="eo-row">
            <input
              className="eo-input"
              style={{ flex: 1 }}
              placeholder="একসাথে সব প্ল্যাটফর্মে রিপ্লাই বা নিউজ লিংক পাঠান..."
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
            />
            <button
              className="eo-btn primary"
              onClick={async () => {
                if (!replyText.trim()) return;
                const res = await apiFetch("/api/v1/multiplatform/chat/reply", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ text: replyText.trim() })
                });
                if (res.ok) {
                  onMpChanged(
                    ((await res.json()) as { multiplatform: MultiPlatformState }).multiplatform
                  );
                  setReplyText("");
                  notify("সব সক্রিয় প্ল্যাটফর্ম চ্যাটে ক্রস-পোস্ট রিপ্লাই পাঠানো হয়েছে!");
                }
              }}
            >
              <Send size={13} /> ক্রস-রিপ্লাই
            </button>
          </div>
        </div>

        {/* 4. Bangla + English Auto-Moderation & Quarantine Queue (F-MP-04) */}
        <div className="eo-card">
          <div className="eo-row" style={{ justifyContent: "space-between" }}>
            <h3>
              <ShieldAlert size={16} /> বাংলা + ইংরেজি অটো-মডারেশন ও কোয়ারেন্টিন
            </h3>
            <span className={`eo-pill ${mp.quarantineQueue.length > 0 ? "warn" : "ok"}`}>
              আটকানো: {mp.quarantineQueue.length}
            </span>
          </div>

          <div className="eo-row">
            <label className="eo-switch">
              <input
                type="checkbox"
                checked={mp.moderation.enabled}
                onChange={(e) => void updateModeration({ enabled: e.target.checked })}
              />
              অটো-মড চালু
            </label>
            <label className="eo-switch">
              <input
                type="checkbox"
                checked={mp.moderation.blockUrls}
                onChange={(e) => void updateModeration({ blockUrls: e.target.checked })}
              />
              স্প্যাম লিংক ব্লক
            </label>
            <label className="eo-switch">
              <input
                type="checkbox"
                checked={mp.moderation.blockRepeatedSpam}
                onChange={(e) => void updateModeration({ blockRepeatedSpam: e.target.checked })}
              />
              ডুপ্লিকেট স্প্যাম ব্লক
            </label>
          </div>

          <div className="eo-row">
            <input
              className="eo-input"
              style={{ flex: 1 }}
              placeholder="নতুন নিষিদ্ধ বাংলা/ইংরেজি শব্দ যোগ করুন..."
              value={newBlockedWord}
              onChange={(e) => setNewBlockedWord(e.target.value)}
            />
            <button
              className="eo-btn"
              onClick={() => {
                const w = newBlockedWord.trim();
                if (!w) return;
                void updateModeration({
                  blockedWords: Array.from(new Set([...mp.moderation.blockedWords, w]))
                });
                setNewBlockedWord("");
              }}
            >
              <Plus size={13} /> ব্লকলিস্টে যোগ
            </button>
          </div>

          <div style={{ fontSize: 11.5, color: "#94a3b8" }}>
            সক্রিয় ফিল্টার শব্দ: {mp.moderation.blockedWords.join(" · ")}
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 190, overflowY: "auto" }}>
            {mp.quarantineQueue.length === 0 ? (
              <div className="eo-code">কোয়ারেন্টিন খালি — কোনো স্প্যাম বা নিষিদ্ধ কমেন্ট আটকায়নি।</div>
            ) : (
              mp.quarantineQueue.map((q) => (
                <div key={q.id} className="eo-list-item">
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 12, color: "#fca5a5", fontWeight: 700 }}>
                      ⚠ {q.flaggedReason} · {q.authorName} ({q.platform})
                    </div>
                    <div style={{ fontSize: 12.5 }}>{q.message}</div>
                  </div>
                  <button
                    className="eo-btn primary"
                    style={{ padding: "4px 8px" }}
                    title="অনুমোদন"
                    onClick={async () => {
                      const res = await apiFetch(`/api/v1/multiplatform/quarantine/${q.id}/resolve`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ action: "approve" })
                      });
                      if (res.ok) {
                        onMpChanged(
                          ((await res.json()) as { multiplatform: MultiPlatformState }).multiplatform
                        );
                      }
                    }}
                  >
                    <Check size={13} />
                  </button>
                  <button
                    className="eo-btn danger"
                    style={{ padding: "4px 8px" }}
                    title="বাতিল"
                    onClick={async () => {
                      const res = await apiFetch(`/api/v1/multiplatform/quarantine/${q.id}/resolve`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ action: "reject" })
                      });
                      if (res.ok) {
                        onMpChanged(
                          ((await res.json()) as { multiplatform: MultiPlatformState }).multiplatform
                        );
                      }
                    }}
                  >
                    <X size={13} />
                  </button>
                  <button
                    className="eo-btn danger"
                    style={{ padding: "4px 8px" }}
                    title="ইউজার ব্যান করুন"
                    onClick={async () => {
                      const res = await apiFetch(`/api/v1/multiplatform/quarantine/${q.id}/resolve`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ action: "ban_author" })
                      });
                      if (res.ok) {
                        onMpChanged(
                          ((await res.json()) as { multiplatform: MultiPlatformState }).multiplatform
                        );
                        notify(`"${q.authorName}"-কে চ্যাট থেকে ব্যান করা হয়েছে`);
                      }
                    }}
                  >
                    <Ban size={13} />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Row 3: SuperChat, Stars, Bits & bKash/Nagad Live Donation Alerts (F-MP-05) */}
      <div className="eo-card">
        <div className="eo-row" style={{ justifyContent: "space-between" }}>
          <h3>
            <Heart size={16} /> লাইভ SuperChat, Facebook Stars, Twitch Bits ও bKash/Nagad ডোনেশন অ্যালার্ট
          </h3>
          {mp.activeAlert && (
            <button
              className="eo-btn danger"
              onClick={async () => {
                const res = await apiFetch("/api/v1/multiplatform/alerts/dismiss", {
                  method: "POST"
                });
                if (res.ok) {
                  onMpChanged(
                    ((await res.json()) as { multiplatform: MultiPlatformState }).multiplatform
                  );
                }
              }}
            >
              চলমান অ্যালার্ট সরান
            </button>
          )}
        </div>

        <div className="eo-row">
          <select
            className="eo-select"
            style={{ width: "auto", minWidth: 185 }}
            value={alertKind}
            onChange={(e) => setAlertKind(e.target.value as DonationAlertKind)}
          >
            <option value="youtube_superchat">YouTube SuperChat</option>
            <option value="facebook_stars">Facebook Stars</option>
            <option value="twitch_bits">Twitch Bits</option>
            <option value="bkash_donation">bKash সাপোর্ট</option>
            <option value="nagad_donation">Nagad সাপোর্ট</option>
            <option value="custom_donation">কাস্টম ডোনেশন</option>
          </select>
          <input
            className="eo-input"
            style={{ width: 170 }}
            placeholder="প্রেরকের নাম"
            value={alertSender}
            onChange={(e) => setAlertSender(e.target.value)}
          />
          <input
            className="eo-input"
            style={{ width: 120 }}
            placeholder="পরিমাণ (৳৫০০ / $10)"
            value={alertAmount}
            onChange={(e) => setAlertAmount(e.target.value)}
          />
          <input
            className="eo-input"
            style={{ flex: 1 }}
            placeholder="শুভেচ্ছা বার্তা..."
            value={alertMessage}
            onChange={(e) => setAlertMessage(e.target.value)}
          />
          <button
            className="eo-btn primary"
            onClick={async () => {
              const res = await apiFetch("/api/v1/multiplatform/alerts/trigger", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  kind: alertKind,
                  senderName: alertSender.trim() || "শুভাকাঙ্ক্ষী",
                  amountDisplay: alertAmount.trim() || "৳৫০০",
                  amountNumeric: 500,
                  message: alertMessage.trim()
                })
              });
              if (res.ok) {
                onMpChanged(
                  ((await res.json()) as { multiplatform: MultiPlatformState }).multiplatform
                );
                notify("অন-এয়ার ডোনেশন / সুপারচ্যাট অ্যালার্ট চালু হয়েছে!");
              }
            }}
          >
            <Heart size={14} /> অ্যালার্ট পর্দায় দেখান
          </button>
        </div>
      </div>
    </div>
  );
}
