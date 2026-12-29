import React, { useEffect, useState } from "react";
import {
  Archive,
  BarChart3,
  CloudSun,
  Download,
  FileSpreadsheet,
  Film,
  Gamepad2,
  Play,
  Plus,
  RefreshCw,
  SkipForward,
  Square,
  Trash2,
  Tv
} from "lucide-react";
import {
  BANGLADESH_64_DISTRICTS,
  BroadcastState,
  HardwareActionId,
  TvDataOpsState
} from "@kawsar/shared";
import { apiFetch, getActiveUrlToken } from "../api.js";

interface Props {
  tvdata: TvDataOpsState;
  channelName: string;
  primaryColor: string;
  accentColor: string;
  onTvDataChanged: (next: TvDataOpsState) => void;
  onStateChanged: (next: BroadcastState) => void;
  notify: (msg: string) => void;
}

export function TvDataAndOpsTab({
  tvdata,
  channelName,
  primaryColor,
  accentColor,
  onTvDataChanged,
  onStateChanged,
  notify
}: Props) {
  const [districtId, setDistrictId] = useState(tvdata.weatherPrayer.districtId || "dhaka");
  const [weatherBusy, setWeatherBusy] = useState(false);

  const [csvUrl, setCsvUrl] = useState(tvdata.sheetSync.csvUrl || "");
  const [csvTarget, setCsvTarget] = useState<"election" | "market" | "ticker">("election");
  const [csvText, setCsvText] = useState(
    "name,seats,leading,voteShare,color\nসবুজ জোট,155,12,48.2,#16a34a\nনীল দল,102,10,33.5,#2563eb\nসোনালী ফ্রন্ট,30,5,12.1,#d97706\nস্বতন্ত্র,13,2,6.2,#7c3aed"
  );

  const [stingerBusy, setStingerBusy] = useState(false);

  const [plTitle, setPlTitle] = useState("");
  const [plPath, setPlPath] = useState("");
  const [plDuration, setPlDuration] = useState(300);
  const [plKind, setPlKind] = useState<"bulletin" | "program" | "ad" | "bumper">("bulletin");

  const [midiStatus, setMidiStatus] = useState("সংযুক্ত নয় (ক্লিক করে MIDI/ফুট-পেডাল চালু করুন)");
  const [cloudFolder, setCloudFolder] = useState(tvdata.backup.cloudSyncFolderPath || "");

  useEffect(() => {
    setDistrictId(tvdata.weatherPrayer.districtId || "dhaka");
  }, [tvdata.weatherPrayer.districtId]);

  const updateDataOverlay = async (patch: Record<string, unknown>) => {
    const res = await apiFetch("/api/v1/tvdata/overlay", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch)
    });
    if (res.ok) {
      onTvDataChanged(((await res.json()) as { tvdata: TvDataOpsState }).tvdata);
    }
  };

  const triggerHardwareAction = async (action: HardwareActionId) => {
    const res = await apiFetch(`/api/v1/hardware/trigger/${action}`, { method: "POST" });
    if (res.ok) {
      const d = (await res.json()) as { state: BroadcastState };
      onStateChanged(d.state);
      notify(`হার্ডওয়্যার/MIDI অ্যাকশন সম্পন্ন: ${action}`);
    }
  };

  const connectWebMidi = async () => {
    const nav = navigator as unknown as {
      requestMIDIAccess?: () => Promise<{
        inputs: Map<string, { name?: string; onmidimessage: ((ev: { data: Uint8Array }) => void) | null }>;
      }>;
    };
    if (!nav.requestMIDIAccess) {
      setMidiStatus("এই ব্রাউজারে WebMIDI নেই — নিচের HTTP Stream Deck বাটন ব্যবহার করুন");
      return;
    }
    try {
      const access = await nav.requestMIDIAccess();
      const names: string[] = [];
      access.inputs.forEach((input) => {
        names.push(input.name || "MIDI Device");
        input.onmidimessage = (ev) => {
          const [status, note, velocity] = Array.from(ev.data);
          // Note On with velocity > 0
          if ((status ?? 0) >= 144 && (status ?? 0) <= 159 && (velocity ?? 0) > 0) {
            const match = tvdata.midiMappings.find((m) => m.note === note);
            if (match) {
              void triggerHardwareAction(match.action);
            }
          }
        };
      });
      setMidiStatus(
        names.length > 0
          ? `কানেক্টেড: ${names.join(", ")}`
          : "WebMIDI চালু (কোনো USB MIDI/ফুট-পেডাল লাগানো নেই)"
      );
      notify("WebMIDI লিসেনার চালু হয়েছে");
    } catch {
      setMidiStatus("MIDI পারমিশন প্রত্যাখ্যাত হয়েছে");
    }
  };

  const token = getActiveUrlToken();
  const fullBackupUrl = `/api/v1/backup/full.zip${token ? `?token=${encodeURIComponent(token)}` : ""}`;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {/* Row 1: Election/Market Data Overlay & 64-District Auto Weather + Prayer/Iftar */}
      <div className="eo-grid-2" style={{ alignItems: "start" }}>
        {/* 1. Live Election / Budget / Market Data Chart Overlay (F-DATA-01) */}
        <div className="eo-card">
          <div className="eo-row" style={{ justifyContent: "space-between" }}>
            <h3>
              <BarChart3 size={16} /> লাইভ ইলেকশন, বাজেট ও মার্কেট ডেটা ওভারলে
            </h3>
            <span className={`eo-pill ${tvdata.dataOverlay.enabled ? "live" : ""}`}>
              {tvdata.dataOverlay.enabled ? "ON-AIR" : "OFF"}
            </span>
          </div>

          <div className="eo-row">
            <label className="eo-switch">
              <input
                type="checkbox"
                checked={tvdata.dataOverlay.enabled}
                onChange={(e) => void updateDataOverlay({ enabled: e.target.checked })}
              />
              পর্দায় ডেটা বোর্ড দেখান
            </label>
            <select
              className="eo-select"
              style={{ width: "auto", minWidth: 165 }}
              value={tvdata.dataOverlay.mode}
              onChange={(e) => void updateDataOverlay({ mode: e.target.value })}
            >
              <option value="election_tally">ইলেকশন আসন ট্যালি</option>
              <option value="bar_chart">বার-চার্ট ভিউ</option>
              <option value="market_board">মার্কেট / মুদ্রা বোর্ড</option>
            </select>
          </div>

          <div className="eo-field">
            <label>ডেটা বোর্ড শিরোনাম</label>
            <input
              className="eo-input"
              value={tvdata.dataOverlay.title}
              onChange={(e) => void updateDataOverlay({ title: e.target.value })}
            />
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {tvdata.dataOverlay.parties.map((party) => (
              <div key={party.id} className="eo-list-item">
                <span
                  style={{
                    width: 12,
                    height: 12,
                    borderRadius: 99,
                    background: party.color,
                    flexShrink: 0
                  }}
                />
                <span style={{ flex: 1, fontWeight: 700, fontSize: 13 }}>{party.name}</span>
                <strong style={{ fontSize: 14, color: "#fef08a" }}>{party.seats} আসন</strong>
                <button
                  className="eo-btn primary"
                  style={{ padding: "4px 9px", fontSize: 12 }}
                  onClick={async () => {
                    const res = await apiFetch("/api/v1/tvdata/election/seat", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ partyId: party.id, deltaSeats: 1 })
                    });
                    if (res.ok) {
                      onTvDataChanged(((await res.json()) as { tvdata: TvDataOpsState }).tvdata);
                    }
                  }}
                >
                  +১
                </button>
                <button
                  className="eo-btn"
                  style={{ padding: "4px 9px", fontSize: 12 }}
                  onClick={async () => {
                    const res = await apiFetch("/api/v1/tvdata/election/seat", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ partyId: party.id, deltaSeats: -1 })
                    });
                    if (res.ok) {
                      onTvDataChanged(((await res.json()) as { tvdata: TvDataOpsState }).tvdata);
                    }
                  }}
                >
                  -১
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* 2. 64-District Bangladesh Auto Weather & Prayer/Sahri/Iftar Countdown (F-DATA-02) */}
        <div className="eo-card">
          <h3>
            <CloudSun size={16} /> ৬৪ জেলা অটো আবহাওয়া ও আজান / সেহরি / ইফতার কাউন্টডাউন
          </h3>

          <div className="eo-row">
            <select
              className="eo-select"
              style={{ width: "auto", minWidth: 185 }}
              value={districtId}
              onChange={(e) => setDistrictId(e.target.value)}
            >
              {BANGLADESH_64_DISTRICTS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.nameBn} ({d.nameEn})
                </option>
              ))}
            </select>
            <button
              className="eo-btn primary"
              disabled={weatherBusy}
              onClick={async () => {
                setWeatherBusy(true);
                try {
                  const res = await apiFetch("/api/v1/tvdata/weather-prayer/sync", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      districtId,
                      fetchLiveWeather: true,
                      applyToTopBar: true
                    })
                  });
                  if (res.ok) {
                    const d = (await res.json()) as {
                      weatherFetched: boolean;
                      tvdata: TvDataOpsState;
                      state: BroadcastState;
                    };
                    onTvDataChanged(d.tvdata);
                    onStateChanged(d.state);
                    notify(
                      `${d.tvdata.weatherPrayer.districtNameBn} জেলার নামাজের সময় ও আবহাওয়া আপডেট হয়েছে!`
                    );
                  }
                } finally {
                  setWeatherBusy(false);
                }
              }}
            >
              <RefreshCw size={14} /> {weatherBusy ? "সিঙ্ক হচ্ছে..." : "আবহাওয়া ও নামাজ সিঙ্ক"}
            </button>
          </div>

          <div className="eo-row">
            <label className="eo-switch">
              <input
                type="checkbox"
                checked={tvdata.weatherPrayer.showPrayerBadgeOnAir}
                onChange={async (e) => {
                  const res = await apiFetch("/api/v1/tvdata/weather-prayer/sync", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      districtId,
                      showPrayerBadgeOnAir: e.target.checked,
                      fetchLiveWeather: false
                    })
                  });
                  if (res.ok) {
                    onTvDataChanged(((await res.json()) as { tvdata: TvDataOpsState }).tvdata);
                  }
                }}
              />
              অন-এয়ারে নামাজ/ইফতার ব্যাজ দেখান
            </label>
            <label className="eo-switch">
              <input
                type="checkbox"
                checked={tvdata.weatherPrayer.showMarketStripOnAir}
                onChange={async (e) => {
                  const res = await apiFetch("/api/v1/tvdata/weather-prayer/sync", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      districtId,
                      showMarketStripOnAir: e.target.checked,
                      fetchLiveWeather: false
                    })
                  });
                  if (res.ok) {
                    onTvDataChanged(((await res.json()) as { tvdata: TvDataOpsState }).tvdata);
                  }
                }}
              />
              অন-এয়ারে বাজার/ডলার/স্বর্ণ স্ট্রিপ
            </label>
          </div>

          <div className="eo-code">
            <div>
              <strong>{tvdata.weatherPrayer.districtNameBn}:</strong>{" "}
              {tvdata.weatherPrayer.temperatureC ?? "—"}°সে ({tvdata.weatherPrayer.weatherConditionBn})
            </div>
            <div>
              ফজর {tvdata.weatherPrayer.prayer.fajr} · যোহর {tvdata.weatherPrayer.prayer.dhuhr} ·
              আসর {tvdata.weatherPrayer.prayer.asr} · মাগরিব {tvdata.weatherPrayer.prayer.maghrib} ·
              এশা {tvdata.weatherPrayer.prayer.isha}
            </div>
            <div>
              সেহরি শেষ: <strong>{tvdata.weatherPrayer.prayer.sahriEnd}</strong> · ইফতার:{" "}
              <strong>{tvdata.weatherPrayer.prayer.iftarTime}</strong> (পরবর্তী:{" "}
              {tvdata.weatherPrayer.prayer.nextPrayerNameBn})
            </div>
          </div>
        </div>
      </div>

      {/* Row 2: Google Sheets / CSV Sync & Branded Logo Stinger Transition Generator */}
      <div className="eo-grid-2" style={{ alignItems: "start" }}>
        {/* 3. Google Sheets & CSV Live Data Sync (F-DATA-03) */}
        <div className="eo-card">
          <h3>
            <FileSpreadsheet size={16} /> Google Sheets ও CSV লাইভ ডেটা সিঙ্ক
          </h3>
          <div className="eo-row">
            <select
              className="eo-select"
              style={{ width: "auto", minWidth: 165 }}
              value={csvTarget}
              onChange={(e) => setCsvTarget(e.target.value as "election" | "market" | "ticker")}
            >
              <option value="election">ইলেকশন আসন টেবিল</option>
              <option value="market">বাজার ও মুদ্রা রেট</option>
              <option value="ticker">নিউজ টিকার শিরোনাম</option>
            </select>
            <input
              className="eo-input"
              style={{ flex: 1 }}
              placeholder="Google Sheet Published CSV URL (ঐচ্ছিক)"
              value={csvUrl}
              onChange={(e) => setCsvUrl(e.target.value)}
            />
          </div>
          <textarea
            rows={4}
            className="eo-textarea"
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder="সরাসরি CSV ডেটা পেস্ট করুন..."
          />
          <div className="eo-row">
            <button
              className="eo-btn primary"
              onClick={async () => {
                const res = await apiFetch("/api/v1/tvdata/sheets/sync", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    csvUrl: csvUrl.trim() || undefined,
                    csvText: csvUrl.trim() ? undefined : csvText,
                    target: csvTarget
                  })
                });
                if (res.ok) {
                  const d = (await res.json()) as {
                    rowsSynced: number;
                    tvdata: TvDataOpsState;
                    state: BroadcastState;
                  };
                  onTvDataChanged(d.tvdata);
                  onStateChanged(d.state);
                  notify(`CSV থেকে ${d.rowsSynced}টি সারি সফলভাবে সিঙ্ক হয়েছে!`);
                } else {
                  const err = (await res.json()) as { error?: string };
                  notify(`CSV সিঙ্ক ব্যর্থ: ${err.error ?? res.status}`);
                }
              }}
            >
              <RefreshCw size={14} /> CSV / Sheet সিঙ্ক করুন
            </button>
            {tvdata.sheetSync.lastRowCount > 0 && (
              <span className="eo-pill ok">সর্বশেষ সিঙ্ক: {tvdata.sheetSync.lastRowCount} সারি</span>
            )}
          </div>
        </div>

        {/* 4. Custom Branded Logo Stinger Transition Generator (F-TV-01) */}
        <div className="eo-card">
          <h3>
            <Film size={16} /> কাস্টম ব্র্যান্ডেড লোগো Stinger ট্রানজিশন জেনারেটর (WebM Alpha)
          </h3>
          <p style={{ fontSize: 12.5, color: "#cbd5e1", margin: 0 }}>
            আপনার চ্যানেলের নাম (<strong>{channelName}</strong>) ও ব্র্যান্ড রঙ দিয়ে স্বচ্ছ ব্যাকগ্রাউন্ডযুক্ত{" "}
            <code>.webm</code> টিভি ওয়াইপ স্ট্রিঙ্গার তৈরি করুন — সরাসরি OBS{" "}
            <code>Scene Transitions → Stinger</code>-এ ইমপোর্ট করা যাবে।
          </p>
          <div className="eo-row">
            <button
              className="eo-btn primary"
              disabled={stingerBusy}
              onClick={async () => {
                setStingerBusy(true);
                try {
                  const res = await apiFetch("/api/v1/tvdata/stingers/generate", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ channelName, primaryColor, accentColor })
                  });
                  if (res.ok) {
                    onTvDataChanged(((await res.json()) as { tvdata: TvDataOpsState }).tvdata);
                    notify("ট্রান্সপারেন্ট WebM ব্র্যান্ডেড Stinger ট্রানজিশন তৈরি হয়েছে!");
                  }
                } finally {
                  setStingerBusy(false);
                }
              }}
            >
              <Film size={14} /> {stingerBusy ? "VP9 Alpha রেন্ডার হচ্ছে..." : "Stinger (.webm) বানান"}
            </button>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 150, overflowY: "auto" }}>
            {tvdata.stingers.map((st) => (
              <div key={st.id} className="eo-list-item">
                <span className="eo-pill ok">WebM Alpha</span>
                <span style={{ flex: 1, fontSize: 12.5, fontWeight: 600 }}>{st.label}</span>
                <a
                  href={st.url}
                  download={st.filename}
                  className="eo-btn primary"
                  style={{ textDecoration: "none", padding: "4px 9px", fontSize: 12 }}
                >
                  <Download size={13} /> ডাউনলোড
                </a>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Row 3: 24/7 Virtual TV Playout & WebMIDI / Foot-Pedal + Full Studio Backup */}
      <div className="eo-grid-2" style={{ alignItems: "start" }}>
        {/* 5. 24/7 Virtual TV Channel Playout Scheduler (F-TV-02) */}
        <div className="eo-card">
          <div className="eo-row" style={{ justifyContent: "space-between" }}>
            <h3>
              <Tv size={16} /> ২৪/৭ ভার্চুয়াল টিভি চ্যানেল প্লেআউট শিডিউলার
            </h3>
            <span className={`eo-pill ${tvdata.playout.running ? "live" : ""}`}>
              {tvdata.playout.running ? "24/7 ON-AIR" : "STOPPED"}
            </span>
          </div>

          <div className="eo-row">
            <button
              className={`eo-btn ${tvdata.playout.running ? "danger active" : "primary"}`}
              onClick={async () => {
                const res = await apiFetch("/api/v1/tvdata/playout/control", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ action: tvdata.playout.running ? "stop" : "start" })
                });
                if (res.ok) {
                  onTvDataChanged(((await res.json()) as { tvdata: TvDataOpsState }).tvdata);
                  notify(tvdata.playout.running ? "২৪/৭ প্লেআউট বন্ধ হয়েছে" : "২৪/৭ প্লেআউট চালু হয়েছে!");
                }
              }}
            >
              {tvdata.playout.running ? <Square size={14} /> : <Play size={14} />}
              {tvdata.playout.running ? "প্লেআউট থামান" : "২৪/৭ প্লেআউট চালু"}
            </button>
            <button
              className="eo-btn"
              onClick={async () => {
                const res = await apiFetch("/api/v1/tvdata/playout/control", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ action: "next" })
                });
                if (res.ok) {
                  onTvDataChanged(((await res.json()) as { tvdata: TvDataOpsState }).tvdata);
                }
              }}
            >
              <SkipForward size={14} /> পরবর্তী প্রোগ্রাম
            </button>
          </div>

          <div className="eo-row">
            <input
              className="eo-input"
              style={{ flex: 1 }}
              placeholder="প্রোগ্রাম/বুলেটিনের নাম"
              value={plTitle}
              onChange={(e) => setPlTitle(e.target.value)}
            />
            <input
              className="eo-input"
              style={{ flex: 1 }}
              placeholder="ভিডিও ফাইল পাথ (.mp4)"
              value={plPath}
              onChange={(e) => setPlPath(e.target.value)}
            />
            <select
              className="eo-select"
              style={{ width: "auto", minWidth: 95 }}
              value={plKind}
              onChange={(e) =>
                setPlKind(e.target.value as "bulletin" | "program" | "ad" | "bumper")
              }
            >
              <option value="bulletin">বুলেটিন</option>
              <option value="program">প্রোগ্রাম</option>
              <option value="ad">বিজ্ঞাপন</option>
              <option value="bumper">বাম্পার</option>
            </select>
            <button
              className="eo-btn primary"
              onClick={async () => {
                if (!plTitle.trim() || !plPath.trim()) return;
                const res = await apiFetch("/api/v1/tvdata/playout/items", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    title: plTitle.trim(),
                    mediaPath: plPath.trim(),
                    durationSec: plDuration,
                    kind: plKind
                  })
                });
                if (res.ok) {
                  onTvDataChanged(((await res.json()) as { tvdata: TvDataOpsState }).tvdata);
                  setPlTitle("");
                  setPlPath("");
                  setPlDuration(300);
                }
              }}
            >
              <Plus size={14} /> যোগ
            </button>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 160, overflowY: "auto" }}>
            {tvdata.playout.items.map((item, idx) => (
              <div key={item.id} className="eo-list-item">
                <span
                  className={`eo-pill ${
                    tvdata.playout.running && idx === tvdata.playout.currentIndex ? "live" : ""
                  }`}
                >
                  {tvdata.playout.running && idx === tvdata.playout.currentIndex
                    ? "PLAYING"
                    : `#${idx + 1}`}
                </span>
                <div style={{ flex: 1 }}>
                  <strong style={{ fontSize: 12.5 }}>{item.title}</strong>
                  <div style={{ fontSize: 11, color: "#94a3b8" }}>
                    {item.kind} · {item.durationSec}s · {item.mediaPath}
                  </div>
                </div>
                <button
                  className="eo-btn danger"
                  style={{ padding: "4px 7px" }}
                  aria-label="প্লেআউট আইটেম মুছুন"
                  onClick={async () => {
                    const res = await apiFetch(`/api/v1/tvdata/playout/items/${item.id}`, {
                      method: "DELETE"
                    });
                    if (res.ok) {
                      onTvDataChanged(((await res.json()) as { tvdata: TvDataOpsState }).tvdata);
                    }
                  }}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* 6. WebMIDI / Foot-Pedal, Stream Deck & Full Studio Backup ZIP (F-HW-01, F-OPS-01) */}
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="eo-card">
            <h3>
              <Gamepad2 size={16} /> WebMIDI / USB ফুট-পেডাল ও Stream Deck কন্ট্রোলার
            </h3>
            <div className="eo-row">
              <button className="eo-btn primary" onClick={() => void connectWebMidi()}>
                <Gamepad2 size={14} /> MIDI / ফুট-পেডাল কানেক্ট
              </button>
              <button
                className="eo-btn"
                onClick={() => void triggerHardwareAction("toggle_breaking")}
              >
                টেস্ট: Breaking টগল
              </button>
              <button
                className="eo-btn"
                onClick={() => void triggerHardwareAction("cam_2")}
              >
                টেস্ট: Cam #2 কাট
              </button>
            </div>
            <div className="eo-code">
              <div>স্ট্যাটাস: {midiStatus}</div>
              <div>
                Stream Deck Webhook:{" "}
                <code style={{ whiteSpace: "nowrap" }}>POST /api/v1/hardware/trigger/push_live</code>
              </div>
            </div>
          </div>

          <div className="eo-card">
            <h3>
              <Archive size={16} /> ১-ক্লিক ফুল স্টুডিও স্ন্যাপশট ব্যাকআপ (ZIP ও ক্লাউড ফোল্ডার সিঙ্ক)
            </h3>
            <div className="eo-row">
              <input
                className="eo-input"
                style={{ flex: 1 }}
                placeholder="ঐচ্ছিক Google Drive / Dropbox / Syncthing সিঙ্ক ফোল্ডার পাথ"
                value={cloudFolder}
                onChange={(e) => setCloudFolder(e.target.value)}
              />
              <button
                className="eo-btn"
                onClick={async () => {
                  const res = await apiFetch("/api/v1/backup/cloud-folder", {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ folderPath: cloudFolder.trim() })
                  });
                  if (res.ok) {
                    onTvDataChanged(((await res.json()) as { tvdata: TvDataOpsState }).tvdata);
                    notify("ক্লাউড সিঙ্ক ব্যাকআপ ফোল্ডার সেভ হয়েছে");
                  }
                }}
              >
                ফোল্ডার সেভ
              </button>
            </div>
            <div className="eo-row">
              <a
                href={fullBackupUrl}
                download
                className="eo-btn primary"
                style={{ textDecoration: "none" }}
                onClick={() => notify("সম্পূর্ণ স্টুডিও স্ন্যাপশট ব্যাকআপ ZIP ডাউনলোড শুরু হয়েছে")}
              >
                <Download size={14} /> ফুল স্টুডিও ব্যাকআপ ZIP ডাউনলোড করুন
              </a>
            </div>
            {tvdata.backup.lastBackupFilename && (
              <div className="eo-code">
                সর্বশেষ ব্যাকআপ: {tvdata.backup.lastBackupFilename}{" "}
                <span style={{ whiteSpace: "nowrap" }}>
                  ({Math.round(tvdata.backup.lastBackupSizeBytes / 1024)} KB)
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
