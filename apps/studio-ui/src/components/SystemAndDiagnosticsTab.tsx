import React, { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Copy,
  Cpu,
  Download,
  Gauge,
  HardDrive,
  Lock,
  Package,
  RefreshCw,
  ShieldCheck,
  Unlock
} from "lucide-react";
import { BroadcastState, FpsMode } from "@kawsar/shared";
import { apiFetch, getActiveUrlToken } from "../api.js";

interface SystemHealthData {
  system: {
    version: string;
    appId: string;
    authorId: string;
    platform: string;
    arch: string;
    hostname: string;
    nodeVersion: string;
    ffmpegAvailable: boolean;
    uptimeSeconds: number;
    fpsMode: FpsMode;
    performanceProfile: "gpu_60fps" | "lite_30fps";
    processMemory: { rssMb: number; heapUsedMb: number; heapTotalMb: number };
    systemMemory: { totalMb: number; freeMb: number; usedPercent: number };
    cpuCount: number;
    cpuModel: string;
    eventLoopLagMs: number;
    sqliteDbSizeKb: number;
    wsClientCount: number;
    watchdog: {
      supervised: boolean;
      restartCount: number;
      recentEvents: Array<{ ts: number; event: string; detail: string }>;
    };
  };
  updateStatus: {
    currentVersion: string;
    latestVersion: string;
    updateAvailable: boolean;
    checkedAt: number;
    source: string;
    broadcastBusy: boolean;
    busyReason: string;
    deferredUntilIdle: boolean;
    pendingVersion: string | null;
    releaseNotes: string;
  };
}

interface DependencyItem {
  id: "node" | "ffmpeg" | "obs" | "cloudflared" | "tailscale" | "git";
  name: string;
  purposeBn: string;
  required: boolean;
  installed: boolean;
  version: string;
  binaryPath: string;
  canAutoInstall: boolean;
  installCommand: string;
  installState: "idle" | "installing" | "installed" | "manual_required" | "error";
  lastLog: string;
  lastError: string;
}

interface DependencyReport {
  platform: string;
  checkedAt: number;
  summary: {
    total: number;
    installedCount: number;
    missingRequiredCount: number;
    allRequiredReady: boolean;
  };
  dependencies: DependencyItem[];
}

interface Props {
  onStateChanged: (next: BroadcastState) => void;
  copyText: (text: string, label: string) => void;
  notify: (msg: string) => void;
}

function formatUptime(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${h}h ${m}m ${s}s`;
}

export function SystemAndDiagnosticsTab({ onStateChanged, copyText, notify }: Props) {
  const [data, setData] = useState<SystemHealthData | null>(null);
  const [depReport, setDepReport] = useState<DependencyReport | null>(null);
  const [installingId, setInstallingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [updateMsg, setUpdateMsg] = useState("");
  const [liveLockSim, setLiveLockSim] = useState(false);

  const loadHealth = useCallback(async () => {
    setLoading(true);
    try {
      const [hRes, dRes] = await Promise.all([
        apiFetch("/api/v1/system/health"),
        apiFetch("/api/v1/system/dependencies")
      ]);
      if (hRes.ok) {
        setData((await hRes.json()) as SystemHealthData);
      }
      if (dRes.ok) {
        setDepReport((await dRes.json()) as DependencyReport);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHealth();
    const timer = setInterval(() => void loadHealth(), 5000);
    return () => clearInterval(timer);
  }, [loadHealth]);

  const switchFpsMode = async (fpsMode: FpsMode) => {
    const res = await apiFetch("/api/v1/system/fps-mode", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fpsMode })
    });
    if (res.ok) {
      const json = (await res.json()) as {
        state: BroadcastState;
        system: SystemHealthData["system"];
      };
      onStateChanged(json.state);
      setData((prev) => (prev ? { ...prev, system: json.system } : prev));
      notify(
        fpsMode === 30
          ? "30fps Lite Mode চালু — কম CPU/GPU ব্যবহারের জন্য অপ্টিমাইজড"
          : "60fps GPU Mode চালু — সর্বোচ্চ স্মুথ ব্রডকাস্ট কোয়ালিটি"
      );
    }
  };

  const checkUpdate = async (simulateNewVersion = false) => {
    const res = await apiFetch("/api/v1/system/update/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        simulateNewVersion
          ? {
              overrideManifest: {
                version: "1.1.0",
                notes: "টেস্ট আপডেট ম্যানিফেস্ট — আইডল সেফটি গার্ড যাচাইয়ের জন্য"
              }
            }
          : {}
      )
    });
    if (res.ok) {
      const json = (await res.json()) as { updateStatus: SystemHealthData["updateStatus"] };
      setData((prev) => (prev ? { ...prev, updateStatus: json.updateStatus } : prev));
      setUpdateMsg(
        json.updateStatus.updateAvailable
          ? `নতুন ভার্সন পাওয়া গেছে: v${json.updateStatus.latestVersion}`
          : `আপনি সর্বশেষ ভার্সন v${json.updateStatus.currentVersion} ব্যবহার করছেন`
      );
    }
  };

  const toggleLiveLock = async () => {
    const next = !liveLockSim;
    const res = await apiFetch("/api/v1/system/update/simulate-live-lock", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: next })
    });
    if (res.ok) {
      const json = (await res.json()) as { updateStatus: SystemHealthData["updateStatus"] };
      setLiveLockSim(next);
      setData((prev) => (prev ? { ...prev, updateStatus: json.updateStatus } : prev));
      notify(next ? "অন-এয়ার আপডেট লক সিমুলেশন চালু" : "অন-এয়ার আপডেট লক বন্ধ (আইডল)");
    }
  };

  const applyUpdate = async () => {
    const res = await apiFetch("/api/v1/system/update/apply", { method: "POST" });
    const json = (await res.json()) as {
      allowed: boolean;
      blockedByLive: boolean;
      message: string;
      status: SystemHealthData["updateStatus"];
    };
    setData((prev) => (prev ? { ...prev, updateStatus: json.status } : prev));
    setUpdateMsg(json.message);
    notify(json.blockedByLive ? "আপডেট ব্লক করা হয়েছে (OBS লাইভ/লকড)!" : "আইডল আপডেট চেক সফল!");
  };

  const token = getActiveUrlToken();
  const diagZipUrl = `/api/v1/system/diagnostics.zip${token ? `?token=${encodeURIComponent(token)}` : ""}`;

  if (!data) {
    return (
      <div className="eo-card">
        <p>সিস্টেম টেলিমেট্রি লোড হচ্ছে...</p>
      </div>
    );
  }

  const { system, updateStatus } = data;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {/* 0. Cross-Platform Dependency Health Checker & 1-Click Auto Installer */}
      {depReport && (
        <div className="eo-card">
          <div className="eo-row" style={{ justifyContent: "space-between" }}>
            <h3>
              <Package size={16} /> ডিপেন্ডেন্সি হেলথ চেকার ও ১-ক্লিক ইনস্টলার ({depReport.platform})
            </h3>
            <div className="eo-row">
              <span
                className={`eo-pill ${
                  depReport.summary.allRequiredReady ? "ok" : "warn"
                }`}
              >
                {depReport.summary.allRequiredReady ? (
                  <>
                    <CheckCircle2 size={12} /> সব প্রয়োজনীয় টুল রেডি (
                    {depReport.summary.installedCount}/{depReport.summary.total})
                  </>
                ) : (
                  <>
                    <AlertTriangle size={12} /> {depReport.summary.missingRequiredCount}টি
                    প্রয়োজনীয় টুল ইনস্টল নেই!
                  </>
                )}
              </span>
              <button
                className="eo-btn"
                onClick={async () => {
                  const res = await apiFetch("/api/v1/system/dependencies/rescan", {
                    method: "POST"
                  });
                  if (res.ok) {
                    setDepReport((await res.json()) as DependencyReport);
                    notify("সব ডিপেন্ডেন্সি রি-স্ক্যান সম্পন্ন হয়েছে");
                  }
                }}
              >
                <RefreshCw size={13} /> রি-স্ক্যান
              </button>
            </div>
          </div>

          <div className="eo-grid-2" style={{ gap: 8, alignItems: "start" }}>
            {depReport.dependencies.map((dep) => {
              const busy = installingId === dep.id || dep.installState === "installing";
              return (
                <div
                  key={dep.id}
                  className="eo-list-item"
                  style={{ flexDirection: "column", alignItems: "stretch", gap: 6 }}
                >
                  <div
                    className="eo-row"
                    style={{
                      justifyContent: "space-between",
                      flexWrap: "nowrap",
                      alignItems: "flex-start",
                      gap: 8
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        flexWrap: "wrap",
                        minWidth: 0
                      }}
                    >
                      <strong style={{ fontSize: 13 }}>{dep.name}</strong>
                      <span className="eo-pill" style={{ fontSize: 10.5 }}>
                        {dep.required ? "আবশ্যক" : "ঐচ্ছিক"}
                      </span>
                    </div>
                    <span
                      style={{ flexShrink: 0, whiteSpace: "nowrap" }}
                      className={`eo-pill ${
                        dep.installed
                          ? "ok"
                          : dep.required
                            ? "live"
                            : "warn"
                      }`}
                    >
                      {dep.installed
                        ? "✓ ইনস্টল আছে"
                        : busy
                          ? "ইনস্টল হচ্ছে..."
                          : "✕ ইনস্টল নেই"}
                    </span>
                  </div>

                  <div style={{ fontSize: 11.5, color: "#94a3b8", wordBreak: "break-word" }}>
                    {dep.installed ? (
                      <span>
                        ভার্সন: <code>{dep.version || "Detected"}</code>
                        {dep.binaryPath ? ` · ${dep.binaryPath}` : ""}
                      </span>
                    ) : (
                      <span>{dep.purposeBn}</span>
                    )}
                  </div>

                  {!dep.installed && (
                    <div className="eo-row">
                      <button
                        className="eo-btn primary"
                        style={{ padding: "5px 10px", fontSize: 12 }}
                        disabled={busy}
                        onClick={async () => {
                          setInstallingId(dep.id);
                          try {
                            const res = await apiFetch(
                              `/api/v1/system/dependencies/${dep.id}/install`,
                              {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ dryRun: false })
                              }
                            );
                            if (res.ok) {
                              const json = (await res.json()) as {
                                message: string;
                                report: DependencyReport;
                              };
                              setDepReport(json.report);
                              notify(json.message);
                            }
                          } finally {
                            setInstallingId(null);
                          }
                        }}
                      >
                        <Download size={13} />{" "}
                        {busy ? "ইনস্টল হচ্ছে..." : "১-ক্লিক ইনস্টল"}
                      </button>
                      <button
                        className="eo-btn"
                        style={{ padding: "5px 9px", fontSize: 12 }}
                        onClick={() => copyText(dep.installCommand, `${dep.name} ইনস্টল কমান্ড`)}
                      >
                        <Copy size={12} /> কমান্ড কপি
                      </button>
                    </div>
                  )}

                  {(dep.lastError || (dep.lastLog && !dep.installed)) && (
                    <div
                      className="eo-code"
                      style={{
                        fontSize: 11.5,
                        color: dep.lastError ? "#fca5a5" : "#cbd5e1"
                      }}
                    >
                      {dep.lastError || dep.lastLog}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="eo-grid-2" style={{ alignItems: "start" }}>
        {/* 1. Performance Mode (60fps GPU vs 30fps Lite) & Live Telemetry (F-PROD-06) */}
        <div className="eo-card">
          <div className="eo-row" style={{ justifyContent: "space-between" }}>
            <h3>
              <Gauge size={16} /> পারফরম্যান্স প্রোফাইল ও সিস্টেম টেলিমেট্রি
            </h3>
            <button
              className="eo-btn"
              onClick={() => void loadHealth()}
              aria-label="টেলিমেট্রি রিফ্রেশ"
              disabled={loading}
            >
              <RefreshCw size={14} /> রিফ্রেশ
            </button>
          </div>

          <div className="eo-row">
            <button
              className={`eo-btn ${system.fpsMode === 60 ? "primary" : ""}`}
              onClick={() => void switchFpsMode(60)}
            >
              <Cpu size={14} /> 60fps GPU Mode (স্টুডিও)
            </button>
            <button
              className={`eo-btn ${system.fpsMode === 30 ? "primary" : ""}`}
              onClick={() => void switchFpsMode(30)}
            >
              <Activity size={14} /> 30fps Lite Mode (লো CPU)
            </button>
          </div>

          <div className="eo-grid-2" style={{ gap: 8 }}>
            <div className="eo-list-item" style={{ flexDirection: "column", alignItems: "flex-start" }}>
              <span style={{ fontSize: 11, color: "#94a3b8" }}>সার্ভার মেমোরি (RSS / Heap)</span>
              <strong>
                {system.processMemory.rssMb} MB / {system.processMemory.heapUsedMb} MB
              </strong>
            </div>
            <div className="eo-list-item" style={{ flexDirection: "column", alignItems: "flex-start" }}>
              <span style={{ fontSize: 11, color: "#94a3b8" }}>ইভেন্ট-লুপ ল্যাগ ও আপটাইম</span>
              <strong>
                {system.eventLoopLagMs} ms · {formatUptime(system.uptimeSeconds)}
              </strong>
            </div>
            <div className="eo-list-item" style={{ flexDirection: "column", alignItems: "flex-start" }}>
              <span style={{ fontSize: 11, color: "#94a3b8" }}>প্ল্যাটফর্ম ও FFmpeg</span>
              <strong>
                {system.platform}/{system.arch} · FFmpeg:{" "}
                {system.ffmpegAvailable ? "OK" : "Missing"}
              </strong>
            </div>
            <div className="eo-list-item" style={{ flexDirection: "column", alignItems: "flex-start" }}>
              <span style={{ fontSize: 11, color: "#94a3b8" }}>SQLite DB ও লাইভ ক্লায়েন্ট</span>
              <strong>
                {system.sqliteDbSizeKb} KB · {system.wsClientCount} WS
              </strong>
            </div>
          </div>

          <div className="eo-code">
            CPU: {system.cpuModel} ({system.cpuCount} cores) ·{" "}
            <span style={{ whiteSpace: "nowrap" }}>
              RAM Free: {system.systemMemory.freeMb}/{system.systemMemory.totalMb} MB (
              {system.systemMemory.usedPercent}% used)
            </span>
          </div>
        </div>

        {/* 2. Safe Idle Auto-Updater (F-PROD-19) */}
        <div className="eo-card">
          <h3>
            <ShieldCheck size={16} /> সেফ আইডল অটো-আপডেটার (অন-এয়ার সেফটি লক)
          </h3>

          <div className="eo-row">
            <span className="eo-pill ok">বর্তমান: v{updateStatus.currentVersion}</span>
            <span className={`eo-pill ${updateStatus.updateAvailable ? "warn" : "ok"}`}>
              সর্বশেষ: v{updateStatus.latestVersion}
            </span>
            <span className={`eo-pill ${updateStatus.broadcastBusy ? "live" : "ok"}`}>
              {updateStatus.broadcastBusy ? (
                <>
                  <Lock size={12} /> অন-এয়ার লকড
                </>
              ) : (
                <>
                  <Unlock size={12} /> OBS আইডল
                </>
              )}
            </span>
          </div>

          <p style={{ fontSize: 12.5, color: "#cbd5e1", margin: 0 }}>
            OBS-এ লাইভ স্ট্রিমিং বা রেকর্ডিং চালু থাকলে easyOBS কখনোই জোর করে আপডেট বা রিস্টার্ট
            করে না; সম্প্রচার শেষ হলে আইডল অবস্থায় আপডেট প্রযোজ্য হয়।
          </p>

          <div className="eo-row">
            <button className="eo-btn primary" onClick={() => void checkUpdate(false)}>
              <RefreshCw size={14} /> আপডেট চেক করুন
            </button>
            <button className="eo-btn" onClick={() => void applyUpdate()}>
              <CheckCircle2 size={14} /> আপডেট প্রয়োগ / যাচাই
            </button>
            <button
              className={`eo-btn ${liveLockSim ? "danger active" : ""}`}
              onClick={() => void toggleLiveLock()}
            >
              {liveLockSim ? <Lock size={14} /> : <Unlock size={14} />}
              {liveLockSim ? "লক টেস্ট বন্ধ" : "লাইভ-লক টেস্ট"}
            </button>
          </div>

          {updateStatus.busyReason && (
            <div className="eo-code" style={{ color: "#fca5a5" }}>
              ⚠ {updateStatus.busyReason}
            </div>
          )}
          {updateMsg && <div className="eo-code">{updateMsg}</div>}
        </div>
      </div>

      <div className="eo-grid-2" style={{ alignItems: "start" }}>
        {/* 3. Watchdog Process Supervisor & Crash Recovery (F-PROD-04) */}
        <div className="eo-card">
          <h3>
            <HardDrive size={16} /> ওয়াচডগ প্রসেস ও ক্র্যাশ রিকভারি (Windows ও Linux)
          </h3>
          <div className="eo-row">
            <span className={`eo-pill ${system.watchdog.supervised ? "ok" : "warn"}`}>
              Watchdog: {system.watchdog.supervised ? "সক্রিয় (Supervised)" : "ডাইরেক্ট মোড"}
            </span>
            <span className="eo-pill">অটো-রিস্টার্ট: {system.watchdog.restartCount} বার</span>
          </div>
          <p style={{ fontSize: 12.5, color: "#94a3b8", margin: 0 }}>
            ওয়াচডগ মোডে (<code>npm run start:watchdog</code> বা ডেস্কটপ ট্রে অ্যাপ) সার্ভার কোনো
            কারণে বন্ধ হলে ১–৫ সেকেন্ডের মধ্যে অটো-রিস্টার্ট হয়ে SQLite (
            <code>kawsar_easyobs.db</code>) থেকে হুবহু অন-এয়ার অবস্থা ফিরিয়ে আনে।
          </p>
          {system.watchdog.recentEvents.length > 0 ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 160, overflowY: "auto" }}>
              {system.watchdog.recentEvents.map((ev, i) => (
                <div key={i} className="eo-list-item">
                  <span className="eo-pill ok">{ev.event}</span>
                  <span style={{ flex: 1, fontSize: 12 }}>{ev.detail}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="eo-code">কোনো ক্র্যাশ ইভেন্ট নেই — সার্ভার স্থিতিশীলভাবে চলছে।</div>
          )}
        </div>

        {/* 4. 1-Click Diagnostic Support Bundle ZIP (F-PROD-20) */}
        <div className="eo-card">
          <h3>
            <Download size={16} /> ১-ক্লিক ডায়াগনস্টিক সাপোর্ট বান্ডেল (ZIP)
          </h3>
          <p style={{ fontSize: 12.5, color: "#cbd5e1", margin: 0 }}>
            এক ক্লিকে সম্পূর্ণ সিস্টেম ইনফো, হার্ডওয়্যার এনকোডার, OBS লগ, অডিট লগ এবং সার্ভার
            টেলিমেট্রি <code>.zip</code> হিসেবে ডাউনলোড করুন। ডাউনলোডের আগে সব{" "}
            <strong>Stream Key</strong>, <strong>OBS Password</strong> এবং{" "}
            <code>kawsar_tok_*</code> টোকেন স্বয়ংক্রিয়ভাবে গোপন (Redacted) করা হয়।
          </p>
          <div className="eo-row">
            <a
              href={diagZipUrl}
              download
              className="eo-btn primary"
              style={{ textDecoration: "none" }}
              onClick={() => notify("ডায়াগনস্টিক সাপোর্ট ZIP ডাউনলোড শুরু হয়েছে")}
            >
              <Download size={15} /> ডায়াগনস্টিক ZIP ডাউনলোড করুন
            </a>
          </div>
          <div className="eo-code">
            ভেতরের ফাইলসমূহ: README.txt · system_info.json · health_snapshot.json ·
            config_summary.json · audit_logs.json · obs_logs_tail.txt
          </div>
        </div>
      </div>
    </div>
  );
}
