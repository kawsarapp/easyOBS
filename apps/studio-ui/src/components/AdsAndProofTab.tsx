import React, { useEffect, useState } from "react";
import { Clock, Download, FileText, Plus, RefreshCw, Trash2, Upload } from "lucide-react";
import { EASYOBS_META, NewsroomPayload } from "@kawsar/shared";
import { apiFetch } from "../api.js";

interface ProofSummary {
  totalImpressions: number;
  totalOnAirSeconds: number;
  bySlot: Array<{
    slotKey: string;
    adLabel: string;
    playCount: number;
    totalSeconds: number;
  }>;
}

interface Props {
  draft: NewsroomPayload;
  updateDraft: (updater: (prev: NewsroomPayload) => NewsroomPayload) => void;
  uploadAsset: (
    kind: "logos" | "ads" | "fonts" | "audio",
    file: File
  ) => Promise<{ url: string; filename: string; mimeType: string } | null>;
}

export function AdsAndProofTab({ draft, updateDraft, uploadAsset }: Props) {
  const [proof, setProof] = useState<ProofSummary | null>(null);
  const [ruleSlot, setRuleSlot] = useState<"corner" | "side" | "bottom" | "fullscreen" | "lband">("lband");
  const [ruleInterval, setRuleInterval] = useState(5);
  const [ruleDuration, setRuleDuration] = useState(15);

  const loadProof = async () => {
    const res = await apiFetch("/api/v1/ads/proof-of-play");
    if (res.ok) {
      setProof((await res.json()) as ProofSummary);
    }
  };

  useEffect(() => {
    void loadProof();
  }, []);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {/* TV-Style L-Band Ad Mode (F-AD-02) */}
      <div className="eo-card" style={{ borderLeft: "4px solid #f59e0b" }}>
        <h3>টিভি-স্টাইল L-Band (L-Shape) স্পন্সর বিজ্ঞাপন মোড</h3>
        <div className="eo-row">
          <label className="eo-switch">
            <input
              type="checkbox"
              checked={draft.ads.lband.enabled}
              onChange={(e) =>
                updateDraft((p) => ({
                  ...p,
                  ads: {
                    ...p.ads,
                    lband: { ...p.ads.lband, enabled: e.target.checked }
                  }
                }))
              }
            />
            L-Band মোড চালু করুন
          </label>
          <input
            type="color"
            className="eo-input"
            style={{ width: 54, height: 34, padding: 2 }}
            value={draft.ads.lband.backgroundColor}
            onChange={(e) =>
              updateDraft((p) => ({
                ...p,
                ads: {
                  ...p.ads,
                  lband: { ...p.ads.lband, backgroundColor: e.target.value }
                }
              }))
            }
          />
          <label className="eo-btn">
            <Upload size={14} /> ডান প্যানেল ব্যানার
            <input
              type="file"
              accept=".png,.jpg,.jpeg,.webp,.gif"
              hidden
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const up = await uploadAsset("ads", f);
                if (up) {
                  updateDraft((p) => ({
                    ...p,
                    ads: { ...p.ads, lband: { ...p.ads.lband, rightAssetUrl: up.url } }
                  }));
                }
              }}
            />
          </label>
          <label className="eo-btn">
            <Upload size={14} /> নিচের স্ট্রিপ ব্যানার
            <input
              type="file"
              accept=".png,.jpg,.jpeg,.webp,.gif"
              hidden
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const up = await uploadAsset("ads", f);
                if (up) {
                  updateDraft((p) => ({
                    ...p,
                    ads: { ...p.ads, lband: { ...p.ads.lband, bottomAssetUrl: up.url } }
                  }));
                }
              }}
            />
          </label>
        </div>

        <div className="eo-row">
          <div className="eo-field" style={{ flex: 1 }}>
            <label>ডান প্যানেল টেক্সট (ছবি না থাকলে দেখাবে)</label>
            <input
              className="eo-input"
              value={draft.ads.lband.rightText}
              onChange={(e) =>
                updateDraft((p) => ({
                  ...p,
                  ads: { ...p.ads, lband: { ...p.ads.lband, rightText: e.target.value } }
                }))
              }
            />
          </div>
          <div className="eo-field" style={{ flex: 2 }}>
            <label>নিচের স্ট্রিপ টেক্সট</label>
            <input
              className="eo-input"
              value={draft.ads.lband.bottomText}
              onChange={(e) =>
                updateDraft((p) => ({
                  ...p,
                  ads: { ...p.ads, lband: { ...p.ads.lband, bottomText: e.target.value } }
                }))
              }
            />
          </div>
        </div>
      </div>

      {/* 4 Dedicated Ad Slots */}
      <div className="eo-grid-2">
        {(
          [
            ["corner", "১. কর্নার অ্যাড (Logo Bug)"],
            ["side", "২. সাইড ব্যানার অ্যাড"],
            ["bottom", "৩. বটম ব্যানার অ্যাড"],
            ["fullscreen", "৪. ফুল-স্ক্রিন কমার্শিয়াল"]
          ] as const
        ).map(([slotKey, slotTitle]) => {
          const slot = draft.ads[slotKey];
          return (
            <div key={slotKey} className="eo-card">
              <h3>{slotTitle}</h3>
              <div className="eo-row">
                <label className="eo-switch">
                  <input
                    type="checkbox"
                    checked={slot.enabled}
                    onChange={(e) =>
                      updateDraft((p) => ({
                        ...p,
                        ads: {
                          ...p.ads,
                          [slotKey]: { ...p.ads[slotKey], enabled: e.target.checked }
                        }
                      }))
                    }
                  />
                  চালু করুন
                </label>
                <label className="eo-btn">
                  <Upload size={14} /> ছবি/ভিডিও আপলোড
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp,.gif,.mp4,.webm"
                    hidden
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const uploaded = await uploadAsset("ads", file);
                      if (uploaded) {
                        const isVideo =
                          file.name.endsWith(".mp4") || file.name.endsWith(".webm");
                        updateDraft((p) => ({
                          ...p,
                          ads: {
                            ...p.ads,
                            [slotKey]: {
                              ...p.ads[slotKey],
                              assetUrl: uploaded.url,
                              mediaType: isVideo ? "video" : "image",
                              enabled: true
                            }
                          }
                        }));
                      }
                    }}
                  />
                </label>
              </div>
              <div className="eo-field">
                <label>স্কেল: {slot.scalePercent}%</label>
                <input
                  type="range"
                  min={50}
                  max={140}
                  value={slot.scalePercent}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      ads: {
                        ...p.ads,
                        [slotKey]: { ...p.ads[slotKey], scalePercent: Number(e.target.value) }
                      }
                    }))
                  }
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Auto Ad Scheduler & Proof-of-Play Report */}
      <div className="eo-grid-2">
        <div className="eo-card">
          <h3>
            <Clock size={16} /> অটো অ্যাড শিডিউলার (F-AD-03)
          </h3>
          <div className="eo-row">
            <select
              className="eo-select"
              style={{ flex: 1 }}
              value={ruleSlot}
              onChange={(e) =>
                setRuleSlot(
                  e.target.value as "corner" | "side" | "bottom" | "fullscreen" | "lband"
                )
              }
            >
              <option value="lband">L-Band</option>
              <option value="corner">Corner</option>
              <option value="side">Side</option>
              <option value="bottom">Bottom</option>
              <option value="fullscreen">Fullscreen</option>
            </select>
            <input
              type="number"
              className="eo-input"
              style={{ width: 95 }}
              min={1}
              max={120}
              value={ruleInterval}
              onChange={(e) => setRuleInterval(Number(e.target.value) || 5)}
              title="প্রতি কত মিনিট পরপর"
            />
            <span style={{ fontSize: 12, color: "#94a3b8" }}>মিনিট পর</span>
            <input
              type="number"
              className="eo-input"
              style={{ width: 85 }}
              min={5}
              max={300}
              value={ruleDuration}
              onChange={(e) => setRuleDuration(Number(e.target.value) || 15)}
              title="কত সেকেন্ড দেখাবে"
            />
            <span style={{ fontSize: 12, color: "#94a3b8" }}>সেকেন্ড</span>
            <button
              className="eo-btn primary"
              onClick={() =>
                updateDraft((p) => ({
                  ...p,
                  ads: {
                    ...p.ads,
                    schedules: [
                      ...p.ads.schedules,
                      {
                        id: `${EASYOBS_META.obsIdPrefix}sched_${Date.now()}`,
                        slotKey: ruleSlot,
                        label: `${ruleSlot} প্রতি ${ruleInterval} মি.`,
                        enabled: true,
                        intervalMinutes: ruleInterval,
                        durationSeconds: ruleDuration
                      }
                    ]
                  }
                }))
              }
            >
              <Plus size={14} /> যোগ
            </button>
          </div>
          {draft.ads.schedules.map((r) => (
            <div key={r.id} className="eo-list-item">
              <input
                type="checkbox"
                checked={r.enabled}
                onChange={(e) =>
                  updateDraft((p) => ({
                    ...p,
                    ads: {
                      ...p.ads,
                      schedules: p.ads.schedules.map((x) =>
                        x.id === r.id ? { ...x, enabled: e.target.checked } : x
                      )
                    }
                  }))
                }
              />
              <span style={{ flex: 1 }}>
                <strong>{r.slotKey.toUpperCase()}</strong> — প্রতি {r.intervalMinutes} মিনিট পর{" "}
                {r.durationSeconds} সেকেন্ড
              </span>
              <button
                className="eo-btn danger"
                style={{ padding: "4px 8px" }}
                onClick={() =>
                  updateDraft((p) => ({
                    ...p,
                    ads: {
                      ...p.ads,
                      schedules: p.ads.schedules.filter((x) => x.id !== r.id)
                    }
                  }))
                }
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>

        <div className="eo-card">
          <div className="eo-row" style={{ justifyContent: "space-between" }}>
            <h3>স্পন্সর Proof-of-Play রিপোর্ট (F-AD-04)</h3>
            <div className="eo-row">
              <button
                className="eo-btn"
                aria-label="Proof-of-Play রিপোর্ট রিফ্রেশ করুন"
                title="Proof-of-Play রিপোর্ট রিফ্রেশ করুন"
                onClick={() => void loadProof()}
              >
                <RefreshCw size={14} />
              </button>
              <a
                className="eo-btn"
                href="/api/v1/ads/proof-of-play.csv"
                style={{ textDecoration: "none" }}
              >
                <Download size={14} /> CSV
              </a>
              <a
                className="eo-btn primary"
                href="/api/v1/ads/proof-of-play.html"
                target="_blank"
                rel="noreferrer"
                style={{ textDecoration: "none" }}
              >
                <FileText size={14} /> PDF / প্রিন্ট
              </a>
            </div>
          </div>

          {proof ? (
            <>
              <div className="eo-row">
                <span className="eo-pill ok">মোট প্লে: {proof.totalImpressions}</span>
                <span className="eo-pill">মোট অন-এয়ার সময়: {proof.totalOnAirSeconds}s</span>
              </div>
              {proof.bySlot.length === 0 ? (
                <p style={{ color: "#94a3b8", fontSize: 12 }}>
                  কোনো বিজ্ঞাপন অন-এয়ারে চালালে এখানে অটোমেটিক টাইম ও কাউন্ট রেকর্ড হবে।
                </p>
              ) : (
                proof.bySlot.map((s) => (
                  <div key={`${s.slotKey}_${s.adLabel}`} className="eo-list-item">
                    <span className="eo-pill">{s.slotKey}</span>
                    <span style={{ flex: 1 }}>{s.adLabel}</span>
                    <span>
                      {s.playCount}x · <strong>{s.totalSeconds}s</strong>
                    </span>
                  </div>
                ))
              )}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
