import React, { useEffect, useState } from "react";
import {
  Copy,
  Film,
  Pause,
  Play,
  QrCode,
  RotateCcw,
  Sparkles,
  Trophy,
  Zap
} from "lucide-react";
import {
  SPORTS_DESIGN_CATALOG,
  SportType,
  SportsCardMode,
  SportsDesignId,
  SportsState
} from "@kawsar/shared";
import { apiFetch } from "../api.js";

interface ScorerQrInfo {
  scorerUrl: string;
  localScorerUrl: string;
  sportsOverlayUrl: string;
  qrDataUrl: string;
}

interface Props {
  sports: SportsState;
  onSportsChanged: (next: SportsState) => void;
  copyText: (text: string, label: string) => Promise<void>;
  notify: (msg: string) => void;
  scorerOnly?: boolean;
}

const SPORT_LABELS: Array<{ id: SportType; label: string }> = [
  { id: "cricket", label: "ক্রিকেট" },
  { id: "football", label: "ফুটবল" },
  { id: "badminton", label: "ব্যাডমিন্টন" },
  { id: "volleyball", label: "ভলিবল" },
  { id: "kabaddi", label: "কাবাডি" },
  { id: "basketball", label: "বাস্কেটবল" }
];

const CARD_BUTTONS: Array<{ id: SportsCardMode; label: string }> = [
  { id: "none", label: "কার্ড বন্ধ" },
  { id: "batting_card", label: "ব্যাটিং কার্ড" },
  { id: "bowling_card", label: "বোলিং কার্ড" },
  { id: "playing_xi", label: "Playing XI" },
  { id: "match_summary", label: "ম্যাচ সামারি" },
  { id: "points_table", label: "পয়েন্ট টেবিল" },
  { id: "fixtures", label: "ফিক্সচার" },
  { id: "man_of_the_match", label: "ম্যান অফ দ্য ম্যাচ" }
];

export function SportsTab({
  sports,
  onSportsChanged,
  copyText,
  notify,
  scorerOnly = false
}: Props) {
  const [qr, setQr] = useState<ScorerQrInfo | null>(null);
  const [replaySpeed, setReplaySpeed] = useState<25 | 50 | 75>(50);
  const [newBatter, setNewBatter] = useState("");
  const [winnerSide, setWinnerSide] = useState<"home" | "away" | "draw">("home");

  useEffect(() => {
    if (scorerOnly) return;
    void apiFetch("/api/v1/sports/scorer-qr")
      .then((r) => r.json())
      .then((d) => setQr(d as ScorerQrInfo))
      .catch(() => {});
  }, [scorerOnly]);

  const updateFull = async (patch: Partial<SportsState>) => {
    const res = await apiFetch("/api/v1/sports", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...sports, ...patch })
    });
    if (res.ok) {
      const data = (await res.json()) as { sports: SportsState };
      onSportsChanged(data.sports);
    }
  };

  const postSports = async (endpoint: string, body: unknown = {}, toastMsg?: string) => {
    const res = await apiFetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    if (res.ok) {
      const data = (await res.json()) as { sports?: SportsState; note?: string };
      if (data.sports) onSportsChanged(data.sports);
      if (toastMsg || data.note) notify(data.note || toastMsg || "আপডেট হয়েছে");
    } else {
      const err = (await res.json()) as { error?: string };
      notify(`ত্রুটি: ${err.error ?? res.status}`);
    }
  };

  const c = sports.cricket;
  const g = sports.generic;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {/* Live Sports Scoreboard Monitor (shown in full Studio tab) */}
      {!scorerOnly && (
        <div className="eo-monitor-card live">
          <div className="eo-monitor-header">
            <div className="eo-row">
              <span className="eo-pill live">
                <Trophy size={12} /> SPORTS OVERLAY LIVE ({sports.sport.toUpperCase()} ·{" "}
                {sports.language.toUpperCase()})
              </span>
              <span className="eo-pill">
                {sports.sport === "cricket"
                  ? `${sports.homeTeam.shortName} ${c.runs}/${c.wickets} (${Math.floor(c.balls / 6)}.${c.balls % 6})`
                  : `${sports.homeTeam.shortName} ${g.homeScore} - ${g.awayScore} ${sports.awayTeam.shortName}`}
              </span>
            </div>
            <div className="eo-row">
              <button
                className="eo-btn"
                onClick={() =>
                  void updateFull({ language: sports.language === "bn" ? "en" : "bn" })
                }
              >
                ভাষা: {sports.language === "bn" ? "বাংলা -> English" : "English -> বাংলা"}
              </button>
              <button
                className="eo-btn"
                disabled={sports.undoDepth === 0}
                onClick={() => void postSports("/api/v1/sports/undo", {}, "স্কোর Undo হয়েছে")}
              >
                <RotateCcw size={14} /> Undo ({sports.undoDepth})
              </button>
            </div>
          </div>
          <div className="eo-monitor-frame" style={{ maxHeight: 360 }}>
            <iframe
              src="/overlay/?view=sports&aspect=16x9&mode=live&bg=demo"
              title="easyOBS Sports Live Preview"
            />
          </div>
        </div>
      )}

      {/* Sport Type + Rapid Scoring Controls */}
      <div className="eo-grid-2">
        <div className="eo-card">
          <div className="eo-row" style={{ justifyContent: "space-between" }}>
            <h3>
              <Zap size={16} /> লাইভ স্কোর কন্ট্রোল ({SPORT_LABELS.find((s) => s.id === sports.sport)?.label})
            </h3>
            {scorerOnly && (
              <button
                className="eo-btn"
                disabled={sports.undoDepth === 0}
                onClick={() => void postSports("/api/v1/sports/undo", {}, "Undo সম্পন্ন")}
              >
                <RotateCcw size={14} /> Undo ({sports.undoDepth})
              </button>
            )}
          </div>

          <div className="eo-row">
            {SPORT_LABELS.map((sp) => (
              <button
                key={sp.id}
                className={`eo-btn ${sports.sport === sp.id ? "primary" : ""}`}
                onClick={() => void updateFull({ sport: sp.id })}
              >
                {sp.label}
              </button>
            ))}
          </div>

          {sports.sport === "cricket" ? (
            <>
              <div className="eo-row" style={{ gap: 8 }}>
                {[0, 1, 2, 3, 4, 6].map((r) => (
                  <button
                    key={r}
                    className={`eo-btn ${r === 4 || r === 6 ? "primary" : ""}`}
                    style={{ minWidth: 58, minHeight: 46, fontSize: 16 }}
                    onClick={() => void postSports("/api/v1/sports/cricket/ball", { runs: r })}
                  >
                    +{r}
                  </button>
                ))}
                <button
                  className="eo-btn"
                  style={{ minHeight: 46 }}
                  onClick={() =>
                    void postSports("/api/v1/sports/cricket/ball", { runs: 0, extra: "wide" })
                  }
                >
                  Wide
                </button>
                <button
                  className="eo-btn"
                  style={{ minHeight: 46 }}
                  onClick={() =>
                    void postSports("/api/v1/sports/cricket/ball", { runs: 0, extra: "noball" })
                  }
                >
                  No-Ball
                </button>
              </div>

              <div className="eo-row">
                <input
                  className="eo-input"
                  style={{ flex: "1 1 200px" }}
                  placeholder="নতুন ব্যাটারের নাম (আউট হলে)"
                  value={newBatter}
                  onChange={(e) => setNewBatter(e.target.value)}
                />
                <button
                  className="eo-btn danger active"
                  onClick={() => {
                    void postSports("/api/v1/sports/cricket/ball", {
                      runs: 0,
                      wicket: true,
                      newBatterName: newBatter.trim() || undefined
                    });
                    setNewBatter("");
                  }}
                >
                  WICKET / আউট!
                </button>
                <button
                  className="eo-btn"
                  onClick={() => void postSports("/api/v1/sports/cricket/swap-strike")}
                >
                  স্ট্রাইক বদল
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="eo-row" style={{ justifyContent: "space-between" }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, marginBottom: 6 }}>
                    {sports.homeTeam.name} ({g.homeScore})
                  </div>
                  <div className="eo-row">
                    <button
                      className="eo-btn primary"
                      onClick={() =>
                        void postSports("/api/v1/sports/score", { team: "home", deltaScore: 1 })
                      }
                    >
                      +১
                    </button>
                    {(sports.sport === "basketball" || sports.sport === "kabaddi") && (
                      <button
                        className="eo-btn primary"
                        onClick={() =>
                          void postSports("/api/v1/sports/score", { team: "home", deltaScore: 3 })
                        }
                      >
                        +৩
                      </button>
                    )}
                    <button
                      className="eo-btn"
                      onClick={() =>
                        void postSports("/api/v1/sports/score", { team: "home", deltaScore: -1 })
                      }
                    >
                      -১
                    </button>
                    {(sports.sport === "badminton" || sports.sport === "volleyball") && (
                      <button
                        className="eo-btn"
                        onClick={() =>
                          void postSports("/api/v1/sports/score", { team: "home", deltaSets: 1 })
                        }
                      >
                        +সেট
                      </button>
                    )}
                    {sports.sport === "football" && (
                      <button
                        className="eo-btn danger"
                        onClick={() =>
                          void postSports("/api/v1/sports/score", { team: "home", redCard: true })
                        }
                      >
                        লাল কার্ড
                      </button>
                    )}
                  </div>
                </div>

                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, marginBottom: 6 }}>
                    {sports.awayTeam.name} ({g.awayScore})
                  </div>
                  <div className="eo-row">
                    <button
                      className="eo-btn primary"
                      onClick={() =>
                        void postSports("/api/v1/sports/score", { team: "away", deltaScore: 1 })
                      }
                    >
                      +১
                    </button>
                    {(sports.sport === "basketball" || sports.sport === "kabaddi") && (
                      <button
                        className="eo-btn primary"
                        onClick={() =>
                          void postSports("/api/v1/sports/score", { team: "away", deltaScore: 3 })
                        }
                      >
                        +৩
                      </button>
                    )}
                    <button
                      className="eo-btn"
                      onClick={() =>
                        void postSports("/api/v1/sports/score", { team: "away", deltaScore: -1 })
                      }
                    >
                      -১
                    </button>
                    {(sports.sport === "badminton" || sports.sport === "volleyball") && (
                      <button
                        className="eo-btn"
                        onClick={() =>
                          void postSports("/api/v1/sports/score", { team: "away", deltaSets: 1 })
                        }
                      >
                        +সেট
                      </button>
                    )}
                    {sports.sport === "football" && (
                      <button
                        className="eo-btn danger"
                        onClick={() =>
                          void postSports("/api/v1/sports/score", { team: "away", redCard: true })
                        }
                      >
                        লাল কার্ড
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="eo-row">
                <button
                  className="eo-btn primary"
                  onClick={() =>
                    void postSports("/api/v1/sports/clock", {
                      action: g.clockRunning ? "pause" : "start"
                    })
                  }
                >
                  {g.clockRunning ? <Pause size={14} /> : <Play size={14} />}
                  {g.clockRunning ? "ঘড়ি থামান" : "ম্যাচ ঘড়ি চালু"}
                </button>
                <button
                  className="eo-btn"
                  onClick={() => void postSports("/api/v1/sports/clock", { action: "reset" })}
                >
                  ঘড়ি রিসেট
                </button>
              </div>
            </>
          )}

          {/* Stinger & Instant Slow-Motion Replay */}
          <div style={{ borderTop: "1px solid var(--border)", paddingTop: 10 }}>
            <div style={{ fontSize: 12, color: "#94a3b8", marginBottom: 6 }}>
              স্ট্রিংগার অ্যানিমেশন ও ইনস্ট্যান্ট স্লো-মোশন রিপ্লে (OBS Replay Buffer):
            </div>
            <div className="eo-row">
              <button
                className="eo-btn"
                onClick={() => void postSports("/api/v1/sports/stinger", { type: "four" })}
              >
                <Sparkles size={13} /> ৪! চার
              </button>
              <button
                className="eo-btn"
                onClick={() => void postSports("/api/v1/sports/stinger", { type: "six" })}
              >
                <Sparkles size={13} /> ৬! ছক্কা
              </button>
              <button
                className="eo-btn danger"
                onClick={() => void postSports("/api/v1/sports/stinger", { type: "wicket" })}
              >
                আউট!
              </button>
              <button
                className="eo-btn primary"
                onClick={() => void postSports("/api/v1/sports/stinger", { type: "goal" })}
              >
                গোল!
              </button>

              <select
                className="eo-select"
                style={{ width: 92 }}
                value={replaySpeed}
                onChange={(e) => setReplaySpeed(Number(e.target.value) as 25 | 50 | 75)}
              >
                <option value={25}>0.25x</option>
                <option value={50}>0.50x</option>
                <option value={75}>0.75x</option>
              </select>
              <button
                className="eo-btn danger active"
                onClick={() =>
                  void postSports("/api/v1/sports/replay", {
                    speedPercent: replaySpeed,
                    durationSec: 10,
                    saveHighlight: true
                  })
                }
              >
                <Film size={14} /> স্লো-মোশন রিপ্লে
              </button>
            </div>
          </div>
        </div>

        {/* Tournament Cards, Points Table & 8 Sports Designs */}
        <div className="eo-card">
          <h3>পর্দায় দেখান — স্ট্যাটস ও টুর্নামেন্ট কার্ড</h3>
          <div className="eo-row">
            {CARD_BUTTONS.map((card) => (
              <button
                key={card.id}
                className={`eo-btn ${sports.activeCard === card.id ? "primary" : ""}`}
                onClick={() => void postSports("/api/v1/sports/card", { activeCard: card.id })}
              >
                {card.label}
              </button>
            ))}
          </div>

          <div style={{ borderTop: "1px solid var(--border)", paddingTop: 10 }}>
            <div style={{ fontSize: 12, color: "#94a3b8", marginBottom: 6 }}>
              ম্যাচ রেজাল্ট থেকে অটো পয়েন্ট টেবিল আপডেট:
            </div>
            <div className="eo-row">
              <select
                className="eo-select"
                style={{ flex: 1 }}
                value={winnerSide}
                onChange={(e) => setWinnerSide(e.target.value as "home" | "away" | "draw")}
              >
                <option value="home">জয়ী: {sports.homeTeam.name}</option>
                <option value="away">জয়ী: {sports.awayTeam.name}</option>
                <option value="draw">ড্র / টাই</option>
              </select>
              <button
                className="eo-btn primary"
                onClick={() =>
                  void postSports(
                    "/api/v1/sports/tournament/match-result",
                    {
                      homeTeam: sports.homeTeam.name,
                      awayTeam: sports.awayTeam.name,
                      winner: winnerSide,
                      homeNrrDelta: winnerSide === "home" ? 0.35 : -0.35,
                      awayNrrDelta: winnerSide === "away" ? 0.35 : -0.35
                    },
                    "পয়েন্ট টেবিল অটো-আপডেট হয়েছে!"
                  )
                }
              >
                পয়েন্ট টেবিল আপডেট
              </button>
              <button
                className="eo-btn danger"
                onClick={() => void postSports("/api/v1/sports/reset", {}, "ম্যাচ স্কোর রিসেট হয়েছে")}
              >
                নতুন ম্যাচ
              </button>
            </div>
          </div>

          {!scorerOnly && (
            <div style={{ borderTop: "1px solid var(--border)", paddingTop: 10 }}>
              <div style={{ fontSize: 12, color: "#94a3b8", marginBottom: 6 }}>
                ৮টি স্পোর্টস স্কোরবোর্ড ডিজাইন:
              </div>
              <div className="eo-row">
                {SPORTS_DESIGN_CATALOG.map((d) => (
                  <button
                    key={d.id}
                    className={`eo-btn ${sports.designId === d.id ? "primary" : ""}`}
                    onClick={() => void updateFull({ designId: d.id as SportsDesignId })}
                  >
                    <span
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: 3,
                        background: d.primaryColor,
                        display: "inline-block"
                      }}
                    />
                    {d.nameBn.split(" — ")[0]}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Zero-Install Remote Scorer QR & OBS Sports URL */}
      {!scorerOnly && qr && (
        <div className="eo-card">
          <h3>
            <QrCode size={16} /> রিমোট স্কোরার QR (অ্যাপ/লগইন ছাড়াই আরেক ফোন থেকে স্কোর দিন)
          </h3>
          <div className="eo-row" style={{ alignItems: "center" }}>
            <img
              src={qr.qrDataUrl}
              alt="Remote Scorer QR"
              style={{ width: 124, height: 124, borderRadius: 8 }}
            />
            <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8 }}>
              <div className="eo-row">
                <span className="eo-code">{qr.scorerUrl}</span>
                <button
                  className="eo-btn"
                  aria-label="স্কোরার লিংক কপি করুন"
                  onClick={() => void copyText(qr.scorerUrl, "স্কোরার লিংক")}
                >
                  <Copy size={14} /> কপি
                </button>
                <a
                  href={qr.localScorerUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="eo-btn primary"
                  style={{ textDecoration: "none" }}
                >
                  স্কোরার কনসোল খুলুন
                </a>
              </div>
              <div className="eo-row">
                <span className="eo-code">{qr.sportsOverlayUrl}</span>
                <button
                  className="eo-btn"
                  aria-label="স্পোর্টস OBS URL কপি করুন"
                  onClick={() => void copyText(qr.sportsOverlayUrl, "Sports OBS URL")}
                >
                  <Copy size={14} /> OBS Sports URL
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
