import React, { useState } from "react";
import {
  BookOpen,
  Bot,
  Copy,
  Globe,
  HelpCircle,
  Monitor,
  Smartphone,
  Tv,
  X
} from "lucide-react";

interface Props {
  open: boolean;
  standalone?: boolean;
  onClose?: () => void;
  copyText: (text: string, label: string) => void;
}

type GuideSection = "os" | "obs" | "platforms" | "mobile" | "tools";

export function HelpGuideModal({ open, standalone = false, onClose, copyText }: Props) {
  const [section, setSection] = useState<GuideSection>("obs");

  if (!open && !standalone) return null;

  const base = `${window.location.protocol}//${window.location.host}`;

  const CopyLine = ({ label, value }: { label: string; value: string }) => (
    <div className="eo-list-item" style={{ gap: 8 }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 11.5, color: "#94a3b8", fontWeight: 600 }}>{label}</div>
        <code style={{ fontSize: 12.5, color: "#38bdf8", wordBreak: "break-all" }}>{value}</code>
      </div>
      <button
        className="eo-btn"
        style={{ padding: "5px 9px", fontSize: 12, flexShrink: 0 }}
        onClick={() => copyText(value, label)}
      >
        <Copy size={13} /> কপি
      </button>
    </div>
  );

  const content = (
    <div
      style={{
        width: standalone ? "100%" : "min(980px, 94vw)",
        maxWidth: standalone ? 1040 : undefined,
        maxHeight: standalone ? undefined : "88vh",
        margin: standalone ? "0 auto" : undefined,
        background: "#0f172a",
        border: "1px solid #1e293b",
        borderRadius: 14,
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        boxShadow: standalone ? undefined : "0 28px 80px rgba(0, 0, 0, 0.72)"
      }}
    >
      {/* Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "14px 18px",
          background: "#111c33",
          borderBottom: "1px solid #1e293b",
          gap: 12
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <BookOpen size={18} color="#38bdf8" />
          <div>
            <div style={{ fontWeight: 800, fontSize: 16 }}>
              easyOBS সেটআপ ও কানেকশন গাইড (অফলাইন হেল্প)
            </div>
            <div style={{ fontSize: 12, color: "#94a3b8" }}>
              Windows, Linux, OBS Studio, Facebook/YouTube/TikTok/Twitch, মোবাইল গেস্ট ও টানেল গাইড
            </div>
          </div>
        </div>
        {!standalone && onClose && (
          <button className="eo-btn" onClick={onClose} aria-label="হেল্প বন্ধ করুন">
            <X size={15} /> বন্ধ করুন
          </button>
        )}
      </div>

      {/* Section Tabs */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 6,
          padding: "10px 16px",
          background: "#0b1222",
          borderBottom: "1px solid #1e293b"
        }}
      >
        <button
          className={`eo-tab ${section === "obs" ? "active" : ""}`}
          onClick={() => setSection("obs")}
        >
          <Tv size={14} /> ১. OBS Studio কানেক্ট
        </button>
        <button
          className={`eo-tab ${section === "os" ? "active" : ""}`}
          onClick={() => setSection("os")}
        >
          <Monitor size={14} /> ২. Windows ও Linux সেটআপ
        </button>
        <button
          className={`eo-tab ${section === "platforms" ? "active" : ""}`}
          onClick={() => setSection("platforms")}
        >
          <Globe size={14} /> ৩. Facebook, YouTube ও ৯ প্ল্যাটফর্ম
        </button>
        <button
          className={`eo-tab ${section === "mobile" ? "active" : ""}`}
          onClick={() => setSection("mobile")}
        >
          <Smartphone size={14} /> ৪. মোবাইল গেস্ট, ৮-ক্যাম ও ৪জি টানেল
        </button>
        <button
          className={`eo-tab ${section === "tools" ? "active" : ""}`}
          onClick={() => setSection("tools")}
        >
          <Bot size={14} /> ৫. Telegram, Sheets, MIDI ও হটকি
        </button>
      </div>

      {/* Body */}
      <div
        style={{
          padding: 18,
          overflowY: "auto",
          display: "flex",
          flexDirection: "column",
          gap: 14,
          fontSize: 13.5,
          lineHeight: 1.6,
          color: "#e2e8f0"
        }}
      >
        {section === "obs" && (
          <>
            <div className="eo-card">
              <h3>ধাপ ১: OBS WebSocket v5 চালু করুন (১ বারের কাজ)</h3>
              <ol style={{ margin: 0, paddingLeft: 20 }}>
                <li>OBS Studio (v28 বা নতুন) খুলুন।</li>
                <li>
                  উপরের মেনু থেকে <strong>Tools → WebSocket Server Settings</strong> খুলুন।
                </li>
                <li>
                  <strong>Enable WebSocket server</strong>-এ টিক দিন (Server Port: <code>4455</code>)।
                  পাসওয়ার্ড চাইলে সেট করুন অথবা Authentication অফ রেখে <strong>OK</strong> দিন।
                </li>
                <li>
                  এবার easyOBS-এর <strong>সাউন্ডবোর্ড, OBS ও অডিও</strong> ট্যাবে গিয়ে{" "}
                  <strong>কানেক্ট</strong> চাপুন এবং <strong>১-ক্লিক অটো OBS সেটআপ</strong> দিন — সব
                  সিন ও ওভারলে নিজে থেকেই তৈরি হয়ে যাবে।
                </li>
              </ol>
            </div>

            <div className="eo-card">
              <h3>ধাপ ২: OBS-এর ভেতরে Custom Browser Dock ও Browser Source URLs</h3>
              <p style={{ margin: 0, color: "#cbd5e1" }}>
                OBS-এর ভেতরেই কন্ট্রোল প্যানেল রাখতে: <strong>Docks → Custom Browser Docks</strong>{" "}
                খুলে নাম দিন <code>easyOBS</code> এবং নিচের ডক URL বসান। ম্যানুয়ালি Browser Source
                বসালে Width <code>1920</code>, Height <code>1080</code> (৯:১৬-এর জন্য{" "}
                <code>1080×1920</code>) এবং <strong>Control audio via OBS</strong> টিক দিন:
              </p>
              <CopyLine label="OBS Custom Browser Dock URL" value={`${base}/?dock=1`} />
              <CopyLine
                label="নিউজরুম ওভারলে (16:9 — 1920×1080)"
                value={`${base}/overlay/?aspect=16x9&mode=live`}
              />
              <CopyLine
                label="রিলস / শর্টস ওভারলে (9:16 — 1080×1920)"
                value={`${base}/overlay/?aspect=9x16&mode=live`}
              />
              <CopyLine
                label="স্পোর্টস স্কোরবোর্ড ওভারলে (16:9)"
                value={`${base}/overlay/?view=sports&aspect=16x9&mode=live`}
              />
              <CopyLine
                label="গেস্ট / পডকাস্ট স্টেজ (WebRTC)"
                value={`${base}/overlay/?view=guest-stage&aspect=16x9&mode=live`}
              />
              <CopyLine
                label="৮-ক্যামেরা মাল্টিক্যাম প্রোগ্রাম"
                value={`${base}/overlay/?view=multicam&aspect=16x9&mode=live`}
              />
            </div>

            <div className="eo-card">
              <h3>ধাপ ৩: ইনস্ট্যান্ট স্লো-মো রিপ্লে ও Stinger ট্রানজিশন</h3>
              <ul style={{ margin: 0, paddingLeft: 20 }}>
                <li>
                  <strong>স্লো-মো রিপ্লে (স্পোর্টস):</strong> OBS → <strong>Settings → Output → Replay Buffer</strong>{" "}
                  চালু করে Maximum Replay Time <code>20s</code> দিন এবং OBS-এ{" "}
                  <strong>Start Replay Buffer</strong> চাপুন। এরপর easyOBS থেকে ১ ক্লিকেই{" "}
                  <code>0.25x / 0.5x</code> রিপ্লে চলবে।
                </li>
                <li>
                  <strong>লোগো Stinger ট্রানজিশন:</strong> ট্যাব ১৫ থেকে <code>.webm</code>{" "}
                  ডাউনলোড করে OBS-এর <strong>Scene Transitions → + → Stinger</strong>-এ ফাইলটি সিলেক্ট
                  করে Transition Point <code>650 ms</code> দিন।
                </li>
              </ul>
            </div>
          </>
        )}

        {section === "os" && (
          <>
            <div className="eo-card">
              <h3>Windows 10 / 11 (x64) সেটআপ</h3>
              <p style={{ margin: 0, color: "#cbd5e1" }}>
                সবচেয়ে সহজ উপায়: GitHub থেকে নামিয়ে সরাসরি <code>Setup-Windows.bat</code>{" "}
                ডাবল-ক্লিক করুন — মিসিং Git/Node/FFmpeg/OBS/cloudflared অটোমেটিক ইনস্টল হয়ে চালু
                হবে! অথবা <strong>সিস্টেম, আপডেট ও ডায়াগনস্টিক (Health)</strong> ট্যাব থেকেও যেকোনো
                মিসিং টুল ১ ক্লিকে ইনস্টল করা যাবে:
              </p>
              <CopyLine
                label="১. প্রয়োজনীয় সফটওয়্যার (Windows winget)"
                value="winget install Git.Git OpenJS.NodeJS.LTS Gyan.FFmpeg OBSProject.OBSStudio Cloudflare.cloudflared"
              />
              <CopyLine
                label="২. Git থেকে Clone, Build ও Watchdog চালু"
                value="git clone https://github.com/kawsarapp/easyOBS.git && cd easyOBS && npm install && npm run build && npm run start:watchdog"
              />
              <CopyLine
                label="৩. Windows .exe / Portable ZIP বানানো (ঐচ্ছিক)"
                value="powershell -ExecutionPolicy Bypass -File scripts\package-windows.ps1"
              />
              <p style={{ margin: 0, color: "#fbbf24", fontSize: 12.5 }}>
                ⚠ প্রথমবার রান করলে Windows Firewall পপআপ এলে <strong>Private networks</strong>-এ{" "}
                <strong>Allow access</strong> দিন — না হলে মোবাইল থেকে Wi-Fi QR কানেক্ট হবে না।
              </p>
            </div>

            <div className="eo-card">
              <h3>Linux (Ubuntu / Debian / Mint / Fedora / Arch) সেটআপ</h3>
              <p style={{ margin: 0, color: "#cbd5e1" }}>
                সোর্স থেকে ১ ক্লিকে মিসিং Node.js, FFmpeg, OBS Studio ও cloudflared অটো-ইনস্টল করে
                চালু করতে <code>scripts/setup-linux.sh</code> রান করুন (অথবা <strong>Health</strong>{" "}
                ট্যাব থেকে ১ ক্লিকে ইনস্টল করুন):
              </p>
              <CopyLine
                label="১-ক্লিক অটো সেটআপ ও ডিপেন্ডেন্সি ইনস্টলার (Ubuntu/Fedora/Arch)"
                value="chmod +x scripts/setup-linux.sh && ./scripts/setup-linux.sh"
              />
              <CopyLine
                label="Ubuntu/Debian .deb ইনস্টল ও চালু"
                value="sudo apt install ./easyobs_2.0.0_amd64.deb && easyobs"
              />
              <CopyLine
                label="ব্যাকগ্রাউন্ড অটো-স্টার্ট সার্ভিস (systemd)"
                value="systemctl --user enable --now kawsar-easyobs"
              />
              <CopyLine
                label="সোর্স থেকে আপডেট (Windows ও Linux উভয় ক্ষেত্রে)"
                value="git pull origin main && npm install && npm run build && npm run start:watchdog"
              />
            </div>
          </>
        )}

        {section === "platforms" && (
          <>
            <div className="eo-card">
              <h3>একসাথে ৯টি প্ল্যাটফর্মে স্ট্রিম ও লাইভ চ্যাট কানেক্ট (মাল্টি-প্ল্যাটফর্ম হাব ট্যাব)</h3>
              <ul style={{ margin: 0, paddingLeft: 20 }}>
                <li>
                  <strong>Facebook Live (16:9):</strong> Facebook Live Producer →{" "}
                  <em>Streaming software</em> → <strong>Stream Key</strong> কপি করে বসান। লাইভ কমেন্ট
                  অটো-পোল করতে Page Access Token ও Live Video ID দিন।
                </li>
                <li>
                  <strong>YouTube Live (16:9):</strong> YouTube Studio → <strong>Go Live</strong> →
                  Stream Key কপি করুন। লাইভ চ্যাট ও SuperChat অটো-অ্যালার্টের জন্য Google Cloud YouTube
                  Data API v3 Key ও <code>liveChatId</code> বসান।
                </li>
                <li>
                  <strong>TikTok Live ও Instagram Live (9:16):</strong> TikTok LIVE Studio /
                  Instagram Live Producer থেকে RTMPS Server URL ও Stream Key নিয়ে Canvas{" "}
                  <code>9:16</code> সিলেক্ট করুন — একই সাথে YouTube/FB-এ ১৬:৯ এবং TikTok/IG-তে ৯:১৬
                  যাবে।
                </li>
                <li>
                  <strong>Twitch (16:9):</strong> Stream Key বসান; আর চ্যাট কানেক্ট করতে কোনো টোকেনও
                  লাগে না — শুধু চ্যানেল হ্যান্ডেল (যেমন <code>easyobs_bd</code>) লিখে{" "}
                  <strong>চ্যাট চালু</strong> চাপলেই রিয়েল-টাইম IRC চ্যাট ঢুকবে!
                </li>
                <li>
                  <strong>LinkedIn, Kick, X (Twitter) ও Custom RTMP:</strong> নিজ নিজ স্টুডিও থেকে
                  Server URL ও Stream Key বসিয়ে <strong>একসাথে Go-Live (FFmpeg)</strong> চাপুন।
                </li>
              </ul>
            </div>

            <div className="eo-card">
              <h3>OBS থেকে Multi-RTMP রিলে ফিড দেওয়ার নিয়ম</h3>
              <p style={{ margin: 0, color: "#cbd5e1" }}>
                একাধিক প্ল্যাটফর্মে একসাথে স্ট্রিম করতে OBS → <strong>Settings → Stream → Custom</strong>-এ
                লোকাল রিলে ইনজেস্ট URL দিন (অথবা MediaMTX / লোকাল RTMP সার্ভার চালান), আর easyOBS-এর{" "}
                <strong>মাল্টি-প্ল্যাটফর্ম হাব</strong> থেকে সব ডেস্টিনেশনে এক ক্লিকে পুশ করুন। সব
                Stream Key আলাদা SQLite <code>platform_secrets</code> টেবিলে নিরাপদ থাকে।
              </p>
            </div>
          </>
        )}

        {section === "mobile" && (
          <>
            <div className="eo-card">
              <h3>একই Wi-Fi (LAN) থেকে মোবাইল কানেক্ট</h3>
              <ul style={{ margin: 0, paddingLeft: 20 }}>
                <li>
                  <strong>মোবাইল টাচ-ডেক (Stream Deck):</strong> <code>{base}/?view=touch</code> বা
                  OBS ট্যাবের QR স্ক্যান করুন।
                </li>
                <li>
                  <strong>রিমোট স্পোর্টস স্কোরার (লগইন ছাড়াই):</strong> <strong>স্পোর্টস ও রিপ্লে</strong>{" "}
                  ট্যাবে গিয়ে <strong>স্কোরার QR</strong> দেখিয়ে মোবাইলে স্ক্যান করুন।
                </li>
                <li>
                  <strong>গেস্ট (২–৮ জন) ও মোবাইল ক্যামেরা (১–৮ স্লট):</strong>{" "}
                  <strong>গেস্ট, পডকাস্ট ও ৮-ক্যাম</strong> ট্যাব থেকে গেস্ট QR বা ক্যামেরা স্লট QR
                  পাঠান — কোনো অ্যাপ ইনস্টল ছাড়াই Chrome/Safari-তে জয়েন হবে।
                </li>
                <li>
                  <strong>অ্যাঙ্কর টেলিপ্রম্পটার:</strong> দ্বিতীয় মনিটর বা ট্যাবলেটে খুলুন{" "}
                  <code>{base}/?view=prompter</code> (Space চাপলে পজ/প্লে, Mirror বাটনে গ্লাস মিরর)।
                </li>
              </ul>
            </div>

            <div className="eo-card">
              <h3>বাইরের ৪জি নেটওয়ার্ক থেকে জয়েন (পোর্ট-ফরওয়ার্ডিং ছাড়াই)</h3>
              <ol style={{ margin: 0, paddingLeft: 20 }}>
                <li>
                  <strong>AI ডিরেক্টর, MoJo ও টানেল</strong> ট্যাবে যান →{" "}
                  <strong>Cloudflare Quick Tunnel</strong> সিলেক্ট করে{" "}
                  <strong>HTTPS টানেল চালু করুন</strong> চাপুন।
                </li>
                <li>
                  ৫–১০ সেকেন্ডে পাওয়া <code>https://...trycloudflare.com</code> লিংকের শেষে{" "}
                  <code>/?view=guest&room=...&token=...</code> বা <code>/?view=cam&slot=1&token=...</code>{" "}
                  দিয়ে দেশের যেকোনো জেলা থেকে ৪জি ফোনে যুক্ত করুন।
                </li>
                <li>
                  দুর্বল ৪জি / CGNAT নেটওয়ার্কে ভিডিও আটকালে <strong>গেস্ট, পডকাস্ট ও ৮-ক্যাম</strong>{" "}
                  ট্যাবে আপনার একটি Coturn / LiveKit <code>TURN</code> সার্ভার URL যোগ করুন।
                </li>
              </ol>
            </div>
          </>
        )}

        {section === "tools" && (
          <>
            <div className="eo-card">
              <h3>Telegram MoJo বট, Google Sheets, Whisper ও Stream Deck</h3>
              <ul style={{ margin: 0, paddingLeft: 20 }}>
                <li>
                  <strong>Telegram ফিল্ড রিপোর্টার বট:</strong> টেলিগ্রামে <code>@BotFather</code>-এ
                  গিয়ে <code>/newbot</code> দিয়ে Bot Token নিন → <strong>AI ডিরেক্টর, MoJo ও টানেল</strong>{" "}
                  ট্যাবে পেস্ট করে <strong>সেভ ও চালু</strong> দিন। রিপোর্টার বটে মেসেজ দিলেই স্টুডিওর
                  রিভিউ কিউতে ঢুকবে!
                </li>
                <li>
                  <strong>Google Sheets লাইভ সিঙ্ক:</strong> Google Sheets →{" "}
                  <strong>File → Share → Publish to web → CSV</strong> লিংক কপি করে ট্যাব ১৫-তে বসিয়ে{" "}
                  <strong>CSV / Sheet সিঙ্ক</strong> চাপুন।
                </li>
                <li>
                  <strong>অফলাইন Whisper.cpp সাবটাইটেল:</strong> লোকাল <code>whisper-server --port 8080</code>{" "}
                  চালিয়ে ট্যাব ১১-তে <strong>Whisper চেক</strong> দিন।
                </li>
                <li>
                  <strong>WebMIDI / USB ফুট-পেডাল ও Stream Deck:</strong> ট্যাব ১৫-তে{" "}
                  <strong>MIDI / ফুট-পেডাল কানেক্ট</strong> চাপুন অথবা Stream Deck থেকে নিচের HTTP
                  অ্যাকশন কল করুন:
                </li>
              </ul>
              <CopyLine
                label="WhatsApp / MoJo রিপোর্ট Webhook (POST JSON)"
                value={`${base}/api/v1/mojo/webhook`}
              />
              <CopyLine
                label="Stream Deck / Macro Go-Live অ্যাকশন (POST)"
                value={`${base}/api/v1/hardware/trigger/push_live`}
              />
            </div>

            <div className="eo-card">
              <h3>স্টুডিও কিবোর্ড শর্টকাট ও ট্রাবলশুটিং</h3>
              <div className="eo-code">
                Ctrl+Enter = এয়ারে পাঠান (Push Live) · Alt+Z = আগেরটি ফেরান (Undo) · Alt+B = Breaking
                টগল · Alt+L = L-Band অ্যাড টগল · Alt+H = Panic Hide All
              </div>
              <p style={{ margin: 0, color: "#cbd5e1" }}>
                যেকোনো সমস্যা হলে <strong>সিস্টেম, আপডেট ও ডায়াগনস্টিক</strong> ট্যাব থেকে{" "}
                <strong>ডায়াগনস্টিক ZIP ডাউনলোড</strong> করুন (সব পাসওয়ার্ড ও স্ট্রিম কী অটো-মাস্ক
                থাকে), আর পিসি বদলানোর আগে ট্যাব ১৫ থেকে <strong>ফুল স্টুডিও ব্যাকআপ ZIP</strong> নিন।
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );

  if (standalone) {
    return (
      <div
        style={{
          minHeight: "100vh",
          background: "#070b14",
          padding: 20,
          color: "#f8fafc"
        }}
      >
        {content}
      </div>
    );
  }

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 90,
        background: "rgba(2, 6, 23, 0.78)",
        backdropFilter: "blur(6px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && onClose) onClose();
      }}
    >
      {content}
    </div>
  );
}

export { HelpCircle };
