import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bot,
  Gauge,
  Globe,
  HelpCircle,
  Image as ImageIcon,
  LayoutTemplate,
  ListChecks,
  MessageSquare,
  Monitor,
  Palette,
  Radio,
  RefreshCw,
  RotateCcw,
  Rss,
  Scissors,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trophy,
  Tv,
  Users,
  Wifi,
  WifiOff
} from "lucide-react";
import {
  AiDirectorMojoState,
  BrandSummary,
  BroadcastState,
  EASYOBS_META,
  MultiPlatformState,
  NewsroomPayload,
  ObsTelemetry,
  PanicMode,
  ProductionToolsState,
  RundownCue,
  SafeZonePreset,
  SocialState,
  SoundboardClip,
  SportsState,
  StudioRoomState,
  TvDataOpsState,
  WsServerMessageSchema
} from "@kawsar/shared";
import { apiFetch, getActiveUrlToken } from "./api.js";
import { AdsAndProofTab } from "./components/AdsAndProofTab.js";
import { AiAndMediaTab } from "./components/AiAndMediaTab.js";
import { AiDirectorAndMojoTab } from "./components/AiDirectorAndMojoTab.js";
import { CardsAndQrTab } from "./components/CardsAndQrTab.js";
import { DesignBrandTab } from "./components/DesignBrandTab.js";
import { GuestAndCamTab } from "./components/GuestAndCamTab.js";
import { GuestJoinView } from "./components/GuestJoinView.js";
import { HelpGuideModal } from "./components/HelpGuideModal.js";
import { MobileCamView } from "./components/MobileCamView.js";
import { MultiPlatformTab } from "./components/MultiPlatformTab.js";
import { OnboardingWizardModal } from "./components/OnboardingWizardModal.js";
import { RundownAndTouchTab } from "./components/RundownAndTouchTab.js";
import { SecurityAndAuditTab } from "./components/SecurityAndAuditTab.js";
import { SocialAndAudioTab } from "./components/SocialAndAudioTab.js";
import { SoundboardAndObsTab } from "./components/SoundboardAndObsTab.js";
import { SportsTab } from "./components/SportsTab.js";
import { SystemAndDiagnosticsTab } from "./components/SystemAndDiagnosticsTab.js";
import { TeleprompterView } from "./components/TeleprompterView.js";
import { TvDataAndOpsTab } from "./components/TvDataAndOpsTab.js";

type TabId =
  | "design"
  | "lowerThird"
  | "ticker"
  | "rundown"
  | "ads"
  | "sports"
  | "guests"
  | "social"
  | "multiplatform"
  | "ai"
  | "aidirector"
  | "tvdata"
  | "obs"
  | "security"
  | "system";

interface NetworkQrInfo {
  remoteUrl: string;
  touchUrl: string;
  localUrl: string;
  overlay16x9Url: string;
  overlay9x16Url: string;
  dockUrl: string;
  qrDataUrl: string;
}

export function App() {
  const [state, setState] = useState<BroadcastState | null>(null);
  const [draft, setDraft] = useState<NewsroomPayload | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [obsTelemetry, setObsTelemetry] = useState<ObsTelemetry | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>("design");
  const [safeZone, setSafeZone] = useState<SafeZonePreset>("none");
  const [dockMode, setDockMode] = useState(
    () => new URLSearchParams(window.location.search).get("dock") === "1"
  );
  const [touchView] = useState(
    () => new URLSearchParams(window.location.search).get("view") === "touch"
  );
  const [scorerView] = useState(
    () => new URLSearchParams(window.location.search).get("view") === "scorer"
  );
  const [guestJoinView] = useState(
    () => new URLSearchParams(window.location.search).get("view") === "guest"
  );
  const [mobileCamView] = useState(
    () => new URLSearchParams(window.location.search).get("view") === "cam"
  );
  const [prompterView] = useState(
    () => new URLSearchParams(window.location.search).get("view") === "prompter"
  );
  const [helpView] = useState(
    () => new URLSearchParams(window.location.search).get("view") === "help"
  );
  const [wizardOpen, setWizardOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [qrInfo, setQrInfo] = useState<NetworkQrInfo | null>(null);
  const [brands, setBrands] = useState<BrandSummary[]>([]);
  const [cues, setCues] = useState<RundownCue[]>([]);
  const [clips, setClips] = useState<SoundboardClip[]>([]);
  const [sports, setSports] = useState<SportsState | null>(null);
  const [social, setSocial] = useState<SocialState | null>(null);
  const [studioRoom, setStudioRoom] = useState<StudioRoomState | null>(null);
  const [production, setProduction] = useState<ProductionToolsState | null>(null);
  const [multiPlatform, setMultiPlatform] = useState<MultiPlatformState | null>(null);
  const [aiDirector, setAiDirector] = useState<AiDirectorMojoState | null>(null);
  const [tvData, setTvData] = useState<TvDataOpsState | null>(null);

  // Ticker tab local inputs
  const [newTickerText, setNewTickerText] = useState("");
  const [newTickerSource, setNewTickerSource] = useState("");
  const [newRssName, setNewRssName] = useState("");
  const [newRssUrl, setNewRssUrl] = useState("");

  const wsRef = useRef<WebSocket | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? "" : prev));
    }, 3200);
  }, []);

  const loadAuxData = useCallback(async () => {
    const [bRes, rRes, sRes, qRes, spRes, soRes, rmRes, prRes, mpRes, aiRes, tvRes] = await Promise.all([
      apiFetch("/api/v1/brands"),
      apiFetch("/api/v1/rundown"),
      apiFetch("/api/v1/soundboard"),
      apiFetch("/api/v1/network/qr"),
      apiFetch("/api/v1/sports"),
      apiFetch("/api/v1/social"),
      apiFetch("/api/v1/studio/room"),
      apiFetch("/api/v1/production"),
      apiFetch("/api/v1/multiplatform"),
      apiFetch("/api/v1/aidirector"),
      apiFetch("/api/v1/tvdata")
    ]);
    if (bRes.ok) setBrands(((await bRes.json()) as { brands: BrandSummary[] }).brands);
    if (rRes.ok) setCues(((await rRes.json()) as { cues: RundownCue[] }).cues);
    if (sRes.ok) setClips(((await sRes.json()) as { clips: SoundboardClip[] }).clips);
    if (qRes.ok) setQrInfo((await qRes.json()) as NetworkQrInfo);
    if (spRes.ok) setSports(((await spRes.json()) as { sports: SportsState }).sports);
    if (soRes.ok) setSocial(((await soRes.json()) as { social: SocialState }).social);
    if (rmRes.ok) setStudioRoom(((await rmRes.json()) as { room: StudioRoomState }).room);
    if (prRes.ok)
      setProduction(((await prRes.json()) as { production: ProductionToolsState }).production);
    if (mpRes.ok)
      setMultiPlatform(((await mpRes.json()) as { multiplatform: MultiPlatformState }).multiplatform);
    if (aiRes.ok)
      setAiDirector(((await aiRes.json()) as { aidirector: AiDirectorMojoState }).aidirector);
    if (tvRes.ok)
      setTvData(((await tvRes.json()) as { tvdata: TvDataOpsState }).tvdata);
  }, []);

  useEffect(() => {
    let active = true;
    let retryMs = 500;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const token = getActiveUrlToken();

    const connect = () => {
      if (!active) return;
      const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
      const params = new URLSearchParams({
        client: touchView ? "touch" : scorerView ? "remote" : "studio"
      });
      if (token) params.set("token", token);
      const ws = new WebSocket(`${proto}//${window.location.host}/ws?${params.toString()}`);
      wsRef.current = ws;

      ws.onopen = () => {
        if (!active) return;
        setWsConnected(true);
        retryMs = 500;
      };

      ws.onmessage = (event) => {
        if (!active) return;
        try {
          const parsed = WsServerMessageSchema.parse(JSON.parse(String(event.data)));
          if (parsed.type === "state:sync") {
            setState(parsed.state);
            setDraft((prev) => prev ?? parsed.state.preview);
          } else if (parsed.type === "sports:sync") {
            setSports(parsed.sports);
          } else if (parsed.type === "social:sync") {
            setSocial(parsed.social);
          } else if (parsed.type === "studio:sync") {
            setStudioRoom(parsed.room);
          } else if (parsed.type === "production:sync") {
            setProduction(parsed.production);
          } else if (parsed.type === "multiplatform:sync") {
            setMultiPlatform(parsed.multiplatform);
          } else if (parsed.type === "aidirector:sync") {
            setAiDirector(parsed.aidirector);
          } else if (parsed.type === "tvdata:sync") {
            setTvData(parsed.tvdata);
          } else if (parsed.type === "obs:telemetry") {
            setObsTelemetry(parsed.telemetry);
          } else if (parsed.type === "session:kicked") {
            notify(`ডিসকানেক্ট করা হয়েছে: ${parsed.reason}`);
          }
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onclose = () => {
        if (!active) return;
        setWsConnected(false);
        timer = setTimeout(connect, retryMs);
        retryMs = Math.min(retryMs * 2, 5000);
      };

      ws.onerror = () => ws.close();
    };

    connect();
    void loadAuxData();

    return () => {
      active = false;
      if (timer) clearTimeout(timer);
      wsRef.current?.close();
    };
  }, [loadAuxData, notify, touchView]);

  const syncPreviewToServer = useCallback((nextDraft: NewsroomPayload) => {
    setDraft(nextDraft);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({ type: "state:replace_preview", payload: nextDraft })
        );
      } else {
        void apiFetch("/api/v1/state/preview", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(nextDraft)
        });
      }
    }, 120);
  }, []);

  const updateDraft = useCallback(
    (updater: (prev: NewsroomPayload) => NewsroomPayload) => {
      if (!draft) return;
      syncPreviewToServer(updater(draft));
    },
    [draft, syncPreviewToServer]
  );

  const pushLive = useCallback(async () => {
    if (!draft) return;
    await apiFetch("/api/v1/state/preview", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(draft)
    });
    const res = await apiFetch("/api/v1/state/push-live", { method: "POST" });
    if (res.ok) {
      const data = (await res.json()) as { state: BroadcastState };
      setState(data.state);
      notify("এয়ারে পাঠানো হয়েছে (On-Air Updated!)");
    } else {
      const err = (await res.json()) as { error?: string };
      notify(`অনুমতি নেই: ${err.error ?? res.status}`);
    }
  }, [draft, notify]);

  const undoLive = useCallback(async () => {
    const res = await apiFetch("/api/v1/state/undo", { method: "POST" });
    if (res.ok) {
      const data = (await res.json()) as { state: BroadcastState };
      setState(data.state);
      notify("আগের অন-এয়ার অবস্থা ফিরিয়ে আনা হয়েছে (Undo)");
    }
  }, [notify]);

  const setPanic = useCallback(
    async (panicMode: PanicMode) => {
      const res = await apiFetch("/api/v1/state/panic", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ panicMode })
      });
      if (res.ok) {
        const data = (await res.json()) as { state: BroadcastState };
        setState(data.state);
        notify(
          panicMode === "none"
            ? "প্যানিক মোড বন্ধ — স্বাভাবিক সম্প্রচার চালু"
            : panicMode === "hide_all"
              ? "PANIC: সব ওভারলে হাইড করা হয়েছে"
              : "PANIC: BRB স্লেট অন-এয়ারে দেওয়া হয়েছে"
        );
      }
    },
    [notify]
  );

  const quickToggle = useCallback(
    async (updater: (prev: NewsroomPayload) => NewsroomPayload, pushNow = false) => {
      if (!draft) return;
      const next = updater(draft);
      setDraft(next);
      await apiFetch("/api/v1/state/preview", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next)
      });
      if (pushNow) {
        const res = await apiFetch("/api/v1/state/push-live", { method: "POST" });
        if (res.ok) {
          const data = (await res.json()) as { state: BroadcastState };
          setState(data.state);
          notify("কুইক অ্যাকশন অন-এয়ারে আপডেট হয়েছে!");
        }
      }
    },
    [draft, notify]
  );

  const playSfx = useCallback(
    async (clipId: string) => {
      const res = await apiFetch(`/api/v1/soundboard/${clipId}/play`, { method: "POST" });
      if (res.ok) {
        notify("SFX প্লে করা হয়েছে!");
      }
    },
    [notify]
  );

  // Global Studio Hotkeys (F-CTRL-05)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        void pushLive();
      } else if (e.altKey && e.key.toLowerCase() === "z") {
        e.preventDefault();
        void undoLive();
      } else if (e.altKey && e.key.toLowerCase() === "h") {
        e.preventDefault();
        void setPanic(state?.panicMode === "hide_all" ? "none" : "hide_all");
      } else if (e.altKey && e.key.toLowerCase() === "b") {
        e.preventDefault();
        void quickToggle(
          (p) => ({
            ...p,
            badges: {
              ...p.badges,
              breakingEnabled: !p.badges.breakingEnabled,
              breakingText: p.badges.breakingText || p.lowerThird.headline
            }
          }),
          true
        );
      } else if (e.altKey && e.key.toLowerCase() === "l") {
        e.preventDefault();
        void quickToggle(
          (p) => ({
            ...p,
            ads: { ...p.ads, lband: { ...p.ads.lband, enabled: !p.ads.lband.enabled } }
          }),
          true
        );
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pushLive, undoLive, setPanic, quickToggle, state?.panicMode]);

  const isDirty = useMemo(() => {
    if (!draft || !state) return false;
    const strip = (p: NewsroomPayload) => ({
      ...p,
      lowerThird: { ...p.lowerThird, shownAt: 0 },
      badges: { ...p.badges, triggeredAt: 0 }
    });
    return JSON.stringify(strip(draft)) !== JSON.stringify(strip(state.onAir));
  }, [draft, state]);

  const uploadAsset = async (
    kind: "logos" | "ads" | "fonts" | "audio",
    file: File
  ): Promise<{ url: string; filename: string; mimeType: string } | null> => {
    const form = new FormData();
    form.append("file", file);
    const res = await apiFetch(`/api/v1/assets/upload?kind=${kind}`, {
      method: "POST",
      body: form
    });
    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      notify(`আপলোড ব্যর্থ: ${err.error ?? res.status}`);
      return null;
    }
    notify(`ফাইল আপলোড হয়েছে: ${file.name}`);
    return (await res.json()) as { url: string; filename: string; mimeType: string };
  };

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      notify(`${label} কপি হয়েছে!`);
    } catch {
      notify(text);
    }
  };

  // Dedicated Mirrored Anchor Teleprompter (`/?view=prompter`)
  if (prompterView) {
    return <TeleprompterView />;
  }

  // Dedicated Offline Help & Connection Guide (`/?view=help`)
  if (helpView) {
    return (
      <>
        <HelpGuideModal open standalone copyText={copyText} />
        {toast && <div className="eo-toast">{toast}</div>}
      </>
    );
  }

  // Dedicated Zero-App Guest Join Portal (`/?view=guest&room=...&token=...`)
  if (guestJoinView) {
    return (
      <>
        <GuestJoinView notify={notify} />
        {toast && <div className="eo-toast">{toast}</div>}
      </>
    );
  }

  // Dedicated Mobile Multi-Camera Publisher (`/?view=cam&slot=1..8&token=...`)
  if (mobileCamView) {
    return (
      <>
        <MobileCamView notify={notify} />
        {toast && <div className="eo-toast">{toast}</div>}
      </>
    );
  }

  if (!state || !draft) {
    return (
      <div className="eo-shell" style={{ alignItems: "center", justifyContent: "center" }}>
        <p>easyOBS স্টুডিও লোড হচ্ছে...</p>
      </div>
    );
  }

  // Dedicated Zero-Login Mobile Remote Scorer View (`/?view=scorer&token=...`)
  if (scorerView) {
    return (
      <div className="eo-shell">
        <header className="eo-topbar">
          <div className="eo-brand">
            <div className="eo-logo-badge">eO</div>
            <div>
              <div className="eo-title">easyOBS Remote Scorer</div>
              <div className="eo-subtitle">QR মোবাইল স্কোরার · by Kawsar</div>
            </div>
          </div>
          <span className={`eo-pill ${wsConnected ? "ok" : "warn"}`}>
            {wsConnected ? "Sync OK" : "Reconnecting..."}
          </span>
        </header>
        <main className="eo-main">
          {sports ? (
            <SportsTab
              sports={sports}
              onSportsChanged={setSports}
              copyText={copyText}
              notify={notify}
              scorerOnly
            />
          ) : (
            <p>স্কোরবোর্ড লোড হচ্ছে...</p>
          )}
        </main>
        {toast && <div className="eo-toast">{toast}</div>}
      </div>
    );
  }

  // Dedicated full-screen Mobile Touch Control Pad mode (`/?view=touch`)
  if (touchView) {
    return (
      <div className="eo-shell">
        <header className="eo-topbar">
          <div className="eo-brand">
            <div className="eo-logo-badge">eO</div>
            <div>
              <div className="eo-title">easyOBS Touch Deck</div>
              <div className="eo-subtitle">{state.brandName} · by Kawsar</div>
            </div>
          </div>
          <span className={`eo-pill ${wsConnected ? "ok" : "warn"}`}>
            {wsConnected ? "Sync OK" : "Reconnecting..."}
          </span>
        </header>
        <main className="eo-main">
          <RundownAndTouchTab
            cues={cues}
            clips={clips}
            state={state}
            draft={draft}
            touchUrl={qrInfo?.touchUrl ?? ""}
            onCuesChanged={setCues}
            onStateChanged={(s) => {
              setState(s);
              setDraft(s.preview);
            }}
            onPushLive={pushLive}
            onUndo={undoLive}
            onPanic={setPanic}
            onQuickToggle={quickToggle}
            onPlaySfx={playSfx}
            notify={notify}
            touchOnly
          />
        </main>
        {toast && <div className="eo-toast">{toast}</div>}
      </div>
    );
  }

  const aspect = draft.aspectRatio;
  const previewSrc = `/overlay/?mode=preview&bg=demo&aspect=${aspect}&fps=${draft.fpsMode}&safezone=${safeZone}`;
  const liveSrc = `/overlay/?mode=live&bg=demo&aspect=${state.onAir.aspectRatio}&fps=${state.onAir.fpsMode}`;

  return (
    <div className={`eo-shell ${dockMode ? "dock-mode" : ""}`}>
      {/* Top Broadcast Control & Stream Health Bar */}
      <header className="eo-topbar">
        <div className="eo-brand">
          <div className="eo-logo-badge">eO</div>
          <div>
            <div className="eo-title">
              {EASYOBS_META.appName} <span style={{ color: "#38bdf8", fontSize: 13 }}>v{EASYOBS_META.version}</span>
            </div>
            <div className="eo-subtitle">
              {state.brandName} · {EASYOBS_META.appId} · by {EASYOBS_META.authorName}
            </div>
          </div>
          <span className={`eo-pill ${wsConnected ? "ok" : "warn"}`}>
            {wsConnected ? <Wifi size={13} /> : <WifiOff size={13} />}
            {wsConnected ? "Sync OK" : "Reconnecting..."}
          </span>
          <span
            className={`eo-pill ${
              obsTelemetry?.healthStatus === "critical"
                ? "live"
                : obsTelemetry?.healthStatus === "warn"
                  ? "warn"
                  : obsTelemetry?.connected
                    ? "ok"
                    : ""
            }`}
          >
            <Activity size={13} />
            {obsTelemetry?.connected
              ? `OBS ${obsTelemetry.fps}fps · CPU ${obsTelemetry.cpuUsage}% · Drop ${obsTelemetry.droppedFrames}`
              : "OBS: Offline"}
          </span>
        </div>

        <div className="eo-actions">
          <button
            className={`eo-btn primary ${isDirty ? "dirty" : ""}`}
            onClick={() => void pushLive()}
            title="Ctrl + Enter"
          >
            <Send size={15} />
            এয়ারে পাঠান (Ctrl+Enter)
          </button>

          <button
            className="eo-btn"
            disabled={state.undoDepth === 0}
            onClick={() => void undoLive()}
            title="Alt + Z"
          >
            <RotateCcw size={15} />
            আগেরটি ফেরান ({state.undoDepth})
          </button>

          <button
            className={`eo-btn danger ${state.panicMode === "hide_all" ? "active" : ""}`}
            onClick={() =>
              void setPanic(state.panicMode === "hide_all" ? "none" : "hide_all")
            }
          >
            <ShieldAlert size={15} />
            {state.panicMode === "hide_all" ? "ওভারলে দেখান" : "সব হাইড (Panic)"}
          </button>

          <button
            className={`eo-btn danger ${state.panicMode === "brb_slate" ? "active" : ""}`}
            onClick={() =>
              void setPanic(state.panicMode === "brb_slate" ? "none" : "brb_slate")
            }
          >
            <AlertTriangle size={15} />
            {state.panicMode === "brb_slate" ? "BRB বন্ধ করুন" : "BRB স্লেট"}
          </button>

          <button className="eo-btn" onClick={() => setWizardOpen(true)}>
            <Sparkles size={14} /> উইজার্ড
          </button>

          <button className="eo-btn" onClick={() => setHelpOpen(true)}>
            <HelpCircle size={14} /> হেল্প ও গাইড
          </button>

          <button className="eo-btn" onClick={() => setDockMode((v) => !v)}>
            <Monitor size={15} />
            {dockMode ? "ফুল ভিউ" : "ডক মোড"}
          </button>
        </div>
      </header>

      {/* Stream Health Warning Banner (F-OBS-05) */}
      {obsTelemetry?.alerts && obsTelemetry.alerts.length > 0 && (
        <div
          style={{
            background: "rgba(220, 38, 38, 0.2)",
            borderBottom: "1px solid rgba(239, 68, 68, 0.5)",
            padding: "6px 16px",
            fontSize: 13,
            color: "#fecaca",
            fontWeight: 600
          }}
        >
          ⚠ স্ট্রিম হেলথ অ্যালার্ট: {obsTelemetry.alerts.join(" · ")}
        </div>
      )}

      <main className="eo-main">
        {/* Dual Live Monitors */}
        <section className="eo-monitors">
          <div className="eo-monitor-card preview">
            <div className="eo-monitor-header">
              <div className="eo-row">
                <span className="eo-pill warn">PREVIEW ({aspect})</span>
                {isDirty ? (
                  <span style={{ color: "#fbbf24", fontSize: 12, fontWeight: 600 }}>
                    ● পরিবর্তন অপেক্ষমাণ — এয়ারে পাঠান
                  </span>
                ) : (
                  <span style={{ color: "#94a3b8", fontSize: 12 }}>অন-এয়ারের সাথে মিল আছে</span>
                )}
              </div>
              <select
                className="eo-select"
                style={{ width: "auto", padding: "4px 8px", fontSize: 12 }}
                value={safeZone}
                onChange={(e) => setSafeZone(e.target.value as SafeZonePreset)}
                aria-label="Safe Zone Guide"
              >
                <option value="none">Safe-Zone: বন্ধ</option>
                <option value="title_safe">Broadcast Title Safe</option>
                <option value="facebook_live">Facebook Live UI Zone</option>
                <option value="youtube_live">YouTube Player Zone</option>
                <option value="reels_9x16">Reels / TikTok 9:16 Zone</option>
              </select>
            </div>
            <div className={`eo-monitor-frame ${aspect === "9x16" ? "portrait" : ""}`}>
              <iframe src={previewSrc} title="easyOBS Preview" />
            </div>
          </div>

          <div className="eo-monitor-card live">
            <div className="eo-monitor-header">
              <div className="eo-row">
                <span className="eo-pill live">
                  <Radio size={12} /> ON-AIR (LIVE · {state.onAir.aspectRatio})
                </span>
                {state.panicMode !== "none" && (
                  <span className="eo-pill live">PANIC: {state.panicMode}</span>
                )}
              </div>
              <span style={{ color: "#94a3b8", fontSize: 12 }}>
                Rev #{state.revision} · {state.onAir.fpsMode}fps
              </span>
            </div>
            <div
              className={`eo-monitor-frame ${
                state.onAir.aspectRatio === "9x16" ? "portrait" : ""
              }`}
            >
              <iframe src={liveSrc} title="easyOBS On-Air Live" />
            </div>
          </div>
        </section>

        {/* 7 Modular Studio Tabs */}
        <nav className="eo-tabs">
          <button
            className={`eo-tab ${activeTab === "design" ? "active" : ""}`}
            onClick={() => setActiveTab("design")}
          >
            <Palette size={15} /> ডিজাইন, থিম ও ব্র্যান্ড
          </button>
          <button
            className={`eo-tab ${activeTab === "lowerThird" ? "active" : ""}`}
            onClick={() => setActiveTab("lowerThird")}
          >
            <LayoutTemplate size={15} /> লোয়ার-থার্ড, কার্ড ও QR
          </button>
          <button
            className={`eo-tab ${activeTab === "ticker" ? "active" : ""}`}
            onClick={() => setActiveTab("ticker")}
          >
            <Rss size={15} /> টিকার ও RSS
          </button>
          <button
            className={`eo-tab ${activeTab === "rundown" ? "active" : ""}`}
            onClick={() => setActiveTab("rundown")}
          >
            <ListChecks size={15} /> রানডাউন ও টাচ-ডেক
          </button>
          <button
            className={`eo-tab ${activeTab === "ads" ? "active" : ""}`}
            onClick={() => setActiveTab("ads")}
          >
            <ImageIcon size={15} /> বিজ্ঞাপন, L-Band ও রিপোর্ট
          </button>
          <button
            className={`eo-tab ${activeTab === "sports" ? "active" : ""}`}
            onClick={() => setActiveTab("sports")}
          >
            <Trophy size={15} /> স্পোর্টস ও রিপ্লে
          </button>
          <button
            className={`eo-tab ${activeTab === "guests" ? "active" : ""}`}
            onClick={() => setActiveTab("guests")}
          >
            <Users size={15} /> গেস্ট, পডকাস্ট ও ৮-ক্যাম
          </button>
          <button
            className={`eo-tab ${activeTab === "social" ? "active" : ""}`}
            onClick={() => setActiveTab("social")}
          >
            <MessageSquare size={15} /> সোশ্যাল, পোল ও সিঙ্ক
          </button>
          <button
            className={`eo-tab ${activeTab === "multiplatform" ? "active" : ""}`}
            onClick={() => setActiveTab("multiplatform")}
          >
            <Globe size={15} /> মাল্টি-প্ল্যাটফর্ম হাব
          </button>
          <button
            className={`eo-tab ${activeTab === "ai" ? "active" : ""}`}
            onClick={() => setActiveTab("ai")}
          >
            <Scissors size={15} /> AI, রিলস, প্রম্পটার ও SRT
          </button>
          <button
            className={`eo-tab ${activeTab === "aidirector" ? "active" : ""}`}
            onClick={() => setActiveTab("aidirector")}
          >
            <Bot size={15} /> AI ডিরেক্টর, MoJo ও টানেল
          </button>
          <button
            className={`eo-tab ${activeTab === "tvdata" ? "active" : ""}`}
            onClick={() => setActiveTab("tvdata")}
          >
            <BarChart3 size={15} /> ডেটা চার্ট, প্লেআউট ও ব্যাকআপ
          </button>
          <button
            className={`eo-tab ${activeTab === "obs" ? "active" : ""}`}
            onClick={() => setActiveTab("obs")}
          >
            <Tv size={15} /> সাউন্ডবোর্ড, OBS ও অডিও
          </button>
          <button
            className={`eo-tab ${activeTab === "security" ? "active" : ""}`}
            onClick={() => setActiveTab("security")}
          >
            <ShieldCheck size={15} /> সিকিউরিটি, ডিভাইস ও লগ
          </button>
          <button
            className={`eo-tab ${activeTab === "system" ? "active" : ""}`}
            onClick={() => setActiveTab("system")}
          >
            <Gauge size={15} /> সিস্টেম, আপডেট ও ডায়াগনস্টিক
          </button>
        </nav>

        {activeTab === "design" && (
          <DesignBrandTab
            draft={draft}
            brands={brands}
            activeBrandId={state.brandId}
            updateDraft={updateDraft}
            uploadAsset={uploadAsset}
            onBrandStateUpdated={(s, nextBrands) => {
              setState(s);
              setDraft(s.preview);
              setBrands(nextBrands);
              void loadAuxData();
            }}
            onBrandsListUpdated={setBrands}
            notify={notify}
          />
        )}

        {activeTab === "lowerThird" && (
          <CardsAndQrTab draft={draft} updateDraft={updateDraft} uploadAsset={uploadAsset} />
        )}

        {activeTab === "ticker" && (
          <div className="eo-grid-2">
            <div className="eo-card">
              <h3>চলমান শিরোনাম (৬০fps বাংলা টিকার)</h3>
              <div className="eo-row">
                <label className="eo-switch">
                  <input
                    type="checkbox"
                    checked={draft.ticker.visible}
                    onChange={(e) =>
                      updateDraft((p) => ({
                        ...p,
                        ticker: { ...p.ticker, visible: e.target.checked }
                      }))
                    }
                  />
                  টিকার চালু
                </label>
                <input
                  className="eo-input"
                  style={{ width: 150 }}
                  value={draft.ticker.label}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      ticker: { ...p.ticker, label: e.target.value }
                    }))
                  }
                />
                <select
                  className="eo-select"
                  style={{ width: 150 }}
                  value={draft.ticker.separatorMode}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      ticker: {
                        ...p.ticker,
                        separatorMode: e.target.value as "logo" | "bullet" | "pipe"
                      }
                    }))
                  }
                >
                  <option value="bullet">সেপারেটর: ◆</option>
                  <option value="logo">সেপারেটর: লোগো</option>
                  <option value="pipe">সেপারেটর: |</option>
                </select>
              </div>
              <div className="eo-field">
                <label>স্ক্রল স্পিড: {draft.ticker.speedPxPerSec} px/s</label>
                <input
                  type="range"
                  min={40}
                  max={220}
                  value={draft.ticker.speedPxPerSec}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      ticker: { ...p.ticker, speedPxPerSec: Number(e.target.value) }
                    }))
                  }
                />
              </div>
              <div className="eo-row">
                <input
                  className="eo-input"
                  style={{ flex: "2 1 200px" }}
                  placeholder="নতুন বাংলা শিরোনাম লিখুন..."
                  value={newTickerText}
                  onChange={(e) => setNewTickerText(e.target.value)}
                />
                <input
                  className="eo-input"
                  style={{ flex: "1 1 120px" }}
                  placeholder="সোর্স"
                  value={newTickerSource}
                  onChange={(e) => setNewTickerSource(e.target.value)}
                />
                <button
                  className="eo-btn primary"
                  onClick={() => {
                    if (!newTickerText.trim()) return;
                    updateDraft((p) => ({
                      ...p,
                      ticker: {
                        ...p.ticker,
                        items: [
                          ...p.ticker.items,
                          {
                            id: `${EASYOBS_META.obsIdPrefix}tick_${Date.now()}`,
                            text: newTickerText.trim(),
                            source: newTickerSource.trim(),
                            enabled: true
                          }
                        ]
                      }
                    }));
                    setNewTickerText("");
                    setNewTickerSource("");
                  }}
                >
                  যোগ
                </button>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {draft.ticker.items.map((item) => (
                  <div key={item.id} className="eo-list-item">
                    <input
                      type="checkbox"
                      checked={item.enabled}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          ticker: {
                            ...p.ticker,
                            items: p.ticker.items.map((t) =>
                              t.id === item.id ? { ...t, enabled: e.target.checked } : t
                            )
                          }
                        }))
                      }
                    />
                    <span style={{ flex: "1 1 180px" }}>{item.text}</span>
                    {item.source && <span className="eo-pill">{item.source}</span>}
                    <button
                      className="eo-btn danger"
                      style={{ padding: "4px 8px" }}
                      onClick={() =>
                        updateDraft((p) => ({
                          ...p,
                          ticker: {
                            ...p.ticker,
                            items: p.ticker.items.filter((t) => t.id !== item.id)
                          }
                        }))
                      }
                    >
                      মুছুন
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="eo-card">
              <h3>অটো নিউজ ফিড (RSS / WordPress)</h3>
              <div className="eo-row">
                <label className="eo-switch">
                  <input
                    type="checkbox"
                    checked={draft.ticker.rssEnabled}
                    onChange={(e) =>
                      updateDraft((p) => ({
                        ...p,
                        ticker: { ...p.ticker, rssEnabled: e.target.checked }
                      }))
                    }
                  />
                  RSS শিরোনাম টিকারে যুক্ত করুন
                </label>
                <button
                  className="eo-btn"
                  onClick={async () => {
                    await apiFetch("/api/v1/state/preview", {
                      method: "PUT",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify(draft)
                    });
                    const res = await apiFetch("/api/v1/rss/refresh", { method: "POST" });
                    const data = (await res.json()) as {
                      count: number;
                      errors: string[];
                      state: BroadcastState;
                    };
                    setState(data.state);
                    setDraft(data.state.preview);
                    notify(
                      data.errors.length > 0
                        ? `RSS ত্রুটি: ${data.errors[0]}`
                        : `${data.count}টি RSS শিরোনাম লোড হয়েছে`
                    );
                  }}
                >
                  <RefreshCw size={14} /> এখনই RSS রিফ্রেশ
                </button>
              </div>
              <div className="eo-row">
                <input
                  className="eo-input"
                  style={{ flex: "1 1 200px" }}
                  placeholder="সাইটের নাম (যেমন: প্রথম আলো)"
                  value={newRssName}
                  onChange={(e) => setNewRssName(e.target.value)}
                />
                <input
                  className="eo-input"
                  style={{ flex: "2 1 240px" }}
                  placeholder="https://example.com/feed"
                  value={newRssUrl}
                  onChange={(e) => setNewRssUrl(e.target.value)}
                />
                <button
                  className="eo-btn primary"
                  onClick={() => {
                    if (!newRssUrl.trim()) return;
                    updateDraft((p) => ({
                      ...p,
                      ticker: {
                        ...p.ticker,
                        rssFeeds: [
                          ...p.ticker.rssFeeds,
                          {
                            id: `${EASYOBS_META.obsIdPrefix}feed_${Date.now()}`,
                            name: newRssName.trim() || "RSS",
                            url: newRssUrl.trim(),
                            enabled: true
                          }
                        ]
                      }
                    }));
                    setNewRssName("");
                    setNewRssUrl("");
                  }}
                >
                  ফিড যোগ
                </button>
              </div>
              {draft.ticker.rssFeeds.map((feed) => (
                <div key={feed.id} className="eo-list-item">
                  <span style={{ fontWeight: 700 }}>{feed.name}</span>
                  <span className="eo-code">{feed.url}</span>
                  <button
                    className="eo-btn danger"
                    style={{ padding: "4px 8px" }}
                    onClick={() =>
                      updateDraft((p) => ({
                        ...p,
                        ticker: {
                          ...p.ticker,
                          rssFeeds: p.ticker.rssFeeds.filter((f) => f.id !== feed.id)
                        }
                      }))
                    }
                  >
                    মুছুন
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === "rundown" && (
          <RundownAndTouchTab
            cues={cues}
            clips={clips}
            state={state}
            draft={draft}
            touchUrl={qrInfo?.touchUrl ?? ""}
            onCuesChanged={setCues}
            onStateChanged={(s) => {
              setState(s);
              setDraft(s.preview);
            }}
            onPushLive={pushLive}
            onUndo={undoLive}
            onPanic={setPanic}
            onQuickToggle={quickToggle}
            onPlaySfx={playSfx}
            notify={notify}
          />
        )}

        {activeTab === "ads" && (
          <AdsAndProofTab
            draft={draft}
            updateDraft={updateDraft}
            uploadAsset={uploadAsset}
          />
        )}

        {activeTab === "sports" && sports && (
          <SportsTab
            sports={sports}
            onSportsChanged={setSports}
            copyText={copyText}
            notify={notify}
          />
        )}

        {activeTab === "guests" && studioRoom && (
          <GuestAndCamTab
            room={studioRoom}
            onRoomChanged={setStudioRoom}
            copyText={copyText}
            notify={notify}
          />
        )}

        {activeTab === "social" && social && (
          <SocialAndAudioTab
            social={social}
            obsTelemetry={obsTelemetry}
            onSocialChanged={setSocial}
            notify={notify}
          />
        )}

        {activeTab === "multiplatform" && multiPlatform && (
          <MultiPlatformTab
            mp={multiPlatform}
            onMpChanged={setMultiPlatform}
            onSocialChanged={setSocial}
            notify={notify}
          />
        )}

        {activeTab === "ai" && production && (
          <AiAndMediaTab
            production={production}
            onProductionChanged={setProduction}
            notify={notify}
          />
        )}

        {activeTab === "aidirector" && aiDirector && (
          <AiDirectorAndMojoTab
            ai={aiDirector}
            room={studioRoom}
            onAiChanged={setAiDirector}
            onStateChanged={(s) => {
              setState(s);
              setDraft(s.preview);
            }}
            onProductionChanged={setProduction}
            copyText={copyText}
            notify={notify}
          />
        )}

        {activeTab === "tvdata" && tvData && (
          <TvDataAndOpsTab
            tvdata={tvData}
            channelName={draft.branding.channelName}
            primaryColor={draft.branding.primaryColor}
            accentColor={draft.branding.accentColor}
            onTvDataChanged={setTvData}
            onStateChanged={(s) => {
              setState(s);
              setDraft(s.preview);
            }}
            notify={notify}
          />
        )}

        {activeTab === "obs" && (
          <SoundboardAndObsTab
            draft={draft}
            obsTelemetry={obsTelemetry}
            clips={clips}
            qrInfo={qrInfo}
            onObsTelemetry={setObsTelemetry}
            onClipsChanged={setClips}
            onPlaySfx={playSfx}
            uploadAsset={uploadAsset}
            copyText={copyText}
            notify={notify}
          />
        )}

        {activeTab === "security" && (
          <SecurityAndAuditTab copyText={copyText} notify={notify} />
        )}

        {activeTab === "system" && (
          <SystemAndDiagnosticsTab
            onStateChanged={(s) => {
              setState(s);
              setDraft(s.preview);
            }}
            copyText={copyText}
            notify={notify}
          />
        )}
      </main>

      <OnboardingWizardModal
        open={wizardOpen}
        draft={draft}
        onClose={() => setWizardOpen(false)}
        updateDraft={updateDraft}
        onPushLive={pushLive}
        notify={notify}
      />

      <HelpGuideModal
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        copyText={copyText}
      />

      {toast && <div className="eo-toast">{toast}</div>}
    </div>
  );
}
