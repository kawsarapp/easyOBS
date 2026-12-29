import React, { useState } from "react";
import { Download, Plus, Trash2, Upload } from "lucide-react";
import {
  BROADCAST_DESIGN_CATALOG,
  BUNDLED_FONT_FAMILIES,
  BrandSummary,
  BroadcastState,
  NewsroomPayload
} from "@kawsar/shared";
import { apiFetch } from "../api.js";

interface Props {
  draft: NewsroomPayload;
  brands: BrandSummary[];
  activeBrandId: string;
  updateDraft: (updater: (prev: NewsroomPayload) => NewsroomPayload) => void;
  uploadAsset: (
    kind: "logos" | "ads" | "fonts" | "audio",
    file: File
  ) => Promise<{ url: string; filename: string; mimeType: string } | null>;
  onBrandStateUpdated: (state: BroadcastState, brands: BrandSummary[]) => void;
  onBrandsListUpdated: (brands: BrandSummary[]) => void;
  notify: (msg: string) => void;
}

export function DesignBrandTab({
  draft,
  brands,
  activeBrandId,
  updateDraft,
  uploadAsset,
  onBrandStateUpdated,
  onBrandsListUpdated,
  notify
}: Props) {
  const [newBrandName, setNewBrandName] = useState("");

  const exportTheme = async () => {
    const res = await apiFetch("/api/v1/theme/export");
    if (!res.ok) return;
    const data = (await res.json()) as { theme: unknown };
    const blob = new Blob([JSON.stringify(data.theme, null, 2)], {
      type: "application/json"
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `kawsar_easyobs_theme_${draft.designId}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify("থিম JSON এক্সপোর্ট হয়েছে!");
  };

  const importThemeFile = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text());
      const res = await apiFetch("/api/v1/theme/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed)
      });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        notify(`থিম ইম্পোর্ট ব্যর্থ: ${err.error ?? res.status}`);
        return;
      }
      const data = (await res.json()) as { state: BroadcastState };
      onBrandStateUpdated(data.state, brands);
      notify("কাস্টম থিম JSON লোড হয়েছে (Preview-এ দেখুন)");
    } catch {
      notify("অবৈধ JSON ফাইল");
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {/* Multi-Channel Brand Profile Switcher (F-OBS-04) */}
      <div className="eo-card">
        <h3>মাল্টি-চ্যানেল ব্র্যান্ড প্রোফাইল সুইচার (১ ক্লিকে চ্যানেল বদলান)</h3>
        <div className="eo-row">
          {brands.map((b) => (
            <div key={b.id} className="eo-row" style={{ gap: 4 }}>
              <button
                className={`eo-btn ${b.id === activeBrandId ? "primary" : ""}`}
                onClick={async () => {
                  if (b.id === activeBrandId) return;
                  const res = await apiFetch(`/api/v1/brands/${b.id}/activate`, {
                    method: "POST"
                  });
                  if (res.ok) {
                    const data = (await res.json()) as {
                      state: BroadcastState;
                      brands: BrandSummary[];
                    };
                    onBrandStateUpdated(data.state, data.brands);
                    notify(`চ্যানেল সুইচ হয়েছে: ${b.name}`);
                  }
                }}
              >
                {b.name} {b.id === activeBrandId ? "✓" : ""}
              </button>
              {b.id !== activeBrandId && (
                <button
                  className="eo-btn danger"
                  style={{ padding: "6px 8px" }}
                  aria-label={`${b.name} মুছুন`}
                  onClick={async () => {
                    const res = await apiFetch(`/api/v1/brands/${b.id}`, {
                      method: "DELETE"
                    });
                    if (res.ok) {
                      const data = (await res.json()) as { brands: BrandSummary[] };
                      onBrandsListUpdated(data.brands);
                      notify("ব্র্যান্ড প্রোফাইল মুছে ফেলা হয়েছে");
                    }
                  }}
                >
                  <Trash2 size={13} />
                </button>
              )}
            </div>
          ))}
        </div>

        <div className="eo-row">
          <input
            className="eo-input"
            style={{ maxWidth: 280 }}
            placeholder="নতুন চ্যানেলের নাম (যেমন: স্পোর্টস বাংলা)"
            value={newBrandName}
            onChange={(e) => setNewBrandName(e.target.value)}
          />
          <button
            className="eo-btn"
            onClick={async () => {
              if (!newBrandName.trim()) return;
              const res = await apiFetch("/api/v1/brands", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: newBrandName.trim() })
              });
              if (res.ok) {
                const data = (await res.json()) as { brands: BrandSummary[] };
                onBrandsListUpdated(data.brands);
                setNewBrandName("");
                notify("নতুন চ্যানেল ব্র্যান্ড তৈরি হয়েছে");
              }
            }}
          >
            <Plus size={14} /> নতুন চ্যানেল যোগ
          </button>
        </div>
      </div>

      {/* 8 Broadcast Templates */}
      <div className="eo-card">
        <div className="eo-row" style={{ justifyContent: "space-between" }}>
          <h3>৮টি টিভি ব্রডকাস্ট ডিজাইন</h3>
          <div className="eo-row">
            <button className="eo-btn" onClick={() => void exportTheme()}>
              <Download size={14} /> থিম JSON এক্সপোর্ট
            </button>
            <label className="eo-btn">
              <Upload size={14} /> থিম JSON ইম্পোর্ট
              <input
                type="file"
                accept=".json"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void importThemeFile(f);
                }}
              />
            </label>
          </div>
        </div>

        <div className="eo-design-grid">
          {BROADCAST_DESIGN_CATALOG.map((d) => (
            <button
              key={d.id}
              className={`eo-design-card ${draft.designId === d.id ? "active" : ""}`}
              onClick={() =>
                updateDraft((p) => ({
                  ...p,
                  designId: d.id,
                  branding: {
                    ...p.branding,
                    primaryColor: d.primaryColor,
                    accentColor: d.accentColor
                  }
                }))
              }
            >
              <div className="eo-design-swatch">
                <span style={{ flex: 2, background: d.primaryColor }} />
                <span style={{ flex: 1, background: d.accentColor }} />
                <span style={{ flex: 2, background: d.surfaceColor }} />
              </div>
              <div className="eo-design-name">{d.nameBn}</div>
              <div className="eo-design-desc">{d.descriptionBn}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Visual Custom Theme Editor + Format & Fonts */}
      <div className="eo-grid-2">
        <div className="eo-card">
          <h3>ভিজ্যুয়াল কাস্টম থিম এডিটর (মাপ, মার্জিন ও পজিশন)</h3>
          <div className="eo-row">
            <div className="eo-field" style={{ flex: 1 }}>
              <label>ফন্ট স্কেল: {Math.round(draft.themeOverrides.fontScale * 100)}%</label>
              <input
                type="range"
                min={75}
                max={135}
                value={Math.round(draft.themeOverrides.fontScale * 100)}
                onChange={(e) =>
                  updateDraft((p) => ({
                    ...p,
                    themeOverrides: {
                      ...p.themeOverrides,
                      fontScale: Number(e.target.value) / 100
                    }
                  }))
                }
              />
            </div>
            <div className="eo-field" style={{ flex: 1 }}>
              <label>কর্নার রেডিয়াস: {draft.themeOverrides.borderRadiusPx}px</label>
              <input
                type="range"
                min={0}
                max={24}
                value={draft.themeOverrides.borderRadiusPx}
                onChange={(e) =>
                  updateDraft((p) => ({
                    ...p,
                    themeOverrides: {
                      ...p.themeOverrides,
                      borderRadiusPx: Number(e.target.value)
                    }
                  }))
                }
              />
            </div>
          </div>

          <div className="eo-row">
            <div className="eo-field" style={{ flex: 1 }}>
              <label>সেফ মার্জিন: {draft.themeOverrides.safeMarginPx}px</label>
              <input
                type="range"
                min={16}
                max={120}
                value={draft.themeOverrides.safeMarginPx}
                onChange={(e) =>
                  updateDraft((p) => ({
                    ...p,
                    themeOverrides: {
                      ...p.themeOverrides,
                      safeMarginPx: Number(e.target.value)
                    }
                  }))
                }
              />
            </div>
            <div className="eo-field" style={{ flex: 1 }}>
              <label>টিকার উচ্চতা: {draft.themeOverrides.tickerHeightPx}px</label>
              <input
                type="range"
                min={52}
                max={96}
                value={draft.themeOverrides.tickerHeightPx}
                onChange={(e) =>
                  updateDraft((p) => ({
                    ...p,
                    themeOverrides: {
                      ...p.themeOverrides,
                      tickerHeightPx: Number(e.target.value)
                    }
                  }))
                }
              />
            </div>
          </div>

          <div className="eo-row">
            <div className="eo-field" style={{ flex: 1 }}>
              <label>লোয়ার-থার্ড X অফসেট: {draft.themeOverrides.lowerThirdOffsetX}px</label>
              <input
                type="range"
                min={-200}
                max={200}
                value={draft.themeOverrides.lowerThirdOffsetX}
                onChange={(e) =>
                  updateDraft((p) => ({
                    ...p,
                    themeOverrides: {
                      ...p.themeOverrides,
                      lowerThirdOffsetX: Number(e.target.value)
                    }
                  }))
                }
              />
            </div>
            <div className="eo-field" style={{ flex: 1 }}>
              <label>লোয়ার-থার্ড Y অফসেট: {draft.themeOverrides.lowerThirdOffsetY}px</label>
              <input
                type="range"
                min={-160}
                max={80}
                value={draft.themeOverrides.lowerThirdOffsetY}
                onChange={(e) =>
                  updateDraft((p) => ({
                    ...p,
                    themeOverrides: {
                      ...p.themeOverrides,
                      lowerThirdOffsetY: Number(e.target.value)
                    }
                  }))
                }
              />
            </div>
          </div>

          <div className="eo-row">
            <div className="eo-field" style={{ flex: 1 }}>
              <label>কার্ড স্বচ্ছতা (Opacity): {Math.round(draft.themeOverrides.surfaceOpacity * 100)}%</label>
              <input
                type="range"
                min={55}
                max={100}
                value={Math.round(draft.themeOverrides.surfaceOpacity * 100)}
                onChange={(e) =>
                  updateDraft((p) => ({
                    ...p,
                    themeOverrides: {
                      ...p.themeOverrides,
                      surfaceOpacity: Number(e.target.value) / 100
                    }
                  }))
                }
              />
            </div>
            <button
              className="eo-btn"
              onClick={() =>
                updateDraft((p) => ({
                  ...p,
                  themeOverrides: {
                    fontScale: 1,
                    borderRadiusPx: 6,
                    safeMarginPx: 52,
                    lowerThirdOffsetX: 0,
                    lowerThirdOffsetY: 0,
                    tickerHeightPx: 68,
                    surfaceOpacity: 0.94
                  }
                }))
              }
            >
              রিসেট
            </button>
          </div>
        </div>

        <div className="eo-card">
          <h3>ফরম্যাট, রং, লোগো ও বাংলা ফন্ট</h3>
          <div className="eo-row">
            <div className="eo-field" style={{ flex: 1 }}>
              <label>স্ক্রিন অনুপাত</label>
              <select
                className="eo-select"
                value={draft.aspectRatio}
                onChange={(e) =>
                  updateDraft((p) => ({
                    ...p,
                    aspectRatio: e.target.value as "16x9" | "9x16"
                  }))
                }
              >
                <option value="16x9">১৬:৯ আড়াআড়ি (1920×1080)</option>
                <option value="9x16">৯:১৬ লম্বালম্বি (1080×1920 Reels)</option>
              </select>
            </div>
            <div className="eo-field" style={{ flex: 1 }}>
              <label>পারফরম্যান্স মোড</label>
              <select
                className="eo-select"
                value={draft.fpsMode}
                onChange={(e) =>
                  updateDraft((p) => ({
                    ...p,
                    fpsMode: Number(e.target.value) as 60 | 30
                  }))
                }
              >
                <option value={60}>60fps GPU Smooth Mode</option>
                <option value={30}>30fps Lite Mode (লো-স্পেক পিসি)</option>
              </select>
            </div>
          </div>

          <div className="eo-row">
            <div className="eo-field" style={{ flex: 2 }}>
              <label>চ্যানেলের নাম</label>
              <input
                className="eo-input"
                value={draft.branding.channelName}
                onChange={(e) =>
                  updateDraft((p) => ({
                    ...p,
                    branding: { ...p.branding, channelName: e.target.value }
                  }))
                }
              />
            </div>
            <div className="eo-field" style={{ flex: 1 }}>
              <label>প্রাইমারি</label>
              <input
                type="color"
                className="eo-input"
                style={{ height: 36, padding: 2 }}
                value={draft.branding.primaryColor}
                onChange={(e) =>
                  updateDraft((p) => ({
                    ...p,
                    branding: { ...p.branding, primaryColor: e.target.value }
                  }))
                }
              />
            </div>
            <div className="eo-field" style={{ flex: 1 }}>
              <label>অ্যাকসেন্ট</label>
              <input
                type="color"
                className="eo-input"
                style={{ height: 36, padding: 2 }}
                value={draft.branding.accentColor}
                onChange={(e) =>
                  updateDraft((p) => ({
                    ...p,
                    branding: { ...p.branding, accentColor: e.target.value }
                  }))
                }
              />
            </div>
          </div>

          <div className="eo-row">
            <label className="eo-btn">
              <Upload size={14} /> লোগো আপলোড
              <input
                type="file"
                accept=".png,.jpg,.jpeg,.webp,.svg,.gif,.webm"
                hidden
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const uploaded = await uploadAsset("logos", file);
                  if (uploaded) {
                    updateDraft((p) => ({
                      ...p,
                      branding: { ...p.branding, logoUrl: uploaded.url }
                    }));
                  }
                }}
              />
            </label>
            <select
              className="eo-select"
              style={{ width: "auto" }}
              value={draft.branding.fontFamily}
              onChange={(e) =>
                updateDraft((p) => ({
                  ...p,
                  branding: {
                    ...p.branding,
                    fontFamily: e.target.value,
                    customFontUrl: "",
                    customFontName: ""
                  }
                }))
              }
            >
              {BUNDLED_FONT_FAMILIES.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
            <label className="eo-btn">
              <Upload size={14} /> কাস্টম ফন্ট (.ttf/.woff2)
              <input
                type="file"
                accept=".ttf,.otf,.woff,.woff2"
                hidden
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const uploaded = await uploadAsset("fonts", file);
                  if (uploaded) {
                    updateDraft((p) => ({
                      ...p,
                      branding: {
                        ...p.branding,
                        customFontUrl: uploaded.url,
                        customFontName: `kawsar_custom_${Date.now()}`
                      }
                    }));
                  }
                }}
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
