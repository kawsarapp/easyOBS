import React from "react";
import { SPORTS_DESIGN_CATALOG, SportsState } from "@kawsar/shared";
import { toBengaliDigits } from "../utils/bengaliClock.js";

function fmtNum(val: number | string, bn: boolean): string {
  const s = String(val);
  return bn ? toBengaliDigits(s) : s;
}

function fmtOvers(balls: number, bn: boolean): string {
  const ov = `${Math.floor(balls / 6)}.${balls % 6}`;
  return fmtNum(ov, bn);
}

function fmtClock(totalSec: number, bn: boolean): string {
  const mins = String(Math.floor(totalSec / 60)).padStart(2, "0");
  const secs = String(totalSec % 60).padStart(2, "0");
  return fmtNum(`${mins}:${secs}`, bn);
}

export function SportsOverlayLayer({
  sports,
  nowMs
}: {
  sports: SportsState;
  nowMs: number;
}) {
  if (!sports.enabled) return null;

  const bn = sports.language === "bn";
  const design =
    SPORTS_DESIGN_CATALOG.find((d) => d.id === sports.designId) ??
    SPORTS_DESIGN_CATALOG[0]!;
  const isLight = sports.designId === "sports-6";

  const themeVars: React.CSSProperties = {
    ["--sp-primary" as string]: design.primaryColor,
    ["--sp-accent" as string]: design.accentColor,
    ["--sp-surface" as string]: design.surfaceColor,
    ["--sp-text" as string]: isLight ? "#0f172a" : "#ffffff",
    ["--sp-muted" as string]: isLight ? "#475569" : "#cbd5e1"
  };

  const c = sports.cricket;
  const g = sports.generic;
  const battingTeam = c.battingTeam === "home" ? sports.homeTeam : sports.awayTeam;
  const bowlingTeam = c.battingTeam === "home" ? sports.awayTeam : sports.homeTeam;
  const crr = c.balls > 0 ? ((c.runs / c.balls) * 6).toFixed(2) : "0.00";
  const remainingBalls = Math.max(0, c.maxOvers * 6 - c.balls);
  const runsNeeded = c.target > 0 ? Math.max(0, c.target - c.runs) : 0;
  const rrr =
    c.target > 0 && remainingBalls > 0
      ? ((runsNeeded / remainingBalls) * 6).toFixed(2)
      : "";

  // Live ticking match clock for football / basketball / kabaddi etc.
  const liveClockSec =
    g.clockRunning && g.clockStartedAt > 0
      ? g.clockSeconds + Math.max(0, Math.floor((nowMs - g.clockStartedAt) / 1000))
      : g.clockSeconds;

  const showStinger =
    sports.stinger.type !== "none" &&
    sports.stinger.triggeredAt > 0 &&
    nowMs - sports.stinger.triggeredAt < sports.stinger.durationMs;

  return (
    <div className="kawsar-sports-root" style={themeVars}>
      {/* Live REPLAY Badge */}
      {sports.replayBadgeActive && (
        <div className="kawsar-replay-badge">
          <span className="kawsar-live-dot" />
          <span>{bn ? "রিপ্লে" : "REPLAY"}</span>
          <span className="kawsar-replay-speed">{sports.replaySpeedLabel}</span>
        </div>
      )}

      {/* CRICKET BROADCAST BOTTOM SCOREBUG */}
      {sports.sport === "cricket" && (
        <div className="kawsar-cricket-bug">
          <div
            className="kawsar-cricket-team-box"
            style={{ background: battingTeam.color || design.primaryColor }}
          >
            {battingTeam.logoUrl ? (
              <img src={battingTeam.logoUrl} alt="" className="kawsar-team-logo" />
            ) : null}
            <div>
              <div className="kawsar-cricket-short">{battingTeam.shortName}</div>
              <div className="kawsar-cricket-vs">
                {bn ? "বনাম" : "vs"} {bowlingTeam.shortName}
              </div>
            </div>
            <div className="kawsar-cricket-score">
              {fmtNum(`${c.runs}/${c.wickets}`, bn)}
            </div>
            <div className="kawsar-cricket-overs">
              ({fmtOvers(c.balls, bn)}/{fmtNum(c.maxOvers, bn)})
            </div>
          </div>

          <div className="kawsar-cricket-batters">
            <div className="kawsar-batter-row striker">
              <span className="kawsar-batter-name">▶ {c.strikerName}</span>
              <span className="kawsar-batter-stat">
                <strong>{fmtNum(c.strikerRuns, bn)}*</strong> ({fmtNum(c.strikerBalls, bn)})
              </span>
            </div>
            <div className="kawsar-batter-row">
              <span className="kawsar-batter-name">{c.nonStrikerName}</span>
              <span className="kawsar-batter-stat">
                <strong>{fmtNum(c.nonStrikerRuns, bn)}</strong> ({fmtNum(c.nonStrikerBalls, bn)})
              </span>
            </div>
          </div>

          <div className="kawsar-cricket-meta">
            <div>
              <span className="kawsar-meta-k">{bn ? "রান রেট" : "CRR"}</span>{" "}
              <strong>{fmtNum(crr, bn)}</strong>
              {rrr ? (
                <>
                  {" · "}
                  <span className="kawsar-meta-k">{bn ? "প্রয়োজন" : "NEED"}</span>{" "}
                  <strong>
                    {fmtNum(runsNeeded, bn)} ({fmtNum(remainingBalls, bn)})
                  </strong>
                </>
              ) : (
                <>
                  {" · "}
                  <span className="kawsar-meta-k">{bn ? "জুটি" : "P'SHIP"}</span>{" "}
                  <strong>
                    {fmtNum(c.partnershipRuns, bn)} ({fmtNum(c.partnershipBalls, bn)})
                  </strong>
                </>
              )}
            </div>
            <div className="kawsar-bowler-line">
              <span>
                {c.bowlerName}:{" "}
                <strong>
                  {fmtNum(`${c.bowlerWickets}/${c.bowlerRuns}`, bn)}
                </strong>{" "}
                ({fmtOvers(c.bowlerBalls, bn)})
              </span>
              <div className="kawsar-over-balls">
                {c.thisOver.map((b, idx) => (
                  <span
                    key={idx}
                    className={`kawsar-ball-chip ${
                      b === "W" ? "w" : b === "6" ? "six" : b === "4" ? "four" : ""
                    }`}
                  >
                    {fmtNum(b, bn)}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FOOTBALL / BADMINTON / VOLLEYBALL / KABADDI / BASKETBALL SCOREBUG */}
      {sports.sport !== "cricket" && (
        <div className="kawsar-generic-bug">
          <div className="kawsar-gen-period">
            <span>{g.periodLabel || sports.sport.toUpperCase()}</span>
            <span className="kawsar-gen-clock">{fmtClock(liveClockSec, bn)}</span>
          </div>
          <div className="kawsar-gen-teams">
            <div
              className="kawsar-gen-team"
              style={{ borderLeft: `8px solid ${sports.homeTeam.color}` }}
            >
              <span className="kawsar-gen-name">{sports.homeTeam.shortName}</span>
              {(sports.sport === "badminton" || sports.sport === "volleyball") && (
                <span className="kawsar-gen-sets">{fmtNum(g.homeSets, bn)}</span>
              )}
              <span className="kawsar-gen-score">{fmtNum(g.homeScore, bn)}</span>
              {sports.sport === "football" && g.homeRedCards > 0 && (
                <span className="kawsar-card-dot red">{fmtNum(g.homeRedCards, bn)}</span>
              )}
            </div>
            <div className="kawsar-gen-sep">-</div>
            <div
              className="kawsar-gen-team"
              style={{ borderRight: `8px solid ${sports.awayTeam.color}` }}
            >
              {sports.sport === "football" && g.awayRedCards > 0 && (
                <span className="kawsar-card-dot red">{fmtNum(g.awayRedCards, bn)}</span>
              )}
              <span className="kawsar-gen-score">{fmtNum(g.awayScore, bn)}</span>
              {(sports.sport === "badminton" || sports.sport === "volleyball") && (
                <span className="kawsar-gen-sets">{fmtNum(g.awaySets, bn)}</span>
              )}
              <span className="kawsar-gen-name">{sports.awayTeam.shortName}</span>
            </div>
          </div>
        </div>
      )}

      {/* TOURNAMENT & STATS OVERLAY CARDS */}
      {sports.activeCard !== "none" && (
        <div className="kawsar-sports-card-modal">
          <div className="kawsar-sc-header">
            <span>{sports.tournament.name}</span>
            <span className="kawsar-sc-sub">{sports.tournament.venue}</span>
          </div>

          {sports.activeCard === "batting_card" && (
            <div className="kawsar-sc-body">
              <div className="kawsar-sc-title">
                {bn ? "ব্যাটিং স্কোরকার্ড" : "BATTING SCORECARD"} — {battingTeam.name}
              </div>
              <table className="kawsar-sc-table">
                <thead>
                  <tr>
                    <th>{bn ? "ব্যাটার" : "Batter"}</th>
                    <th>{bn ? "আউট" : "Status"}</th>
                    <th>{bn ? "রান" : "R"}</th>
                    <th>{bn ? "বল" : "B"}</th>
                    <th>৪</th>
                    <th>৬</th>
                  </tr>
                </thead>
                <tbody>
                  {c.battingCard.map((b, i) => (
                    <tr key={i}>
                      <td><strong>{b.name}</strong></td>
                      <td>{b.dismissal}</td>
                      <td><strong>{fmtNum(b.runs, bn)}</strong></td>
                      <td>{fmtNum(b.balls, bn)}</td>
                      <td>{fmtNum(b.fours, bn)}</td>
                      <td>{fmtNum(b.sixes, bn)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {sports.activeCard === "bowling_card" && (
            <div className="kawsar-sc-body">
              <div className="kawsar-sc-title">
                {bn ? "বোলিং ফিগার" : "BOWLING FIGURES"} — {bowlingTeam.name}
              </div>
              <table className="kawsar-sc-table">
                <thead>
                  <tr>
                    <th>{bn ? "বোলার" : "Bowler"}</th>
                    <th>{bn ? "ওভার" : "O"}</th>
                    <th>{bn ? "রান" : "R"}</th>
                    <th>{bn ? "উইকেট" : "W"}</th>
                    <th>{bn ? "ইকোনমি" : "ECO"}</th>
                  </tr>
                </thead>
                <tbody>
                  {c.bowlingCard.map((bw, i) => (
                    <tr key={i}>
                      <td><strong>{bw.name}</strong></td>
                      <td>{fmtOvers(bw.balls, bn)}</td>
                      <td>{fmtNum(bw.runsConceded, bn)}</td>
                      <td><strong>{fmtNum(bw.wickets, bn)}</strong></td>
                      <td>
                        {fmtNum(
                          bw.balls > 0 ? ((bw.runsConceded / bw.balls) * 6).toFixed(2) : "0.00",
                          bn
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {sports.activeCard === "playing_xi" && (
            <div className="kawsar-sc-body">
              <div className="kawsar-sc-title">{bn ? "একাদশ (PLAYING XI)" : "PLAYING XI"}</div>
              <div className="kawsar-xi-grid">
                <div>
                  <h4>{sports.homeTeam.name}</h4>
                  {sports.homeTeam.players.map((pl, idx) => (
                    <div key={idx} className="kawsar-xi-row">
                      {fmtNum(idx + 1, bn)}. {pl}
                    </div>
                  ))}
                </div>
                <div>
                  <h4>{sports.awayTeam.name}</h4>
                  {sports.awayTeam.players.map((pl, idx) => (
                    <div key={idx} className="kawsar-xi-row">
                      {fmtNum(idx + 1, bn)}. {pl}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {sports.activeCard === "points_table" && (
            <div className="kawsar-sc-body">
              <div className="kawsar-sc-title">{bn ? "টুর্নামেন্ট পয়েন্ট টেবিল" : "POINTS TABLE"}</div>
              <table className="kawsar-sc-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>{bn ? "দল" : "Team"}</th>
                    <th>{bn ? "ম্যাচ" : "P"}</th>
                    <th>{bn ? "জয়" : "W"}</th>
                    <th>{bn ? "হার" : "L"}</th>
                    <th>NRR/GD</th>
                    <th>{bn ? "পয়েন্ট" : "PTS"}</th>
                  </tr>
                </thead>
                <tbody>
                  {sports.tournament.pointsTable.map((row, idx) => (
                    <tr key={row.teamName}>
                      <td>{fmtNum(idx + 1, bn)}</td>
                      <td><strong>{row.teamName}</strong></td>
                      <td>{fmtNum(row.played, bn)}</td>
                      <td>{fmtNum(row.won, bn)}</td>
                      <td>{fmtNum(row.lost, bn)}</td>
                      <td>{fmtNum(row.nrrOrGd.toFixed(2), bn)}</td>
                      <td><strong>{fmtNum(row.points, bn)}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {sports.activeCard === "fixtures" && (
            <div className="kawsar-sc-body">
              <div className="kawsar-sc-title">{bn ? "আসন্ন সময়সূচি (FIXTURES)" : "MATCH FIXTURES"}</div>
              {sports.tournament.fixtures.map((fx) => (
                <div key={fx.id} className="kawsar-fixture-row">
                  <strong>
                    {fx.homeTeam} {bn ? "বনাম" : "vs"} {fx.awayTeam}
                  </strong>
                  <span>
                    {fx.timeLabel} · {fx.venue} {fx.result ? `(${fx.result})` : ""}
                  </span>
                </div>
              ))}
            </div>
          )}

          {sports.activeCard === "match_summary" && (
            <div className="kawsar-sc-body" style={{ textAlign: "center" }}>
              <div className="kawsar-sc-title">{bn ? "ম্যাচ সামারি" : "MATCH SUMMARY"}</div>
              <div style={{ fontSize: 44, fontWeight: 800, margin: "18px 0" }}>
                {sports.sport === "cricket"
                  ? `${battingTeam.name} ${fmtNum(`${c.runs}/${c.wickets}`, bn)} (${fmtOvers(c.balls, bn)})`
                  : `${sports.homeTeam.name} ${fmtNum(g.homeScore, bn)} - ${fmtNum(g.awayScore, bn)} ${sports.awayTeam.name}`}
              </div>
              <div style={{ fontSize: 26, opacity: 0.85 }}>
                {sports.sport === "cricket"
                  ? `${c.strikerName} ${fmtNum(c.strikerRuns, bn)}* · ${c.bowlerName} ${fmtNum(`${c.bowlerWickets}/${c.bowlerRuns}`, bn)}`
                  : g.lastEventNote || g.periodLabel}
              </div>
            </div>
          )}

          {sports.activeCard === "man_of_the_match" && (
            <div className="kawsar-sc-body" style={{ textAlign: "center" }}>
              <div className="kawsar-sc-title">{bn ? "ম্যাচ সেরা খেলোয়াড়" : "PLAYER OF THE MATCH"}</div>
              <div style={{ fontSize: 52, fontWeight: 800, color: design.accentColor, margin: "16px 0 8px" }}>
                {sports.tournament.manOfTheMatchName}
              </div>
              <div style={{ fontSize: 30 }}>{sports.tournament.manOfTheMatchStats}</div>
            </div>
          )}
        </div>
      )}

      {/* EXPLOSIVE EVENT STINGER OVERLAY (4!, 6!, OUT!, GOAL!, REPLAY) */}
      {showStinger && (
        <div className={`kawsar-sports-stinger stinger-${sports.stinger.type}`}>
          <div className="kawsar-stinger-title">{sports.stinger.title}</div>
          {sports.stinger.subtitle ? (
            <div className="kawsar-stinger-sub">{sports.stinger.subtitle}</div>
          ) : null}
        </div>
      )}
    </div>
  );
}
