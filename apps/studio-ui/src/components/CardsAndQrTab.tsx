import React from "react";
import { QrCode, Upload } from "lucide-react";
import { NewsroomPayload } from "@kawsar/shared";

interface Props {
  draft: NewsroomPayload;
  updateDraft: (updater: (prev: NewsroomPayload) => NewsroomPayload) => void;
  uploadAsset: (
    kind: "logos" | "ads" | "fonts" | "audio",
    file: File
  ) => Promise<{ url: string; filename: string; mimeType: string } | null>;
}

export function CardsAndQrTab({ draft, updateDraft, uploadAsset }: Props) {
  return (
    <div className="eo-grid-2">
      {/* Lower-Third & Reporter */}
      <div className="eo-card">
        <h3>লোয়ার-থার্ড ও রিপোর্টার কার্ড</h3>
        <label className="eo-switch">
          <input
            type="checkbox"
            checked={draft.lowerThird.visible}
            onChange={(e) =>
              updateDraft((p) => ({
                ...p,
                lowerThird: { ...p.lowerThird, visible: e.target.checked }
              }))
            }
          />
          লোয়ার-থার্ড দেখান
        </label>
        <div className="eo-field">
          <label>মূল শিরোনাম</label>
          <input
            className="eo-input"
            value={draft.lowerThird.headline}
            onChange={(e) =>
              updateDraft((p) => ({
                ...p,
                lowerThird: { ...p.lowerThird, headline: e.target.value }
              }))
            }
          />
        </div>
        <div className="eo-field">
          <label>সাব-ক্যাপশন</label>
          <input
            className="eo-input"
            value={draft.lowerThird.subheadline}
            onChange={(e) =>
              updateDraft((p) => ({
                ...p,
                lowerThird: { ...p.lowerThird, subheadline: e.target.value }
              }))
            }
          />
        </div>
        <div className="eo-row">
          <div className="eo-field" style={{ flex: 1 }}>
            <label>রিপোর্টার / অতিথি</label>
            <input
              className="eo-input"
              value={draft.lowerThird.reporterName}
              onChange={(e) =>
                updateDraft((p) => ({
                  ...p,
                  lowerThird: { ...p.lowerThird, reporterName: e.target.value }
                }))
              }
            />
          </div>
          <div className="eo-field" style={{ flex: 1 }}>
            <label>পদবি ও স্থান</label>
            <input
              className="eo-input"
              value={draft.lowerThird.reporterRole}
              onChange={(e) =>
                updateDraft((p) => ({
                  ...p,
                  lowerThird: { ...p.lowerThird, reporterRole: e.target.value }
                }))
              }
            />
          </div>
        </div>
        <div className="eo-field">
          <label>অটো-হাইড টাইমার (সেকেন্ড, ০ = স্থায়ী)</label>
          <input
            type="number"
            min={0}
            max={300}
            className="eo-input"
            value={draft.lowerThird.autoHideSeconds}
            onChange={(e) =>
              updateDraft((p) => ({
                ...p,
                lowerThird: {
                  ...p.lowerThird,
                  autoHideSeconds: Number(e.target.value) || 0
                }
              }))
            }
          />
        </div>
      </div>

      {/* Badges & Clock */}
      <div className="eo-card">
        <h3>LIVE, JUST IN, BREAKING ও ঘড়ি/লোকেশন</h3>
        <div className="eo-row">
          <label className="eo-switch">
            <input
              type="checkbox"
              checked={draft.badges.liveEnabled}
              onChange={(e) =>
                updateDraft((p) => ({
                  ...p,
                  badges: { ...p.badges, liveEnabled: e.target.checked }
                }))
              }
            />
            LIVE ব্যাজ
          </label>
          <input
            className="eo-input"
            style={{ width: 140 }}
            value={draft.badges.liveLabel}
            onChange={(e) =>
              updateDraft((p) => ({
                ...p,
                badges: { ...p.badges, liveLabel: e.target.value }
              }))
            }
          />
        </div>
        <div className="eo-field">
          <label className="eo-switch">
            <input
              type="checkbox"
              checked={draft.badges.justInEnabled}
              onChange={(e) =>
                updateDraft((p) => ({
                  ...p,
                  badges: { ...p.badges, justInEnabled: e.target.checked }
                }))
              }
            />
            JUST IN রিবন
          </label>
          <input
            className="eo-input"
            value={draft.badges.justInText}
            onChange={(e) =>
              updateDraft((p) => ({
                ...p,
                badges: { ...p.badges, justInText: e.target.value }
              }))
            }
          />
        </div>
        <div className="eo-field">
          <label className="eo-switch">
            <input
              type="checkbox"
              checked={draft.badges.breakingEnabled}
              onChange={(e) =>
                updateDraft((p) => ({
                  ...p,
                  badges: { ...p.badges, breakingEnabled: e.target.checked }
                }))
              }
            />
            BREAKING NEWS রিবন
          </label>
          <input
            className="eo-input"
            placeholder="জরুরি ব্রেকিং নিউজ..."
            value={draft.badges.breakingText}
            onChange={(e) =>
              updateDraft((p) => ({
                ...p,
                badges: { ...p.badges, breakingText: e.target.value }
              }))
            }
          />
        </div>
        <div className="eo-row">
          <label className="eo-switch">
            <input
              type="checkbox"
              checked={draft.clockWeather.showClock}
              onChange={(e) =>
                updateDraft((p) => ({
                  ...p,
                  clockWeather: { ...p.clockWeather, showClock: e.target.checked }
                }))
              }
            />
            ঘড়ি
          </label>
          <label className="eo-switch">
            <input
              type="checkbox"
              checked={draft.clockWeather.showDate}
              onChange={(e) =>
                updateDraft((p) => ({
                  ...p,
                  clockWeather: { ...p.clockWeather, showDate: e.target.checked }
                }))
              }
            />
            তারিখ
          </label>
          <label className="eo-switch">
            <input
              type="checkbox"
              checked={draft.clockWeather.useBengaliDigits}
              onChange={(e) =>
                updateDraft((p) => ({
                  ...p,
                  clockWeather: { ...p.clockWeather, useBengaliDigits: e.target.checked }
                }))
              }
            />
            বাংলা সংখ্যা
          </label>
        </div>
        <div className="eo-row">
          <input
            className="eo-input"
            style={{ flex: 1 }}
            placeholder="লোকেশন"
            value={draft.clockWeather.locationText}
            onChange={(e) =>
              updateDraft((p) => ({
                ...p,
                clockWeather: { ...p.clockWeather, locationText: e.target.value }
              }))
            }
          />
          <input
            className="eo-input"
            style={{ flex: 1 }}
            placeholder="আবহাওয়া (যেমন: ২৬°সে)"
            value={draft.clockWeather.weatherText}
            onChange={(e) =>
              updateDraft((p) => ({
                ...p,
                clockWeather: {
                  ...p.clockWeather,
                  showWeather: Boolean(e.target.value),
                  weatherText: e.target.value
                }
              }))
            }
          />
        </div>
      </div>

      {/* Phase 2: Editorial Info Card (Quote / Highlights / PiP Inset) */}
      <div className="eo-card">
        <h3>কোট কার্ড, হাইলাইটস ও সাইড PiP ইনসেট (F-NEWS-08)</h3>
        <div className="eo-row">
          <select
            className="eo-select"
            style={{ flex: 1 }}
            value={draft.infoCard.mode}
            onChange={(e) =>
              updateDraft((p) => ({
                ...p,
                infoCard: {
                  ...p.infoCard,
                  mode: e.target.value as "none" | "quote" | "highlights" | "pip"
                }
              }))
            }
          >
            <option value="none">বন্ধ (None)</option>
            <option value="quote">উক্তি কার্ড (Quote Card)</option>
            <option value="highlights">মূল পয়েন্ট লিস্ট (Key Highlights)</option>
            <option value="pip">সাইড ছবি/ভিডিও (Picture-in-Picture)</option>
          </select>
          <select
            className="eo-select"
            style={{ width: 140 }}
            value={draft.infoCard.position}
            onChange={(e) =>
              updateDraft((p) => ({
                ...p,
                infoCard: { ...p.infoCard, position: e.target.value as "left" | "right" }
              }))
            }
          >
            <option value="right">ডান পাশে</option>
            <option value="left">বাম পাশে</option>
          </select>
        </div>

        <div className="eo-field">
          <label>কার্ড ব্যাজ/শিরোনাম</label>
          <input
            className="eo-input"
            value={draft.infoCard.title}
            onChange={(e) =>
              updateDraft((p) => ({
                ...p,
                infoCard: { ...p.infoCard, title: e.target.value }
              }))
            }
          />
        </div>

        {draft.infoCard.mode === "quote" && (
          <>
            <div className="eo-field">
              <label>উক্তি (Quote)</label>
              <textarea
                rows={2}
                className="eo-textarea"
                value={draft.infoCard.quoteText}
                onChange={(e) =>
                  updateDraft((p) => ({
                    ...p,
                    infoCard: { ...p.infoCard, quoteText: e.target.value }
                  }))
                }
              />
            </div>
            <div className="eo-row">
              <input
                className="eo-input"
                style={{ flex: 1 }}
                placeholder="বক্তার নাম"
                value={draft.infoCard.quoteAuthor}
                onChange={(e) =>
                  updateDraft((p) => ({
                    ...p,
                    infoCard: { ...p.infoCard, quoteAuthor: e.target.value }
                  }))
                }
              />
              <input
                className="eo-input"
                style={{ flex: 1 }}
                placeholder="পদবি"
                value={draft.infoCard.quoteRole}
                onChange={(e) =>
                  updateDraft((p) => ({
                    ...p,
                    infoCard: { ...p.infoCard, quoteRole: e.target.value }
                  }))
                }
              />
            </div>
          </>
        )}

        {draft.infoCard.mode === "highlights" && (
          <div className="eo-field">
            <label>বুলেট পয়েন্ট (প্রতি লাইনে ১টি পয়েন্ট)</label>
            <textarea
              rows={4}
              className="eo-textarea"
              value={draft.infoCard.bullets.join("\n")}
              onChange={(e) =>
                updateDraft((p) => ({
                  ...p,
                  infoCard: {
                    ...p.infoCard,
                    bullets: e.target.value.split("\n").slice(0, 6)
                  }
                }))
              }
            />
          </div>
        )}

        {draft.infoCard.mode === "pip" && (
          <div className="eo-row">
            <label className="eo-btn">
              <Upload size={14} /> PiP ছবি/ভিডিও আপলোড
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
                      infoCard: {
                        ...p.infoCard,
                        mediaUrl: uploaded.url,
                        mediaType: isVideo ? "video" : "image"
                      }
                    }));
                  }
                }}
              />
            </label>
            {draft.infoCard.mediaUrl && (
              <span className="eo-code">{draft.infoCard.mediaUrl}</span>
            )}
          </div>
        )}
      </div>

      {/* Phase 2: Dynamic Corner QR Code Overlay (F-SOC-03) */}
      <div className="eo-card">
        <h3>
          <QrCode size={16} /> ডায়নামিক অন-স্ক্রিন QR কোড ওভারলে
        </h3>
        <label className="eo-switch">
          <input
            type="checkbox"
            checked={draft.qrOverlay.enabled}
            onChange={(e) =>
              updateDraft((p) => ({
                ...p,
                qrOverlay: { ...p.qrOverlay, enabled: e.target.checked }
              }))
            }
          />
          স্ক্রিনে QR কোড দেখান
        </label>
        <div className="eo-field">
          <label>লিংক / URL (ওয়েবসাইট, নিউজ লিংক, সাবস্ক্রাইব বা ডোনেশন)</label>
          <input
            className="eo-input"
            placeholder="https://example.com/news"
            value={draft.qrOverlay.url}
            onChange={(e) =>
              updateDraft((p) => ({
                ...p,
                qrOverlay: { ...p.qrOverlay, url: e.target.value }
              }))
            }
          />
        </div>
        <div className="eo-row">
          <div className="eo-field" style={{ flex: 2 }}>
            <label>QR ক্যাপশন</label>
            <input
              className="eo-input"
              value={draft.qrOverlay.caption}
              onChange={(e) =>
                updateDraft((p) => ({
                  ...p,
                  qrOverlay: { ...p.qrOverlay, caption: e.target.value }
                }))
              }
            />
          </div>
          <div className="eo-field" style={{ flex: 1 }}>
            <label>অবস্থান</label>
            <select
              className="eo-select"
              value={draft.qrOverlay.position}
              onChange={(e) =>
                updateDraft((p) => ({
                  ...p,
                  qrOverlay: {
                    ...p.qrOverlay,
                    position: e.target.value as
                      | "top-left"
                      | "top-right"
                      | "bottom-left"
                      | "bottom-right"
                  }
                }))
              }
            >
              <option value="bottom-right">নিচে ডানে</option>
              <option value="bottom-left">নিচে বামে</option>
              <option value="top-right">উপরে ডানে</option>
              <option value="top-left">উপরে বামে</option>
            </select>
          </div>
        </div>
      </div>
    </div>
  );
}
