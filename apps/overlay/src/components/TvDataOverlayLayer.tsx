import React from "react";
import { TvDataOpsState } from "@kawsar/shared";

interface Props {
  tvdata: TvDataOpsState;
}

const BN_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
function toBn(n: number | string): string {
  return String(n).replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

/**
 * Phase 9 Broadcast Data-Driven Graphics Overlay Layer (F-DATA-01, F-DATA-02):
 * - Election Seat Tally / Party Bar-Chart Board
 * - Live Market / Currency / Gold Strip
 * - 64-District Islamic Prayer / Sahri / Iftar Countdown Pill
 */
export function TvDataOverlayLayer({ tvdata }: Props) {
  const { dataOverlay, weatherPrayer } = tvdata;
  const declaredTotal = dataOverlay.parties.reduce((acc, p) => acc + p.seats, 0);
  const maxSeats = Math.max(1, ...dataOverlay.parties.map((p) => p.seats + p.leadingSeats));

  return (
    <>
      {/* 64-District Prayer / Sahri / Iftar Badge (Top-Right below Top Bar) */}
      {weatherPrayer.showPrayerBadgeOnAir && (
        <div className="kawsar-prayer-badge">
          <span className="kawsar-prayer-city">{weatherPrayer.districtNameBn}</span>
          <span>
            {weatherPrayer.temperatureC !== null ? `${toBn(weatherPrayer.temperatureC)}°সে · ` : ""}
            {weatherPrayer.weatherConditionBn}
          </span>
          <span className="kawsar-prayer-sep">|</span>
          <span className="kawsar-prayer-next">
            পরবর্তী: {weatherPrayer.prayer.nextPrayerNameBn} {weatherPrayer.prayer.nextPrayerTime}
          </span>
          <span className="kawsar-prayer-sep">•</span>
          <span>সেহরি {weatherPrayer.prayer.sahriEnd} · ইফতার {weatherPrayer.prayer.iftarTime}</span>
        </div>
      )}

      {/* Live Currency / Gold / Market Strip (Top-Left below Top Bar) */}
      {weatherPrayer.showMarketStripOnAir && dataOverlay.marketItems.length > 0 && (
        <div className="kawsar-market-strip">
          <div className="kawsar-market-title">বাজার ও মুদ্রা আপডেট</div>
          <div className="kawsar-market-items">
            {dataOverlay.marketItems.slice(0, 4).map((m) => (
              <div key={m.id} className="kawsar-market-item">
                <span className="kawsar-market-label">{m.label}</span>
                <span className="kawsar-market-val">{m.value}</span>
                {m.change && (
                  <span className={`kawsar-market-chg dir-${m.direction}`}>
                    {m.direction === "up" ? "▲" : m.direction === "down" ? "▼" : "•"} {m.change}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Live Election Seat Tally / Bar-Chart / Market Board Overlay */}
      {dataOverlay.enabled && (
        <div className="kawsar-election-board">
          <div className="kawsar-election-head">
            <div>
              <div className="kawsar-election-title">{dataOverlay.title}</div>
              {dataOverlay.subtitle && (
                <div className="kawsar-election-sub">{dataOverlay.subtitle}</div>
              )}
            </div>
            {dataOverlay.mode !== "market_board" && (
              <div className="kawsar-election-count">
                ঘোষিত: {toBn(declaredTotal)} / {toBn(dataOverlay.totalSeats)} আসন
              </div>
            )}
          </div>

          {dataOverlay.mode === "market_board" ? (
            <div className="kawsar-market-grid">
              {dataOverlay.marketItems.map((item) => (
                <div key={item.id} className="kawsar-market-card">
                  <div className="kawsar-mc-label">{item.label}</div>
                  <div className="kawsar-mc-val">{item.value}</div>
                  <div className={`kawsar-market-chg dir-${item.direction}`}>{item.change}</div>
                </div>
              ))}
            </div>
          ) : (
            <div className="kawsar-party-bars">
              {dataOverlay.parties.map((party) => {
                const total = party.seats + party.leadingSeats;
                const widthPct = Math.max(8, Math.round((total / maxSeats) * 100));
                return (
                  <div key={party.id} className="kawsar-party-row">
                    <div className="kawsar-party-top">
                      <span className="kawsar-party-name">
                        <span
                          className="kawsar-party-dot"
                          style={{ background: party.color }}
                        />
                        {party.name}
                      </span>
                      <span className="kawsar-party-seats">
                        <strong>{toBn(party.seats)}</strong> জয়ী
                        {party.leadingSeats > 0 ? ` (+${toBn(party.leadingSeats)} এগিয়ে)` : ""}
                        {party.voteSharePercent > 0 ? ` · ${toBn(party.voteSharePercent)}%` : ""}
                      </span>
                    </div>
                    <div className="kawsar-party-track">
                      <div
                        className="kawsar-party-fill"
                        style={{ width: `${widthPct}%`, background: party.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </>
  );
}
