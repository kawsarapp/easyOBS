import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AdSlot,
  AspectRatio,
  FpsMode,
  NewsroomPayload,
  SafeZonePreset,
  SfxTrigger
} from "@kawsar/shared";
import { GuestStageOverlay } from "./components/GuestStageOverlay.js";
import { SocialOverlayLayer } from "./components/SocialOverlayLayer.js";
import { SportsOverlayLayer } from "./components/SportsOverlayLayer.js";
import { TvDataOverlayLayer } from "./components/TvDataOverlayLayer.js";
import { IncomingSignal, useBroadcastSocket } from "./hooks/useBroadcastSocket.js";
import { formatBroadcastDate, formatBroadcastTime } from "./utils/bengaliClock.js";
import { playBroadcastSfx } from "./utils/sfxPlayer.js";

function renderAdMedia(slot: AdSlot, className: string) {
  if (!slot.enabled || !slot.assetUrl) return null;
  const scale = slot.scalePercent / 100;
  return (
    <div
      className={className}
      style={{
        transform:
          className === "kawsar-ad-side"
            ? `translateY(-50%) scale(${scale})`
            : className === "kawsar-ad-bottom"
              ? `translateX(-50%) scale(${scale})`
              : `scale(${scale})`
      }}
    >
      {slot.mediaType === "video" ? (
        <video
          className="kawsar-ad-media"
          src={slot.assetUrl}
          autoPlay
          loop
          muted
          playsInline
        />
      ) : (
        <img className="kawsar-ad-media" src={slot.assetUrl} alt={slot.label || "Ad"} />
      )}
    </div>
  );
}

function SafeZoneGuides({
  preset,
  aspect
}: {
  preset: SafeZonePreset;
  aspect: AspectRatio;
}) {
  if (preset === "none") return null;

  return (
    <div className="kawsar-safezone-layer">
      {preset === "title_safe" && (
        <>
          <div className="kawsar-safe-box" style={{ inset: "5%" }} />
          <div
            className="kawsar-safe-box"
            style={{ inset: "10%", borderColor: "rgba(250, 204, 21, 0.85)" }}
          />
        </>
      )}
      {preset === "facebook_live" && (
        <>
          <div
            className="kawsar-danger-zone"
            style={{ top: 18, left: 20, width: 320, height: 70 }}
          >
            FB LIVE Badge Zone
          </div>
          <div
            className="kawsar-danger-zone"
            style={{
              bottom: 18,
              left: 20,
              right: aspect === "9x16" ? 160 : 520,
              height: aspect === "9x16" ? 260 : 120
            }}
          >
            FB Comments & Reactions Zone
          </div>
        </>
      )}
      {preset === "youtube_live" && (
        <div
          className="kawsar-danger-zone"
          style={{ bottom: 0, left: 0, right: 0, height: 90 }}
        >
          YouTube Player Controls Safe Zone
        </div>
      )}
      {preset === "reels_9x16" && (
        <>
          <div
            className="kawsar-danger-zone"
            style={{ top: 0, left: 0, right: 0, height: 140 }}
          >
            Reels / TikTok Top UI
          </div>
          <div
            className="kawsar-danger-zone"
            style={{ right: 0, bottom: 160, width: 170, height: 620 }}
          >
            Like / Share Icons
          </div>
          <div
            className="kawsar-danger-zone"
            style={{ bottom: 0, left: 0, right: 0, height: 280 }}
          >
            Caption & Bottom UI
          </div>
        </>
      )}
    </div>
  );
}

export function App() {
  const urlParams = useMemo(() => new URLSearchParams(window.location.search), []);
  const mode = urlParams.get("mode") === "preview" ? "preview" : "live";
  const rawView = urlParams.get("view");
  const viewMode =
    rawView === "sports"
      ? "sports"
      : rawView === "guest-stage"
        ? "guest-stage"
        : rawView === "multicam"
          ? "multicam"
          : "news";
  const aspectOverride = urlParams.get("aspect") as AspectRatio | null;
  const fpsOverride = urlParams.get("fps");
  const demoBg = urlParams.get("bg") === "demo";
  const safeZone = (urlParams.get("safezone") as SafeZonePreset | null) ?? "none";

  const handleSfx = useCallback(
    (sfx: SfxTrigger) => {
      if (mode === "live" && !demoBg) {
        playBroadcastSfx(sfx);
      }
    },
    [mode, demoBg]
  );

  const [latestSignal, setLatestSignal] = useState<IncomingSignal | null>(null);
  const {
    state,
    sports,
    social,
    studioRoom,
    production,
    multiPlatform,
    aiDirector,
    tvData,
    connected,
    sendWs
  } = useBroadcastSocket(handleSfx, setLatestSignal);
  const [now, setNow] = useState(() => new Date());
  const [scale, setScale] = useState(1);

  const payload: NewsroomPayload | null = state
    ? mode === "preview"
      ? state.preview
      : state.onAir
    : null;

  const aspect: AspectRatio =
    aspectOverride === "16x9" || aspectOverride === "9x16"
      ? aspectOverride
      : payload?.aspectRatio ?? "16x9";

  const fpsMode: FpsMode =
    fpsOverride === "30" ? 30 : fpsOverride === "60" ? 60 : payload?.fpsMode ?? 60;

  const baseWidth = aspect === "16x9" ? 1920 : 1080;
  const baseHeight = aspect === "16x9" ? 1080 : 1920;

  useEffect(() => {
    const updateScale = () => {
      const sx = window.innerWidth / baseWidth;
      const sy = window.innerHeight / baseHeight;
      setScale(Math.min(sx, sy));
    };
    updateScale();
    window.addEventListener("resize", updateScale);
    return () => window.removeEventListener("resize", updateScale);
  }, [baseWidth, baseHeight]);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!payload) return;
    const urls = [
      payload.branding.logoUrl,
      payload.infoCard.avatarUrl,
      payload.infoCard.mediaUrl,
      payload.ads.corner.assetUrl,
      payload.ads.side.assetUrl,
      payload.ads.bottom.assetUrl,
      payload.ads.fullscreen.assetUrl,
      payload.ads.lband.rightAssetUrl,
      payload.ads.lband.bottomAssetUrl
    ].filter(Boolean);
    urls.forEach((src) => {
      if (!src.endsWith(".mp4") && !src.endsWith(".webm")) {
        const img = new Image();
        img.src = src;
      }
    });
  }, [payload]);

  const customFontCss = useMemo(() => {
    if (!payload?.branding.customFontUrl || !payload.branding.customFontName) return "";
    return `@font-face { font-family: "${payload.branding.customFontName}"; src: url("${payload.branding.customFontUrl}"); font-display: block; }`;
  }, [payload?.branding.customFontUrl, payload?.branding.customFontName]);

  if (!state || !payload) {
    return <div className="kawsar-stage-viewport" />;
  }

  if (mode === "live" && state.panicMode === "hide_all") {
    return <div className="kawsar-stage-viewport" />;
  }

  const activeFontFamily =
    payload.branding.customFontName && payload.branding.customFontUrl
      ? `"${payload.branding.customFontName}", "Noto Sans Bengali", sans-serif`
      : `"${payload.branding.fontFamily}", "Noto Sans Bengali", "Noto Sans", sans-serif`;

  const ov = payload.themeOverrides;
  const canvasStyle: React.CSSProperties = {
    width: `${baseWidth}px`,
    height: `${baseHeight}px`,
    transform: `scale(${scale})`,
    fontFamily: activeFontFamily,
    ["--eo-primary" as string]: payload.branding.primaryColor,
    ["--eo-accent" as string]: payload.branding.accentColor,
    ["--eo-radius" as string]: `${ov.borderRadiusPx}px`,
    ["--eo-safe-margin" as string]: `${ov.safeMarginPx}px`
  };

  const nowMs = now.getTime();

  // Dedicated WebRTC Guest Stage or Multi-Cam Program OBS Source (`?view=guest-stage` / `?view=multicam`)
  if (viewMode === "guest-stage" || viewMode === "multicam") {
    return (
      <div className={`kawsar-stage-viewport ${demoBg ? "demo-bg" : ""}`}>
        {customFontCss ? <style>{customFontCss}</style> : null}
        <div
          className={`kawsar-canvas ${payload.designId} aspect-${aspect}`}
          style={canvasStyle}
          data-easyobs-owner="kawsar"
          data-easyobs-view={viewMode}
        >
          {studioRoom && (
            <GuestStageOverlay
              room={studioRoom}
              payload={payload}
              viewMode={viewMode}
              demoBg={demoBg}
              connected={connected}
              sendWs={sendWs}
              latestSignal={latestSignal}
            />
          )}
          {social && (
            <SocialOverlayLayer
              social={social}
              useBengaliDigits={payload.clockWeather.useBengaliDigits}
            />
          )}
        </div>
      </div>
    );
  }

  // Dedicated Sports Live OBS Browser Source (`?view=sports`)
  if (viewMode === "sports") {
    return (
      <div className={`kawsar-stage-viewport ${demoBg ? "demo-bg" : ""}`}>
        {customFontCss ? <style>{customFontCss}</style> : null}
        <div
          className={`kawsar-canvas ${payload.designId} aspect-${aspect}`}
          style={canvasStyle}
          data-easyobs-owner="kawsar"
          data-easyobs-view="sports"
        >
          {sports && <SportsOverlayLayer sports={sports} nowMs={nowMs} />}
          {social && (
            <SocialOverlayLayer
              social={social}
              useBengaliDigits={sports ? sports.language === "bn" : true}
            />
          )}
        </div>
      </div>
    );
  }

  const ltExpired =
    mode === "live" &&
    payload.lowerThird.autoHideSeconds > 0 &&
    payload.lowerThird.shownAt > 0 &&
    nowMs - payload.lowerThird.shownAt > payload.lowerThird.autoHideSeconds * 1000;

  const badgeExpired =
    mode === "live" &&
    payload.badges.autoHideSeconds > 0 &&
    payload.badges.triggeredAt > 0 &&
    nowMs - payload.badges.triggeredAt > payload.badges.autoHideSeconds * 1000;

  const showLowerThird =
    payload.lowerThird.visible &&
    !ltExpired &&
    Boolean(payload.lowerThird.headline || payload.lowerThird.subheadline);

  const showBreaking =
    payload.badges.breakingEnabled && !badgeExpired && Boolean(payload.badges.breakingText);
  const showJustIn =
    !showBreaking &&
    payload.badges.justInEnabled &&
    !badgeExpired &&
    Boolean(payload.badges.justInText);

  const combinedHeadlines = [
    ...payload.ticker.items.filter((item) => item.enabled && item.text),
    ...(payload.ticker.rssEnabled
      ? payload.ticker.rssItems
          .filter((item) => item.enabled && item.text)
          .slice(0, payload.ticker.rssMaxItems)
      : [])
  ];

  const totalChars = combinedHeadlines.reduce(
    (sum, item) => sum + item.text.length + item.source.length + 6,
    0
  );
  const estimatedPx = Math.max(900, totalChars * 17);
  const durationSec = Math.max(8, estimatedPx / Math.max(30, payload.ticker.speedPxPerSec));

  const renderTickerGroup = (groupKey: string) => (
    <div className="kawsar-ticker-group" key={groupKey}>
      {combinedHeadlines.map((item) => (
        <React.Fragment key={`${groupKey}_${item.id}`}>
          <span
            className="kawsar-ticker-item"
            style={{ fontSize: `${Math.round(28 * ov.fontScale)}px` }}
          >
            {item.text}
            {item.source ? (
              <span className="kawsar-ticker-source">[{item.source}]</span>
            ) : null}
          </span>
          <span className="kawsar-ticker-sep">
            {payload.ticker.separatorMode === "logo" && payload.branding.logoUrl ? (
              <img src={payload.branding.logoUrl} alt="" />
            ) : payload.ticker.separatorMode === "pipe" ? (
              "|"
            ) : (
              "◆"
            )}
          </span>
        </React.Fragment>
      ))}
    </div>
  );

  const brandBlock = (
    <div className="kawsar-brand-box kawsar-glass" style={{ opacity: ov.surfaceOpacity }}>
      {payload.branding.logoUrl ? (
        <img
          className="kawsar-brand-logo"
          src={payload.branding.logoUrl}
          alt={payload.branding.channelName}
          style={{ height: `${payload.branding.logoHeightPx}px` }}
        />
      ) : null}
      {payload.branding.channelName ? (
        <span className="kawsar-brand-title">{payload.branding.channelName}</span>
      ) : null}
    </div>
  );

  const statusCluster = (
    <div className="kawsar-status-cluster">
      {payload.badges.liveEnabled && (
        <div className="kawsar-live-pill">
          <span className="kawsar-live-dot" />
          <span>{payload.badges.liveLabel || "সরাসরি"}</span>
        </div>
      )}

      {(payload.clockWeather.showClock ||
        payload.clockWeather.showDate ||
        payload.clockWeather.showLocation ||
        payload.clockWeather.showWeather) && (
        <div className="kawsar-meta-chip kawsar-glass" style={{ opacity: ov.surfaceOpacity }}>
          {payload.clockWeather.showLocation && payload.clockWeather.locationText && (
            <span>{payload.clockWeather.locationText}</span>
          )}
          {payload.clockWeather.showWeather && payload.clockWeather.weatherText && (
            <>
              <span className="kawsar-meta-divider">•</span>
              <span>{payload.clockWeather.weatherText}</span>
            </>
          )}
          {payload.clockWeather.showClock && (
            <>
              {(payload.clockWeather.showLocation || payload.clockWeather.showWeather) && (
                <span className="kawsar-meta-divider">|</span>
              )}
              <span>{formatBroadcastTime(now, payload.clockWeather.useBengaliDigits)}</span>
            </>
          )}
          {payload.clockWeather.showDate && (
            <>
              <span className="kawsar-meta-divider">•</span>
              <span>{formatBroadcastDate(now, payload.clockWeather.useBengaliDigits)}</span>
            </>
          )}
        </div>
      )}
    </div>
  );

  const lband = payload.ads.lband;
  const showLband = lband.enabled;

  const captionFresh =
    production?.captions.enabled &&
    Boolean(production.captions.currentText || production.captions.interimText) &&
    (production.captions.updatedAt === 0 ||
      nowMs - production.captions.updatedAt < production.captions.clearAfterSeconds * 1000);

  return (
    <div className={`kawsar-stage-viewport ${demoBg ? "demo-bg" : ""}`}>
      {customFontCss ? <style>{customFontCss}</style> : null}
      <div
        className={`kawsar-canvas ${payload.designId} aspect-${aspect} ${
          fpsMode === 30 ? "lite-mode" : ""
        }`}
        style={canvasStyle}
        data-easyobs-owner="kawsar"
      >
        {/* Top Broadcast Bar (shifts cleanly clear of L-Band right panel when active) */}
        <div
          className="kawsar-top-bar"
          style={
            aspect === "16x9"
              ? {
                  left: `${ov.safeMarginPx}px`,
                  right: showLband
                    ? `${lband.rightWidthPx + 24}px`
                    : `${ov.safeMarginPx}px`
                }
              : undefined
          }
        >
          {payload.branding.logoPosition === "top-left" ? (
            <>
              {brandBlock}
              {statusCluster}
            </>
          ) : (
            <>
              {statusCluster}
              {brandBlock}
            </>
          )}
        </div>

        {/* Phase 2: Editorial Info Card */}
        {payload.infoCard.mode !== "none" && !showLband && (
          <div
            className={`kawsar-info-card kawsar-glass pos-${payload.infoCard.position}`}
            style={{ opacity: ov.surfaceOpacity }}
          >
            {payload.infoCard.title ? (
              <div className="kawsar-info-title">{payload.infoCard.title}</div>
            ) : null}

            {payload.infoCard.mode === "quote" && (
              <>
                <div className="kawsar-quote-mark">“</div>
                <div
                  className="kawsar-quote-text"
                  style={{ fontSize: `${Math.round(28 * ov.fontScale)}px` }}
                >
                  {payload.infoCard.quoteText}
                </div>
                {(payload.infoCard.quoteAuthor || payload.infoCard.quoteRole) && (
                  <div className="kawsar-quote-author">
                    {payload.infoCard.avatarUrl ? (
                      <img
                        className="kawsar-quote-avatar"
                        src={payload.infoCard.avatarUrl}
                        alt={payload.infoCard.quoteAuthor}
                      />
                    ) : null}
                    <div>
                      <div style={{ fontWeight: 800, fontSize: 22 }}>
                        {payload.infoCard.quoteAuthor}
                      </div>
                      <div style={{ fontSize: 18, opacity: 0.78 }}>
                        {payload.infoCard.quoteRole}
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}

            {payload.infoCard.mode === "highlights" && (
              <ul className="kawsar-highlights-list">
                {payload.infoCard.bullets.filter(Boolean).map((b, i) => (
                  <li key={i} style={{ fontSize: `${Math.round(24 * ov.fontScale)}px` }}>
                    <span className="kawsar-highlights-bullet" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            )}

            {payload.infoCard.mode === "pip" && payload.infoCard.mediaUrl && (
              <div className="kawsar-pip-frame">
                {payload.infoCard.mediaType === "video" ? (
                  <video src={payload.infoCard.mediaUrl} autoPlay loop muted playsInline />
                ) : (
                  <img src={payload.infoCard.mediaUrl} alt={payload.infoCard.title || "Inset"} />
                )}
              </div>
            )}
          </div>
        )}

        {/* Phase 2: Dynamic Corner QR Code Overlay */}
        {payload.qrOverlay.enabled && payload.qrOverlay.qrDataUrl && !showLband && (
          <div className={`kawsar-qr-card pos-${payload.qrOverlay.position}`}>
            <img
              src={payload.qrOverlay.qrDataUrl}
              alt="Scan QR"
              style={{
                width: `${payload.qrOverlay.sizePx}px`,
                height: `${payload.qrOverlay.sizePx}px`,
                display: "block"
              }}
            />
            {payload.qrOverlay.caption ? (
              <div className="kawsar-qr-caption">{payload.qrOverlay.caption}</div>
            ) : null}
          </div>
        )}

        {/* Phase 3: Social Live Overlays (Pinned Comment, Live Poll, Unified Viewers) */}
        {social && !showLband && (
          <SocialOverlayLayer
            social={social}
            useBengaliDigits={payload.clockWeather.useBengaliDigits}
          />
        )}

        {/* Phase 9: Election Seat Tally, Market Strip & 64-District Prayer/Iftar Layer */}
        {tvData && !showLband && <TvDataOverlayLayer tvdata={tvData} />}

        {/* Phase 3: Live REPLAY badge if active */}
        {sports?.replayBadgeActive && !showLband && (
          <div className="kawsar-replay-badge">
            <span className="kawsar-live-dot" />
            <span>রিপ্লে</span>
            <span className="kawsar-replay-speed">{sports.replaySpeedLabel}</span>
          </div>
        )}

        {/* 4 Standard Ad Slots */}
        {!showLband && renderAdMedia(payload.ads.corner, "kawsar-ad-corner")}
        {!showLband && renderAdMedia(payload.ads.side, "kawsar-ad-side")}
        {!showLband && renderAdMedia(payload.ads.bottom, "kawsar-ad-bottom")}
        {renderAdMedia(payload.ads.fullscreen, "kawsar-ad-fullscreen")}

        {/* Phase 2: TV-Style L-Band Ad Overlay */}
        {showLband && (
          <>
            <div
              className="kawsar-lband-right"
              style={{
                width: `${lband.rightWidthPx}px`,
                bottom: `${lband.bottomHeightPx}px`,
                backgroundColor: lband.backgroundColor
              }}
            >
              {lband.rightAssetUrl ? (
                <img className="kawsar-lband-media" src={lband.rightAssetUrl} alt={lband.label} />
              ) : (
                <div className="kawsar-lband-text">{lband.rightText || lband.label}</div>
              )}
            </div>
            <div
              className="kawsar-lband-bottom"
              style={{
                height: `${lband.bottomHeightPx}px`,
                backgroundColor: lband.backgroundColor
              }}
            >
              {lband.bottomAssetUrl ? (
                <img className="kawsar-lband-media" src={lband.bottomAssetUrl} alt={lband.label} />
              ) : (
                <div className="kawsar-lband-text">{lband.bottomText || lband.label}</div>
              )}
            </div>
          </>
        )}

        {/* Bottom Broadcast Stack */}
        {!showLband && (
          <div className="kawsar-bottom-stack">
            {showBreaking && (
              <div
                className="kawsar-alert-ribbon"
                style={
                  aspect === "16x9"
                    ? { marginLeft: `${ov.safeMarginPx}px`, marginRight: `${ov.safeMarginPx}px` }
                    : undefined
                }
              >
                <div className="kawsar-alert-tag breaking">
                  {payload.badges.breakingLabel || "ব্রেকিং নিউজ"}
                </div>
                <div className="kawsar-alert-body">{payload.badges.breakingText}</div>
              </div>
            )}

            {showJustIn && (
              <div
                className="kawsar-alert-ribbon"
                style={
                  aspect === "16x9"
                    ? { marginLeft: `${ov.safeMarginPx}px`, marginRight: `${ov.safeMarginPx}px` }
                    : undefined
                }
              >
                <div className="kawsar-alert-tag">
                  {payload.badges.justInLabel || "এইমাত্র পাওয়া"}
                </div>
                <div className="kawsar-alert-body">{payload.badges.justInText}</div>
              </div>
            )}

            {showLowerThird && (
              <div
                className="kawsar-lower-third kawsar-glass"
                style={{
                  opacity: ov.surfaceOpacity,
                  marginLeft: aspect === "16x9" ? `${ov.safeMarginPx}px` : undefined,
                  marginRight: aspect === "16x9" ? `${ov.safeMarginPx}px` : undefined,
                  transform: `translate3d(${ov.lowerThirdOffsetX}px, ${ov.lowerThirdOffsetY}px, 0)`
                }}
              >
                <div className="kawsar-lt-top">
                  <div
                    className="kawsar-lt-headline"
                    style={{ fontSize: `${Math.round(38 * ov.fontScale)}px` }}
                  >
                    {payload.lowerThird.headline}
                  </div>
                </div>
                {payload.lowerThird.subheadline ? (
                  <div
                    className="kawsar-lt-sub"
                    style={{ fontSize: `${Math.round(24 * ov.fontScale)}px` }}
                  >
                    {payload.lowerThird.subheadline}
                  </div>
                ) : null}
                {(payload.lowerThird.reporterName || payload.lowerThird.reporterRole) && (
                  <div className="kawsar-lt-reporter">
                    {payload.lowerThird.reporterName ? (
                      <span className="kawsar-lt-reporter-name">
                        {payload.lowerThird.reporterName}
                      </span>
                    ) : null}
                    {payload.lowerThird.reporterRole ? (
                      <span className="kawsar-lt-reporter-role">
                        {payload.lowerThird.reporterRole}
                      </span>
                    ) : null}
                  </div>
                )}
              </div>
            )}

            {payload.ticker.visible && combinedHeadlines.length > 0 && (
              <div
                className="kawsar-ticker-bar"
                style={{ height: `${ov.tickerHeightPx}px` }}
              >
                <div className="kawsar-ticker-label">
                  {payload.ticker.label || "শিরোনাম"}
                </div>
                <div className="kawsar-ticker-viewport">
                  <div
                    className={`kawsar-ticker-track ${
                      payload.ticker.direction === "rtl" ? "rtl" : ""
                    }`}
                    style={{ animationDuration: `${durationSec.toFixed(1)}s` }}
                  >
                    {renderTickerGroup("a")}
                    {renderTickerGroup("b")}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Phase 5 & 8: Real-Time Auto Subtitles + Bilingual Translation Line (F-AI-01, F-AI-06) */}
        {captionFresh && production && !showLband && (
          <div
            className="kawsar-caption-box"
            style={{ fontSize: `${production.captions.fontSizePx}px` }}
          >
            <div>
              {production.captions.currentText}
              {production.captions.interimText ? (
                <span className="kawsar-caption-interim">
                  {production.captions.currentText ? " " : ""}
                  {production.captions.interimText}
                </span>
              ) : null}
            </div>
            {aiDirector?.whisper.bilingualEnabled && aiDirector.whisper.secondaryText ? (
              <div className="kawsar-caption-translated">
                {aiDirector.whisper.secondaryText}
              </div>
            ) : null}
          </div>
        )}

        {/* Phase 7: Live SuperChat / Facebook Stars / Twitch Bits / bKash-Nagad Donation Alert (F-MP-05) */}
        {multiPlatform?.activeAlert &&
          multiPlatform.activeAlert.expiresAt > nowMs &&
          !showLband && (
            <div className={`kawsar-donation-alert kind-${multiPlatform.activeAlert.kind}`}>
              <div className="kawsar-donation-head">
                <span className="kawsar-donation-badge">
                  {multiPlatform.activeAlert.kind === "youtube_superchat"
                    ? "★ YOUTUBE SUPER CHAT"
                    : multiPlatform.activeAlert.kind === "facebook_stars"
                      ? "★ FACEBOOK STARS"
                      : multiPlatform.activeAlert.kind === "twitch_bits"
                        ? "◆ TWITCH BITS"
                        : multiPlatform.activeAlert.kind === "bkash_donation"
                          ? "♥ bKash সাপোর্ট"
                          : multiPlatform.activeAlert.kind === "nagad_donation"
                            ? "♥ Nagad সাপোর্ট"
                            : "★ লাইভ সাপোর্ট অ্যালার্ট"}
                </span>
                <span className="kawsar-donation-amount">
                  {multiPlatform.activeAlert.amountDisplay}
                </span>
              </div>
              <div className="kawsar-donation-body">
                <div className="kawsar-donation-sender">
                  {multiPlatform.activeAlert.senderName}
                </div>
                {multiPlatform.activeAlert.message ? (
                  <div className="kawsar-donation-msg">
                    {multiPlatform.activeAlert.message}
                  </div>
                ) : null}
              </div>
            </div>
          )}

        {/* Phase 5: SRT Field Signal Reconnecting Fallback Slate (F-PROD-05) */}
        {mode === "live" && production?.srt.fallbackSlateActive && (
          <div className="kawsar-srt-fallback">
            <div className="kawsar-srt-pill">
              <span className="kawsar-live-dot" style={{ background: "#0f172a" }} />
              <span>SRT FIELD SIGNAL · RECONNECTING</span>
            </div>
            <div className="kawsar-brb-title">{production.srt.fallbackTitle}</div>
            <div className="kawsar-brb-sub">{production.srt.fallbackSubtitle}</div>
          </div>
        )}

        {/* Emergency BRB Slate */}
        {mode === "live" && state.panicMode === "brb_slate" && (
          <div className="kawsar-brb-slate">
            <div className="kawsar-brb-badge">{payload.branding.channelName}</div>
            <div className="kawsar-brb-title">{state.brbTitle}</div>
            <div className="kawsar-brb-sub">{state.brbSubtitle}</div>
          </div>
        )}

        {/* Preview Safe-Zone Overlay */}
        {mode === "preview" && <SafeZoneGuides preset={safeZone} aspect={aspect} />}
      </div>
    </div>
  );
}
