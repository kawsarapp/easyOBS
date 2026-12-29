import React, { useState } from "react";
import {
  Bot,
  CheckCircle2,
  Cloud,
  Copy,
  Download,
  Flame,
  Languages,
  Send,
  Sparkles,
  Square,
  Video,
  Wand2,
  X
} from "lucide-react";
import {
  AiDirectorMojoState,
  BroadcastState,
  ProductionToolsState,
  StudioRoomState
} from "@kawsar/shared";
import { apiFetch } from "../api.js";

interface Props {
  ai: AiDirectorMojoState;
  room: StudioRoomState | null;
  onAiChanged: (next: AiDirectorMojoState) => void;
  onStateChanged: (next: BroadcastState) => void;
  onProductionChanged: (next: ProductionToolsState) => void;
  copyText: (text: string, label: string) => void;
  notify: (msg: string) => void;
}

export function AiDirectorAndMojoTab({
  ai,
  room,
  onAiChanged,
  onStateChanged,
  onProductionChanged,
  copyText,
  notify
}: Props) {
  const [rawNews, setRawNews] = useState(
    "ঢাকায় আজ শুরু হলো জাতীয় ডিজিটাল ব্রডকাস্ট সম্মেলন। দেশের ৬৪ জেলা থেকে সংবাদকর্মী ও কন্টেন্ট নির্মাতারা এতে অংশ নিচ্ছেন। নতুন প্রজন্মের সহজ লাইভ সম্প্রচারের জন্য easyOBS ব্যাপক প্রশংসা কুড়িয়েছে।"
  );
  const [newsUrl, setNewsUrl] = useState("");
  const [genBusy, setGenBusy] = useState(false);

  const [bilingualText, setBilingualText] = useState(
    "ব্রেকিং নিউজ: ঢাকা থেকে সরাসরি সংবাদ পরিবেশনায় স্বাগতম"
  );

  const [viralCaption, setViralCaption] = useState("ছক্কা! দুর্দান্ত ব্যাটিং — easyOBS লাইভ");
  const [viralBusy, setViralBusy] = useState(false);

  const [tgToken, setTgToken] = useState("");
  const [mojoReporter, setMojoReporter] = useState("মাহমুদ (চট্টগ্রাম)");
  const [mojoLocation, setMojoLocation] = useState("চট্টগ্রাম ব্যুরো");
  const [mojoText, setMojoText] = useState(
    "চট্টগ্রাম বন্দরে নতুন অটোমেটেড টার্মিনাল আনুষ্ঠানিকভাবে চালু হয়েছে।"
  );
  const [tunnelProvider, setTunnelProvider] = useState<"cloudflare" | "tailscale">("cloudflare");

  const updateDirector = async (patch: Record<string, unknown>) => {
    const res = await apiFetch("/api/v1/aidirector/director", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch)
    });
    if (res.ok) {
      onAiChanged(((await res.json()) as { aidirector: AiDirectorMojoState }).aidirector);
    }
  };

  const updateWhisper = async (patch: Record<string, unknown>) => {
    const res = await apiFetch("/api/v1/aidirector/whisper", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch)
    });
    if (res.ok) {
      onAiChanged(((await res.json()) as { aidirector: AiDirectorMojoState }).aidirector);
    }
  };

  const guestsOnStage = room?.participants.filter((p) => p.stageStatus === "on_stage") ?? [];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {/* Row 1: AI Auto Camera Director & AI News Script/Ticker/SEO Generator */}
      <div className="eo-grid-2" style={{ alignItems: "start" }}>
        {/* 1. AI Auto Camera / Speaker Director (F-AI-04) */}
        <div className="eo-card">
          <div className="eo-row" style={{ justifyContent: "space-between" }}>
            <h3>
              <Video size={16} /> AI অটো ক্যামেরা ও স্পিকার ডিরেক্টর
            </h3>
            <span className={`eo-pill ${ai.director.enabled ? "ok" : ""}`}>
              {ai.director.enabled ? `সক্রিয় (${ai.director.switchCount} সুইচ)` : "বন্ধ"}
            </span>
          </div>

          <div className="eo-row">
            <label className="eo-switch">
              <input
                type="checkbox"
                checked={ai.director.enabled}
                onChange={(e) => void updateDirector({ enabled: e.target.checked })}
              />
              অটো-ডিরেক্টর চালু
            </label>
            <label className="eo-switch">
              <input
                type="checkbox"
                checked={ai.director.switchGuestSpotlight}
                onChange={(e) => void updateDirector({ switchGuestSpotlight: e.target.checked })}
              />
              গেস্ট স্পটলাইট
            </label>
            <label className="eo-switch">
              <input
                type="checkbox"
                checked={ai.director.switchObsScenes}
                onChange={(e) => void updateDirector({ switchObsScenes: e.target.checked })}
              />
              OBS সিন সুইচ
            </label>
          </div>

          <div className="eo-row">
            <span style={{ fontSize: 12, color: "#94a3b8" }}>
              কুলডাউন (হিস্টেরেসিস): {ai.director.cooldownSeconds} সেকেন্ড
            </span>
            <input
              type="range"
              min={1}
              max={15}
              value={ai.director.cooldownSeconds}
              onChange={(e) => void updateDirector({ cooldownSeconds: Number(e.target.value) })}
            />
          </div>

          <div className="eo-row">
            <button
              className="eo-btn primary"
              onClick={async () => {
                const target = guestsOnStage[0] ?? {
                  peerId: "kawsar_host_1",
                  name: "উপস্থাপক কাওসার"
                };
                if (!ai.director.enabled) {
                  await updateDirector({ enabled: true });
                }
                const res = await apiFetch("/api/v1/aidirector/director/simulate-speaker", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    peerId: target.peerId,
                    peerName: target.name,
                    forceNow: true
                  })
                });
                if (res.ok) {
                  const d = (await res.json()) as {
                    switched: boolean;
                    aidirector: AiDirectorMojoState;
                  };
                  onAiChanged(d.aidirector);
                  notify(`AI ডিরেক্টর স্পটলাইট সুইচ করেছে: ${target.name}`);
                }
              }}
            >
              <Sparkles size={14} /> অটো-সুইচ টেস্ট করুন
            </button>
          </div>

          <div className="eo-code">
            সর্বশেষ স্পিকার:{" "}
            {ai.director.lastSwitchedPeerName
              ? `${ai.director.lastSwitchedPeerName} (মোট সুইচ: ${ai.director.switchCount})`
              : "এখনো কোনো স্পিকার সুইচ হয়নি"}
          </div>
        </div>

        {/* 2. AI Instant News Script, Ticker & SEO Generator (F-AI-05) */}
        <div className="eo-card">
          <h3>
            <Wand2 size={16} /> AI নিউজ স্ক্রিপ্ট, টিকার ও YouTube/FB SEO জেনারেটর
          </h3>

          <div className="eo-field">
            <label>সংবাদ নোট বা খবরের মূল পয়েন্ট লিখুন (বাংলা / ইংরেজি)</label>
            <textarea
              rows={3}
              className="eo-textarea"
              value={rawNews}
              onChange={(e) => setRawNews(e.target.value)}
            />
          </div>

          <div className="eo-row">
            <input
              className="eo-input"
              style={{ flex: 1 }}
              placeholder="অথবা নিউজ আর্টিকেল URL দিন (ঐচ্ছিক)"
              value={newsUrl}
              onChange={(e) => setNewsUrl(e.target.value)}
            />
            <button
              className="eo-btn primary"
              disabled={genBusy}
              onClick={async () => {
                setGenBusy(true);
                try {
                  const res = await apiFetch("/api/v1/aidirector/news/generate", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      rawText: rawNews,
                      sourceUrl: newsUrl.trim() || undefined
                    })
                  });
                  if (res.ok) {
                    onAiChanged(
                      ((await res.json()) as { aidirector: AiDirectorMojoState }).aidirector
                    );
                    notify("AI হেডলাইন, টিকার, প্রম্পটার স্ক্রিপ্ট ও SEO তৈরি হয়েছে!");
                  }
                } finally {
                  setGenBusy(false);
                }
              }}
            >
              <Wand2 size={14} /> {genBusy ? "তৈরি হচ্ছে..." : "AI ড্রাফট বানান"}
            </button>
          </div>

          {ai.newsDraft.headline && (
            <>
              <div className="eo-code">
                <div>
                  <strong>হেডলাইন:</strong> {ai.newsDraft.headline}
                </div>
                <div>
                  <strong>YouTube SEO:</strong> {ai.newsDraft.youtubeTitle}
                </div>
                <div>
                  <strong>টিকার ({ai.newsDraft.tickers.length}টি):</strong>{" "}
                  {ai.newsDraft.tickers.slice(0, 2).join(" ◆ ")}
                </div>
              </div>
              <div className="eo-row">
                <button
                  className="eo-btn primary"
                  onClick={async () => {
                    const res = await apiFetch("/api/v1/aidirector/news/apply", {
                      method: "POST"
                    });
                    if (res.ok) {
                      const d = (await res.json()) as {
                        state: BroadcastState;
                        production: ProductionToolsState;
                      };
                      onStateChanged(d.state);
                      onProductionChanged(d.production);
                      notify("প্রিভিউ হেডলাইন, টিকার ও টেলিপ্রম্পটারে প্রয়োগ হয়েছে!");
                    }
                  }}
                >
                  <CheckCircle2 size={14} /> প্রিভিউ ও টেলিপ্রম্পটারে প্রয়োগ করুন
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Row 2: Offline Whisper.cpp + Bilingual Subtitles & Viral Burned-In Bangla 9:16 Reels */}
      <div className="eo-grid-2" style={{ alignItems: "start" }}>
        {/* 3. Offline Whisper.cpp Bridge & Live Bangla<->English Subtitles (F-AI-06) */}
        <div className="eo-card">
          <div className="eo-row" style={{ justifyContent: "space-between" }}>
            <h3>
              <Languages size={16} /> অফলাইন Whisper.cpp ও বাংলা↔ইংরেজি দ্বিভাষিক সাবটাইটেল
            </h3>
            <span className={`eo-pill ${ai.whisper.whisperStatus === "connected" ? "ok" : ""}`}>
              Whisper: {ai.whisper.whisperStatus.toUpperCase()}
            </span>
          </div>

          <div className="eo-row">
            <label className="eo-switch">
              <input
                type="checkbox"
                checked={ai.whisper.bilingualEnabled}
                onChange={(e) => void updateWhisper({ bilingualEnabled: e.target.checked })}
              />
              অন-এয়ার দ্বিভাষিক অনুবাদ চালু
            </label>
            <select
              className="eo-select"
              style={{ width: "auto", minWidth: 155 }}
              value={`${ai.whisper.sourceLang}-${ai.whisper.targetLang}`}
              onChange={(e) => {
                const [s, t] = e.target.value.split("-") as ["bn" | "en", "bn" | "en"];
                void updateWhisper({ sourceLang: s, targetLang: t });
              }}
            >
              <option value="bn-en">বাংলা → English</option>
              <option value="en-bn">English → বাংলা</option>
            </select>
          </div>

          <div className="eo-row">
            <input
              className="eo-input"
              style={{ flex: 1 }}
              value={ai.whisper.whisperServerUrl}
              onChange={(e) => void updateWhisper({ whisperServerUrl: e.target.value })}
              placeholder="http://127.0.0.1:8080/inference"
            />
            <button
              className="eo-btn"
              onClick={async () => {
                const res = await apiFetch("/api/v1/aidirector/whisper/check", {
                  method: "POST"
                });
                if (res.ok) {
                  const d = (await res.json()) as {
                    online: boolean;
                    aidirector: AiDirectorMojoState;
                  };
                  onAiChanged(d.aidirector);
                  notify(
                    d.online
                      ? "লোকাল Whisper.cpp সার্ভার কানেক্ট হয়েছে!"
                      : "লোকাল Whisper.cpp চালু নেই (অফলাইন গ্লসারি মোড প্রস্তুত)"
                  );
                }
              }}
            >
              Whisper চেক
            </button>
          </div>

          <div className="eo-row">
            <input
              className="eo-input"
              style={{ flex: 1 }}
              value={bilingualText}
              onChange={(e) => setBilingualText(e.target.value)}
            />
            <button
              className="eo-btn primary"
              onClick={async () => {
                if (!bilingualText.trim()) return;
                const res = await apiFetch("/api/v1/aidirector/whisper/bilingual-push", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ text: bilingualText.trim() })
                });
                if (res.ok) {
                  const d = (await res.json()) as {
                    production: ProductionToolsState;
                    aidirector: AiDirectorMojoState;
                  };
                  onProductionChanged(d.production);
                  onAiChanged(d.aidirector);
                  notify("দ্বিভাষিক (বাংলা + English) সাবটাইটেল অন-এয়ারে পাঠানো হয়েছে!");
                }
              }}
            >
              দ্বিভাষিক পুশ
            </button>
          </div>

          {ai.whisper.secondaryText && (
            <div className="eo-code">অনূদিত ২য় লাইন: {ai.whisper.secondaryText}</div>
          )}
        </div>

        {/* 4. AI Viral Moment Detector & Burned-In Bangla Captioned 9:16 Reels (F-AI-07) */}
        <div className="eo-card">
          <h3>
            <Flame size={16} /> ভাইরাল মোমেন্ট ও বোল্ড বাংলা ক্যাপশনসহ ৯:১৬ রিলস (FFmpeg ASS)
          </h3>

          <div className="eo-row">
            <input
              className="eo-input"
              style={{ flex: 1 }}
              placeholder="ভিডিওর গায়ে বার্ন-ইন বাংলা ক্যাপশন..."
              value={viralCaption}
              onChange={(e) => setViralCaption(e.target.value)}
            />
            <button
              className="eo-btn primary"
              disabled={viralBusy}
              onClick={async () => {
                if (!viralCaption.trim()) return;
                setViralBusy(true);
                try {
                  const res = await apiFetch("/api/v1/aidirector/viral-reel", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      captionText: viralCaption.trim(),
                      durationSec: 4,
                      autoRender: true
                    })
                  });
                  if (res.ok) {
                    const d = (await res.json()) as {
                      event: { status: string };
                      aidirector: AiDirectorMojoState;
                    };
                    onAiChanged(d.aidirector);
                    notify(
                      d.event.status === "ready"
                        ? "বোল্ড বাংলা ক্যাপশনসহ ৯:১৬ ভাইরাল রিলস প্রস্তুত!"
                        : `রেন্ডার স্ট্যাটাস: ${d.event.status}`
                    );
                  }
                } finally {
                  setViralBusy(false);
                }
              }}
            >
              <Flame size={14} /> {viralBusy ? "বার্ন-ইন হচ্ছে..." : "ভাইরাল রিলস বানান"}
            </button>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 170, overflowY: "auto" }}>
            {ai.viral.events.length === 0 ? (
              <div className="eo-code">
                বাণ্ডেল করা Noto Sans Bengali ফন্ট দিয়ে সরাসরি ১০৮০×১৯২০ MP4-এ বোল্ড বাংলা ক্যাপশন বার্ন হবে।
              </div>
            ) : (
              ai.viral.events.map((ev) => (
                <div key={ev.id} className="eo-list-item">
                  <span className={`eo-pill ${ev.status === "ready" ? "ok" : "warn"}`}>
                    {ev.status}
                  </span>
                  <span style={{ flex: 1, fontWeight: 600, fontSize: 12.5 }}>{ev.captionText}</span>
                  {ev.clipUrl && (
                    <a
                      href={ev.clipUrl}
                      download={ev.clipFilename}
                      className="eo-btn primary"
                      style={{ textDecoration: "none", padding: "5px 9px", fontSize: 12 }}
                    >
                      <Download size={13} /> MP4
                    </a>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Row 3: Telegram / WhatsApp MoJo Reporter Bot & 1-Click Zero-Config HTTPS Tunnel */}
      <div className="eo-grid-2" style={{ alignItems: "start" }}>
        {/* 5. Telegram & WhatsApp Field Reporter Ingest Bot (F-MOJO-01) */}
        <div className="eo-card">
          <div className="eo-row" style={{ justifyContent: "space-between" }}>
            <h3>
              <Bot size={16} /> Telegram / WhatsApp ফিল্ড রিপোর্টার (MoJo) বট কিউ
            </h3>
            <span className={`eo-pill ${ai.mojo.telegramStatus === "polling" ? "ok" : ""}`}>
              TG: {ai.mojo.telegramStatus.toUpperCase()}
            </span>
          </div>

          <div className="eo-row">
            <input
              type="password"
              className="eo-input"
              style={{ flex: 1 }}
              placeholder="Telegram Bot Token (BotFather থেকে, ঐচ্ছিক)"
              value={tgToken}
              onChange={(e) => setTgToken(e.target.value)}
            />
            <button
              className="eo-btn"
              onClick={async () => {
                const res = await apiFetch("/api/v1/mojo/config", {
                  method: "PUT",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    telegramBotToken: tgToken.trim() || undefined,
                    telegramEnabled: !ai.mojo.telegramEnabled
                  })
                });
                if (res.ok) {
                  onAiChanged(
                    ((await res.json()) as { aidirector: AiDirectorMojoState }).aidirector
                  );
                  setTgToken("");
                  notify("Telegram MoJo বট কনফিগারেশন আপডেট হয়েছে");
                }
              }}
            >
              {ai.mojo.telegramEnabled ? "পোলার বন্ধ" : "সেভ ও চালু"}
            </button>
          </div>

          <div className="eo-row">
            <input
              className="eo-input"
              style={{ flex: "1 1 130px" }}
              placeholder="রিপোর্টারের নাম"
              value={mojoReporter}
              onChange={(e) => setMojoReporter(e.target.value)}
            />
            <input
              className="eo-input"
              style={{ flex: "1 1 130px" }}
              placeholder="লোকেশন"
              value={mojoLocation}
              onChange={(e) => setMojoLocation(e.target.value)}
            />
          </div>
          <div className="eo-row">
            <input
              className="eo-input"
              style={{ flex: 1 }}
              placeholder="ফিল্ড ব্রেকিং রিপোর্ট (Telegram/WhatsApp টেস্ট)..."
              value={mojoText}
              onChange={(e) => setMojoText(e.target.value)}
            />
            <button
              className="eo-btn primary"
              onClick={async () => {
                if (!mojoText.trim()) return;
                const res = await apiFetch("/api/v1/mojo/submit", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    source: "telegram",
                    reporterName: mojoReporter.trim() || "ফিল্ড রিপোর্টার",
                    location: mojoLocation.trim(),
                    text: mojoText.trim()
                  })
                });
                if (res.ok) {
                  onAiChanged(
                    ((await res.json()) as { aidirector: AiDirectorMojoState }).aidirector
                  );
                  notify("ফিল্ড রিপোর্ট রিভিউ কিউতে এসেছে!");
                }
              }}
            >
              <Send size={13} /> কিউতে পাঠান
            </button>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 190, overflowY: "auto" }}>
            {ai.mojo.submissions.length === 0 ? (
              <div className="eo-code">
                মাঠের রিপোর্টাররা Telegram বা Webhook (`/api/v1/mojo/webhook`)-এ খবর পাঠালে এখানে আসবে।
              </div>
            ) : (
              ai.mojo.submissions.map((sub) => (
                <div key={sub.id} className="eo-list-item">
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: "#38bdf8" }}>
                      [{sub.source.toUpperCase()}] {sub.reporterName}{" "}
                      {sub.location ? `· ${sub.location}` : ""}{" "}
                      <span style={{ color: "#94a3b8" }}>({sub.status})</span>
                    </div>
                    <div style={{ fontSize: 12.5 }}>{sub.text}</div>
                  </div>
                  {sub.status === "pending" && (
                    <>
                      <button
                        className="eo-btn primary"
                        style={{ padding: "4px 8px", fontSize: 11.5 }}
                        onClick={async () => {
                          const res = await apiFetch(`/api/v1/mojo/submissions/${sub.id}/approve`, {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ target: "lower_third", pushLiveNow: true })
                          });
                          if (res.ok) {
                            const d = (await res.json()) as {
                              aidirector: AiDirectorMojoState;
                              state: BroadcastState;
                            };
                            onAiChanged(d.aidirector);
                            onStateChanged(d.state);
                            notify("ফিল্ড রিপোর্ট সরাসরি অন-এয়ার লোয়ার-থার্ডে পাঠানো হয়েছে!");
                          }
                        }}
                      >
                        Go Live
                      </button>
                      <button
                        className="eo-btn"
                        style={{ padding: "4px 8px", fontSize: 11.5 }}
                        onClick={async () => {
                          const res = await apiFetch(`/api/v1/mojo/submissions/${sub.id}/approve`, {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ target: "ticker", pushLiveNow: false })
                          });
                          if (res.ok) {
                            const d = (await res.json()) as {
                              aidirector: AiDirectorMojoState;
                              state: BroadcastState;
                            };
                            onAiChanged(d.aidirector);
                            onStateChanged(d.state);
                            notify("ফিল্ড রিপোর্ট টিকার প্রিভিউতে যুক্ত হয়েছে!");
                          }
                        }}
                      >
                        টিকার
                      </button>
                      <button
                        className="eo-btn danger"
                        style={{ padding: "4px 7px" }}
                        aria-label="বাতিল"
                        onClick={async () => {
                          const res = await apiFetch(`/api/v1/mojo/submissions/${sub.id}/approve`, {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ target: "reject" })
                          });
                          if (res.ok) {
                            onAiChanged(
                              ((await res.json()) as { aidirector: AiDirectorMojoState }).aidirector
                            );
                          }
                        }}
                      >
                        <X size={13} />
                      </button>
                    </>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {/* 6. 1-Click Zero-Config Public HTTPS Tunnel (F-MOJO-02) */}
        <div className="eo-card">
          <div className="eo-row" style={{ justifyContent: "space-between" }}>
            <h3>
              <Cloud size={16} /> ১-ক্লিক পাবলিক HTTPS টানেল (৪জি গেস্ট ও দূরবর্তী ক্যাম)
            </h3>
            <span
              className={`eo-pill ${
                ai.tunnel.status === "online"
                  ? "ok"
                  : ai.tunnel.status === "starting"
                    ? "warn"
                    : ai.tunnel.status === "error"
                      ? "live"
                      : ""
              }`}
            >
              {ai.tunnel.status.toUpperCase()}
            </span>
          </div>

          <div className="eo-row">
            <span className={`eo-pill ${ai.tunnel.cloudflaredInstalled ? "ok" : "warn"}`}>
              cloudflared: {ai.tunnel.cloudflaredInstalled ? "ইনস্টল আছে" : "পাওয়া যায়নি"}
            </span>
            <span className={`eo-pill ${ai.tunnel.tailscaleInstalled ? "ok" : ""}`}>
              tailscale: {ai.tunnel.tailscaleInstalled ? "ইনস্টল আছে" : "নেই"}
            </span>
          </div>

          <div className="eo-row">
            <select
              className="eo-select"
              style={{ width: "auto", minWidth: 195 }}
              value={tunnelProvider}
              onChange={(e) => setTunnelProvider(e.target.value as "cloudflare" | "tailscale")}
            >
              <option value="cloudflare">Cloudflare Quick Tunnel</option>
              <option value="tailscale">Tailscale HTTPS Funnel</option>
            </select>

            {ai.tunnel.status === "online" || ai.tunnel.status === "starting" ? (
              <button
                className="eo-btn danger"
                onClick={async () => {
                  const res = await apiFetch("/api/v1/tunnel/stop", { method: "POST" });
                  if (res.ok) {
                    onAiChanged(
                      ((await res.json()) as { aidirector: AiDirectorMojoState }).aidirector
                    );
                    notify("পাবলিক HTTPS টানেল বন্ধ করা হয়েছে");
                  }
                }}
              >
                <Square size={14} /> টানেল বন্ধ করুন
              </button>
            ) : (
              <button
                className="eo-btn primary"
                onClick={async () => {
                  const res = await apiFetch("/api/v1/tunnel/start", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ provider: tunnelProvider })
                  });
                  if (res.ok) {
                    const d = (await res.json()) as {
                      message: string;
                      aidirector: AiDirectorMojoState;
                    };
                    onAiChanged(d.aidirector);
                    notify(d.message);
                  }
                }}
              >
                <Cloud size={14} /> HTTPS টানেল চালু করুন
              </button>
            )}
          </div>

          {ai.tunnel.publicUrl ? (
            <div className="eo-row">
              <div className="eo-code" style={{ flex: 1 }}>
                {ai.tunnel.publicUrl}
              </div>
              <button
                className="eo-btn primary"
                onClick={() => copyText(ai.tunnel.publicUrl, "পাবলিক HTTPS টানেল URL")}
              >
                <Copy size={13} /> কপি
              </button>
            </div>
          ) : (
            <div className="eo-code">
              {ai.tunnel.lastError ||
                "কোনো পোর্ট-ফরওয়ার্ডিং ছাড়াই ১ ক্লিকে নিরাপদ HTTPS লিংক তৈরি করে দেশের যেকোনো ৪জি ফোন থেকে গেস্ট/ক্যামেরা/স্কোরার যুক্ত করুন।"}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
