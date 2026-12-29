import React, { useState } from "react";
import { CheckCircle2, Sparkles, X } from "lucide-react";
import { NewsroomPayload } from "@kawsar/shared";
import { apiFetch } from "../api.js";

interface Props {
  open: boolean;
  draft: NewsroomPayload;
  onClose: () => void;
  updateDraft: (updater: (prev: NewsroomPayload) => NewsroomPayload) => void;
  onPushLive: () => Promise<void>;
  notify: (msg: string) => void;
}

export function OnboardingWizardModal({
  open,
  draft,
  onClose,
  updateDraft,
  onPushLive,
  notify
}: Props) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [micName, setMicName] = useState("Mic/Aux");

  if (!open) return null;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 100,
        background: "rgba(2, 6, 23, 0.8)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16
      }}
    >
      <div
        className="eo-card"
        style={{
          maxWidth: 560,
          width: "100%",
          borderColor: "#38bdf8",
          boxShadow: "0 24px 64px rgba(0, 0, 0, 0.7)"
        }}
      >
        <div className="eo-row" style={{ justifyContent: "space-between" }}>
          <h3>
            <Sparkles size={16} /> easyOBS ৩-ধাপের কুইক সেটআপ উইজার্ড (ধাপ {step}/৩)
          </h3>
          <button className="eo-btn" aria-label="উইজার্ড বন্ধ করুন" onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        {step === 1 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <p style={{ color: "#cbd5e1" }}>
              <strong>ধাপ ১: OBS Studio কানেক্ট ও প্রোফাইল সেটআপ</strong> — Windows বা Linux-এ আপনার
              OBS Studio ফোল্ডারে ১ ক্লিকেই প্রোফাইল ও সিন বসিয়ে নিন।
            </p>
            <button
              className="eo-btn primary"
              onClick={async () => {
                const res = await apiFetch("/api/v1/obs/install-local-profile", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    aspectRatio: draft.aspectRatio,
                    fpsMode: draft.fpsMode
                  })
                });
                if (res.ok) {
                  notify("OBS প্রোফাইল ও সিন সফলভাবে ইনস্টল হয়েছে!");
                }
              }}
            >
              ১-ক্লিকে OBS প্রোফাইল ইনস্টল করুন (Win/Linux)
            </button>
          </div>
        )}

        {step === 2 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <p style={{ color: "#cbd5e1" }}>
              <strong>ধাপ ২: ব্রডকাস্ট অডিও ক্লিনআপ (RNNoise + Compressor + Limiter)</strong> — OBS
              WebSocket চালু থাকলে আপনার মাইক্রোফোন সোর্সের নাম দিয়ে ১ ক্লিকেই স্টুডিও অডিও প্রিসেট বসান।
            </p>
            <div className="eo-row">
              <input
                className="eo-input"
                style={{ flex: 1 }}
                value={micName}
                onChange={(e) => setMicName(e.target.value)}
              />
              <button
                className="eo-btn primary"
                onClick={async () => {
                  const res = await apiFetch("/api/v1/obs/audio-preset", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ sourceName: micName })
                  });
                  const data = (await res.json()) as { ok?: boolean; error?: string };
                  notify(
                    data.ok
                      ? "অডিও প্রিসেট অ্যাপ্লাই হয়েছে!"
                      : `OBS কানেক্ট করে চেষ্টা করুন (${data.error})`
                  );
                }}
              >
                অডিও প্রিসেট অ্যাপ্লাই
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <p style={{ color: "#cbd5e1" }}>
              <strong>ধাপ ৩: চ্যানেলের নাম ও প্রথম লাইভ টেস্ট</strong> — আপনার চ্যানেলের নাম লিখে এয়ারে
              পাঠান।
            </p>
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
            <button
              className="eo-btn primary"
              onClick={async () => {
                await onPushLive();
                localStorage.setItem("kawsar_easyobs_onboarded", "1");
                onClose();
              }}
            >
              <CheckCircle2 size={15} /> সেভ করে অন-এয়ারে টেস্ট করুন!
            </button>
          </div>
        )}

        <div className="eo-row" style={{ justifyContent: "space-between", marginTop: 6 }}>
          <button
            className="eo-btn"
            disabled={step === 1}
            onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
          >
            পেছনে
          </button>
          {step < 3 ? (
            <button
              className="eo-btn primary"
              onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
            >
              পরবর্তী ধাপ -&gt;
            </button>
          ) : (
            <button
              className="eo-btn"
              onClick={() => {
                localStorage.setItem("kawsar_easyobs_onboarded", "1");
                onClose();
              }}
            >
              সম্পন্ন
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
