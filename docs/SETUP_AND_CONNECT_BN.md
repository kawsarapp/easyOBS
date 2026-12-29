# easyOBS v2.0.0 — সম্পূর্ণ সেটআপ ও কানেকশন গাইড (Windows, Linux, OBS ও সব প্ল্যাটফর্ম)

এই গাইডে ধাপে ধাপে দেখানো হয়েছে কীভাবে **Windows 10/11** বা **Linux** পিসিতে `easyOBS` ইনস্টল করবেন এবং **OBS Studio**, **Facebook / YouTube / TikTok / Instagram / Twitch / LinkedIn / Kick / X**, **মোবাইল গেস্ট / ৮-ক্যাম / স্কোরার**, **Cloudflare ৪জি টানেল**, **Telegram বট**, **Google Sheets** ও **WebMIDI / Stream Deck** কানেক্ট করবেন।

*(একই গাইড ইন্টারনেট ছাড়াই সরাসরি অ্যাপের ভেতর উপরের **`হেল্প ও গাইড`** বাটনে অথবা `http://127.0.0.1:4780/?view=help` ঠিকানায় পাওয়া যাবে।)*

---

## ১. Windows 10 / 11 PC-তে সেটআপ

### সবচেয়ে সহজ উপায় — ১-ক্লিক অটো সেটআপ (`Setup-Windows.bat`)
GitHub থেকে রিপো নামিয়ে শুধু **`Setup-Windows.bat`** ডাবল-ক্লিক করুন (অথবা PowerShell-এ চালান `powershell -ExecutionPolicy Bypass -File scripts\setup-windows.ps1`):
- পিসিতে `Git`, `Node.js LTS`, `FFmpeg`, `OBS Studio` বা `cloudflared` যেটা ইনস্টল না থাকবে, সেটা `winget` দিয়ে **অটোমেটিক ইনস্টল** করে নেবে, Windows Firewall পোর্ট `4780` খুলে দেবে, বিল্ড করে `easyOBS` চালু করে দেবে!
- পরবর্তীতে কোনো টুল মিসিং থাকলে অ্যাপের **`সিস্টেম, আপডেট ও ডায়াগনস্টিক`** (Health) ট্যাবেই লাইভ চেক করে **`১-ক্লিক ইনস্টল`** বাটন থেকে ইনস্টল করা যাবে।

### ক. ম্যানুয়ালি প্রয়োজনীয় সফটওয়্যার ইনস্টল (ঐচ্ছিক)
Windows-এ **PowerShell** খুলে নিচের কমান্ডগুলো চালান (Node 24-এ বিল্ট-ইন SQLite থাকায় আলাদা কোনো C++ Build Tools লাগবে না):

```powershell
winget install Git.Git
winget install OpenJS.NodeJS.LTS
winget install Gyan.FFmpeg
winget install OBSProject.OBSStudio
# ঐচ্ছিক — ৪জি পাবলিক HTTPS টানেলের জন্য:
winget install Cloudflare.cloudflared
```

> ইনস্টল শেষ হলে PowerShell **একবার বন্ধ করে নতুন করে খুলুন**, তারপর `node -v` এবং `ffmpeg -version` চেক করুন।

### খ. Git থেকে Clone, Build ও চালু করা
```powershell
git clone https://github.com/kawsarapp/easyOBS.git
cd easyOBS
npm install
npm run build
npm run start:watchdog
```

- **Windows Firewall পপআপ:** প্রথমবার চালানোর সময় Windows Defender Firewall পপআপ এলে **Private networks**-এ টিক দিয়ে **Allow access** দিন (যাতে একই Wi-Fi থেকে ফোনে QR স্ক্যান করে কানেক্ট করা যায়)।
- এরপর ব্রাউজারে খুলুন: `http://127.0.0.1:4780/`

### গ. নতুন আপডেট Pull করতে
```powershell
git pull origin main
npm install
npm run build
npm run start:watchdog
```

### ঘ. Windows `.exe` ইনস্টলার বা ১-ক্লিক `Start-easyOBS.bat` বানানো (ঐচ্ছিক)
```powershell
powershell -ExecutionPolicy Bypass -File scripts\package-windows.ps1
```
এতে `dist-packages\easyOBS-2.0.0-win64-portable.zip` (ভেতরে ডাবল-ক্লিক `Start-easyOBS.bat`) এবং পিসিতে Inno Setup (`winget install JRSoftware.InnoSetup`) থাকলে `easyOBS-2.0.0-win64-setup.exe` তৈরি হবে।

---

## ২. Linux (Ubuntu / Debian / Mint / Fedora / Arch)-এ সেটআপ

### Ubuntu / Debian `.deb` দিয়ে ১-ক্লিক ইনস্টল
```bash
sudo apt install ./easyobs_2.0.0_amd64.deb
easyobs
```
ব্যাকগ্রাউন্ডে অটো-স্টার্ট সার্ভিস চালু করতে:
```bash
systemctl --user enable --now kawsar-easyobs
```

### সোর্স থেকে ১-ক্লিক অটো সেটআপ (যেকোনো Linux ডিস্ট্রো — Ubuntu/Debian/Fedora/Arch)
```bash
git clone https://github.com/kawsarapp/easyOBS.git
cd easyOBS
bash scripts/setup-linux.sh
```
*(এটি অটোমেটিক `git`, `node`, `ffmpeg`, `obs-studio` ও `cloudflared` চেক করে যেটা নেই তা ইনস্টল করে বিল্ড ও Watchdog চালু করে দেবে।)*

---

## ৩. OBS Studio কানেক্ট করা (Windows ও Linux)

### ধাপ ১: OBS WebSocket v5 চালু করুন
1. **OBS Studio (v28+)** খুলুন।
2. উপরের মেনু থেকে **Tools → WebSocket Server Settings** খুলুন।
3. **Enable WebSocket server**-এ টিক দিন (Port: `4455`), চাইলে পাসওয়ার্ড দিন (অথবা Authentication অফ রাখুন) → **OK** চাপুন।
4. easyOBS-এ **উইজার্ড** বা **সাউন্ডবোর্ড, OBS ও অডিও** ট্যাবে গিয়ে OBS **কানেক্ট** করুন এবং **১-ক্লিক অটো OBS সেটআপ** চাপুন।

### ধাপ ২: OBS-এর ভেতরেই Custom Browser Dock বসানো
1. OBS-এ যান **Docks → Custom Browser Docks**।
2. Dock Name: `easyOBS`
3. URL: `http://127.0.0.1:4780/?dock=1`
4. **Apply** চাপুন এবং প্যানেলটি OBS-এর পাশে ড্র্যাগ করে বসিয়ে দিন।

### ধাপ ৩: সব OBS Browser Source URL (ম্যানুয়াল সেটআপের জন্য)
Browser Source যোগ করার সময় `16:9`-এর জন্য Width `1920`, Height `1080` (`9:16`-এর জন্য `1080×1920`) এবং সাউন্ডবোর্ডের জন্য **Control audio via OBS** টিক দিন:

| সোর্সের ধরন | URL |
| :--- | :--- |
| নিউজরুম ওভারলে (`16:9`) | `http://127.0.0.1:4780/overlay/?aspect=16x9&mode=live` |
| রিলস / শর্টস ওভারলে (`9:16`) | `http://127.0.0.1:4780/overlay/?aspect=9x16&mode=live` |
| স্পোর্টস স্কোরবোর্ড (`16:9`) | `http://127.0.0.1:4780/overlay/?view=sports&aspect=16x9&mode=live` |
| পডকাস্ট / মাল্টি-গেস্ট স্টেজ | `http://127.0.0.1:4780/overlay/?view=guest-stage&aspect=16x9&mode=live` |
| ৮-ক্যামেরা মাল্টিক্যাম প্রোগ্রাম | `http://127.0.0.1:4780/overlay/?view=multicam&aspect=16x9&mode=live` |

### ধাপ ৪: OBS স্লো-মো রিপ্লে ও ব্র্যান্ডেড Stinger ইমপোর্ট
- **স্লো-মো রিপ্লে:** OBS → **Settings → Output → Replay Buffer** চালু করুন (`20s`) এবং OBS-এ **Start Replay Buffer** চাপুন। এরপর easyOBS **স্পোর্টস ও রিপ্লে** ট্যাব থেকে ১ ক্লিকে `0.25x / 0.5x / 0.75x` রিপ্লে চলবে।
- **Stinger ট্রানজিশন:** easyOBS-এর **ডেটা চার্ট, প্লেআউট ও ব্যাকআপ** ট্যাব থেকে `Stinger (.webm) বানান` ও ডাউনলোড করুন → OBS-এ **Scene Transitions → + → Stinger** → ফাইলটি দিন → Transition Point `650 ms`।

---

## ৪. Facebook, YouTube, TikTok ও অন্যান্য প্ল্যাটফর্ম কানেক্ট (মাল্টি-প্ল্যাটফর্ম হাব)

easyOBS-এর **মাল্টি-প্ল্যাটফর্ম হাব** ট্যাবে গিয়ে প্রতিটি প্ল্যাটফর্ম যুক্ত করুন (সব Stream Key ও API Token নিরাপদভাবে মাস্ক ও আলাদা SQLite `platform_secrets` টেবিলে সংরক্ষিত থাকে):

1. **Facebook Live (`16:9`):**
   - Facebook Page → **Live Video** → *Streaming software* → **Stream Key** কপি করে বসান।
   - লাইভ কমেন্ট অটো-পোল করতে Page Access Token ও Live Video ID দিন।
2. **YouTube Live (`16:9`):**
   - YouTube Studio → **Go Live** → **Stream Key** কপি করুন।
   - লাইভ চ্যাট ও অটো **SuperChat** অ্যালার্টের জন্য YouTube Data API v3 Key ও `liveChatId` বসান।
3. **TikTok Live ও Instagram Live (`9:16`):**
   - TikTok LIVE Studio / Instagram Live Producer থেকে RTMPS Server URL ও Stream Key দিন এবং Canvas সিলেক্ট করুন **`9:16`**।
   - এতে একই সাথে YouTube/Facebook-এ `16:9` এবং TikTok/Instagram-এ `9:16` ভার্টিক্যাল স্ট্রিম যাবে।
4. **Twitch (`16:9`):**
   - Twitch Dashboard থেকে Stream Key দিন। লাইভ চ্যাট চালু করতে কোনো API Key লাগে না — শুধু চ্যানেল হ্যান্ডেল (যেমন `easyobs_bd`) লিখে **চ্যাট চালু** চাপুন।
5. **LinkedIn Live, Kick, X (Twitter) ও Custom RTMP:**
   - সংশ্লিষ্ট প্ল্যাটফর্মের Server URL ও Stream Key বসিয়ে **একসাথে Go-Live (FFmpeg)** চাপুন।

---

## ৫. মোবাইল গেস্ট, ৮-ক্যামেরা, রিমোট স্কোরার ও ৪জি টানেল কানেক্ট

### একই Wi-Fi নেটওয়ার্কে (সবচেয়ে দ্রুত)
- **মোবাইল টাচ-ডেক:** `http://<PC-IP>:4780/?view=touch`
- **রিমোট স্পোর্টস স্কোরার:** **স্পোর্টস ও রিপ্লে** ট্যাব থেকে QR স্ক্যান করুন (কোনো লগইন লাগবে না)।
- **২–৮ জন গেস্ট / পডকাস্ট:** **গেস্ট, পডকাস্ট ও ৮-ক্যাম** ট্যাব থেকে গেস্ট QR লিংক দিন (`/?view=guest&room=...&token=...`)।
- **৮টি মোবাইল ক্যামেরা:** একই ট্যাবে স্লট `1..8` বেছে ক্যামেরা QR স্ক্যান করুন (`/?view=cam&slot=1&token=...`)।
- **মিররড টেলিপ্রম্পটার:** আলাদা ট্যাবলেট বা মনিটরে খুলুন `http://<PC-IP>:4780/?view=prompter`।

### দেশের যেকোনো জেলা থেকে ৪জি ফোনে জয়েন (পোর্ট-ফরওয়ার্ডিং ছাড়াই)
1. **AI ডিরেক্টর, MoJo ও টানেল** ট্যাবে গিয়ে **Cloudflare Quick Tunnel** সিলেক্ট করে **HTTPS টানেল চালু করুন** চাপুন।
2. পাওয়া `https://...trycloudflare.com` লিংকের মাধ্যমে দূরবর্তী গেস্ট, ক্যামেরা বা স্কোরার যুক্ত করুন।
3. মোবাইল ৪জি CGNAT নেটওয়ার্কে WebRTC ভিডিওর জন্য **গেস্ট, পডকাস্ট ও ৮-ক্যাম** ট্যাবে আপনার একটি `Coturn` / `LiveKit` TURN সার্ভার URL যুক্ত করতে পারেন।

---

## ৬. Telegram বট, Google Sheets, Whisper.cpp, MIDI ও ব্যাকআপ

- **Telegram ফিল্ড রিপোর্টার (MoJo) বট:** টেলিগ্রামে `@BotFather`-কে `/newbot` দিয়ে Bot Token নিন → **AI ডিরেক্টর, MoJo ও টানেল** ট্যাবে পেস্ট করে **সেভ ও চালু** চাপুন। রিপোর্টার বটে খবর পাঠালেই রিভিউ কিউতে ঢুকবে এবং ১ ক্লিকে `Go Live` বা `টিকার`-এ যাবে।
- **WhatsApp / কাস্টম MoJo ওয়েবহুক:** `POST http://127.0.0.1:4780/api/v1/mojo/webhook` (`{ "source": "whatsapp", "reporterName": "...", "location": "...", "text": "..." }`)।
- **Google Sheets লাইভ সিঙ্ক:** Google Sheets-এ **File → Share → Publish to web → CSV** লিংক কপি করে ট্যাব ১৫-তে বসিয়ে ইলেকশন, মার্কেট বা টিকার সিঙ্ক করুন।
- **অফলাইন Whisper.cpp:** লোকাল `whisper-server --port 8080` চালিয়ে ট্যাব ১১-তে **Whisper চেক** চাপুন।
- **WebMIDI / USB ফুট-পেডাল ও Stream Deck:** ট্যাব ১৫-তে **MIDI / ফুট-পেডাল কানেক্ট** চাপুন অথবা Stream Deck থেকে `POST http://127.0.0.1:4780/api/v1/hardware/trigger/<action>` কল করুন (`push_live`, `undo`, `panic_hide`, `toggle_breaking`, `toggle_lband`, `cam_1..4`, `sfx_breaking`)।
- **ফুল স্টুডিও ব্যাকআপ ও ডায়াগনস্টিক:**
  - পিসি পরিবর্তনের আগে ট্যাব ১৫ থেকে **ফুল স্টুডিও ব্যাকআপ ZIP** ডাউনলোড করুন (অথবা Google Drive/Dropbox ফোল্ডার পাথ সেট করুন)।
  - কোনো সমস্যা হলে ট্যাব ১২ থেকে **ডায়াগনস্টিক ZIP** ডাউনলোড করুন (সব স্ট্রিম কী, পাসওয়ার্ড ও টোকেন স্বয়ংক্রিয়ভাবে গোপন থাকে)।

---

## ৭. স্টুডিও কিবোর্ড শর্টকাট
| শর্টকাট | কাজ |
| :--- | :--- |
| `Ctrl + Enter` | প্রিভিউ থেকে এয়ারে পাঠান (Push Live) |
| `Alt + Z` | আগের অন-এয়ার অবস্থা ফেরত আনুন (Undo) |
| `Alt + B` | ব্রেকিং নিউজ ব্যাজ চালু / বন্ধ |
| `Alt + L` | L-Band স্পন্সর অ্যাড চালু / বন্ধ |
| `Alt + H` | প্যানিক হাইড (সব ওভারলে তাৎক্ষণিক হাইড) |
| `Space` *(Prompter)* | টেলিপ্রম্পটার স্ক্রল চালু / বিরতি |
