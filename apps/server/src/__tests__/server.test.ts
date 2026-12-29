import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { describe, expect, it } from "vitest";
import { EASYOBS_META, createDefaultNewsroomPayload } from "@kawsar/shared";
import { createEasyObsServer } from "../app.js";
import { parseRssOrAtomXml } from "../services/rssFetcher.js";
import { WatchdogSupervisor } from "../watchdog.js";

describe("@kawsar/server — BroadcastEngine, SQLite persistence, RSS & HTTP API", () => {
  it("parses RSS 2.0 and Atom XML feeds safely with XSS stripped and Bangla preserved", () => {
    const sampleRss = `<?xml version="1.0" encoding="UTF-8"?>
      <rss version="2.0"><channel>
        <item><title><![CDATA[ঢাকায় <b>সরাসরি</b> <script>evil()</script> সম্প্রচার]]></title></item>
        <item><title>Breaking &amp; Live News &quot;easyOBS&quot;</title></item>
      </channel></rss>`;

    const items = parseRssOrAtomXml(sampleRss, "জাতীয় ডেস্ক", 10);
    expect(items).toHaveLength(2);
    expect(items[0]?.text).toBe("ঢাকায় সরাসরি evil() সম্প্রচার");
    expect(items[0]?.id).toContain("kawsar_easyobs_rss_");
    expect(items[1]?.text).toBe('Breaking & Live News "easyOBS"');
  });

  it("handles Preview -> On-Air -> Undo -> Panic and restores state after server restart", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "kawsar-easyobs-srv-"));
    try {
      const ctx1 = await createEasyObsServer({ dataDir: tmpDir, port: 0 });
      try {
        // Health check exposes kawsar identity
        const healthRes = await ctx1.app.inject({ method: "GET", url: "/api/v1/health" });
        expect(healthRes.statusCode).toBe(200);
        const health = healthRes.json();
        expect(health.meta.appName).toBe(EASYOBS_META.appName);
        expect(health.meta.authorId).toBe("kawsar");
        expect(health.schemaVersion).toBe(8);

        // Edit preview without mutating On-Air
        const initial = ctx1.engine.getState();
        const originalOnAirHeadline = initial.onAir.lowerThird.headline;

        const nextPreview = createDefaultNewsroomPayload();
        nextPreview.designId = "design-3";
        nextPreview.lowerThird.headline = "নতুন ব্রেকিং শিরোনাম — কাওসার স্টুডিও";

        const previewRes = await ctx1.app.inject({
          method: "PUT",
          url: "/api/v1/state/preview",
          payload: nextPreview
        });
        expect(previewRes.statusCode).toBe(200);
        expect(ctx1.engine.getState().preview.lowerThird.headline).toBe(
          "নতুন ব্রেকিং শিরোনাম — কাওসার স্টুডিও"
        );
        expect(ctx1.engine.getState().onAir.lowerThird.headline).toBe(
          originalOnAirHeadline
        );

        // Push Preview -> On-Air
        const pushRes = await ctx1.app.inject({
          method: "POST",
          url: "/api/v1/state/push-live"
        });
        expect(pushRes.statusCode).toBe(200);
        expect(ctx1.engine.getState().onAir.designId).toBe("design-3");
        expect(ctx1.engine.getState().onAir.lowerThird.headline).toBe(
          "নতুন ব্রেকিং শিরোনাম — কাওসার স্টুডিও"
        );
        expect(ctx1.engine.getState().undoDepth).toBe(1);

        // Trigger Emergency Panic (BRB slate) without losing On-Air work
        const panicRes = await ctx1.app.inject({
          method: "POST",
          url: "/api/v1/state/panic",
          payload: { panicMode: "brb_slate" }
        });
        expect(panicRes.statusCode).toBe(200);
        expect(ctx1.engine.getState().panicMode).toBe("brb_slate");

        // Clear Panic & Undo back to original On-Air headline
        await ctx1.app.inject({
          method: "POST",
          url: "/api/v1/state/panic",
          payload: { panicMode: "none" }
        });
        const undoRes = await ctx1.app.inject({
          method: "POST",
          url: "/api/v1/state/undo"
        });
        expect(undoRes.statusCode).toBe(200);
        expect(ctx1.engine.getState().onAir.lowerThird.headline).toBe(
          originalOnAirHeadline
        );

        // Push again so we can verify SQLite crash recovery on restart
        await ctx1.app.inject({ method: "POST", url: "/api/v1/state/push-live" });
      } finally {
        await ctx1.close();
      }

      // Restart fresh server instance on same SQLite directory
      const ctx2 = await createEasyObsServer({ dataDir: tmpDir, port: 0 });
      try {
        expect(ctx2.engine.getState().onAir.designId).toBe("design-3");
        expect(ctx2.engine.getState().onAir.lowerThird.headline).toBe(
          "নতুন ব্রেকিং শিরোনাম — কাওসার স্টুডিও"
        );
        expect(ctx2.engine.listAuditLogs(10).length).toBeGreaterThanOrEqual(4);
      } finally {
        await ctx2.close();
      }
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("validates asset uploads (accepts PNG, rejects .exe), QR endpoint, OBS Win/Linux bundles & XSS stripping", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "kawsar-easyobs-qa-"));
    const ctx = await createEasyObsServer({ dataDir: tmpDir, port: 0 });
    try {
      // 1. Network QR code endpoint
      const qrRes = await ctx.app.inject({ method: "GET", url: "/api/v1/network/qr" });
      expect(qrRes.statusCode).toBe(200);
      const qr = qrRes.json();
      expect(qr.qrDataUrl).toMatch(/^data:image\/png;base64,/);
      expect(qr.overlay16x9Url).toContain("/overlay/?aspect=16x9&mode=live");
      expect(qr.dockUrl).toContain("/?dock=1");

      // 2. OBS Export Bundle for Windows (CRLF .bat) and Linux (LF .sh)
      const winBundleRes = await ctx.app.inject({
        method: "GET",
        url: "/api/v1/obs/export-bundle?aspectRatio=16x9&fpsMode=60&targetOs=win32"
      });
      expect(winBundleRes.statusCode).toBe(200);
      expect(winBundleRes.json().bundle.installWindowsBat).toContain("\r\n");

      const linuxBundleRes = await ctx.app.inject({
        method: "GET",
        url: "/api/v1/obs/export-bundle?aspectRatio=9x16&fpsMode=30&targetOs=linux"
      });
      expect(linuxBundleRes.statusCode).toBe(200);
      expect(linuxBundleRes.json().bundle.installLinuxSh).toContain("com.obsproject.Studio");

      // 3. XSS injection defense on preview headline & ticker
      const xssPayload = createDefaultNewsroomPayload();
      xssPayload.lowerThird.headline = '<img src=x onerror=alert(1)>কাওসার লাইভ';
      xssPayload.branding.logoUrl = "javascript:alert(1)";
      const xssRes = await ctx.app.inject({
        method: "PUT",
        url: "/api/v1/state/preview",
        payload: xssPayload
      });
      expect(xssRes.statusCode).toBe(200);
      const sanitizedState = xssRes.json().state;
      expect(sanitizedState.preview.lowerThird.headline).toBe("কাওসার লাইভ");
      expect(sanitizedState.preview.branding.logoUrl).toBe("");

      // 4. Multipart Upload: valid PNG accepted & served; disallowed .exe rejected
      const boundary = "----KawsarEasyObsBoundary";
      const makeMultipart = (filename: string, contentType: string, content: Buffer) =>
        Buffer.concat([
          Buffer.from(
            `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: ${contentType}\r\n\r\n`
          ),
          content,
          Buffer.from(`\r\n--${boundary}--\r\n`)
        ]);

      const pngBytes = Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
        "base64"
      );
      const uploadOk = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/assets/upload?kind=logos",
        headers: { "content-type": `multipart/form-data; boundary=${boundary}` },
        payload: makeMultipart("kawsar_logo.png", "image/png", pngBytes)
      });
      expect(uploadOk.statusCode).toBe(200);
      const uploadedUrl = uploadOk.json().url as string;
      expect(uploadedUrl).toContain("/uploads/logos/kawsar_easyobs_asset_");

      // Uploaded asset is retrievable via static route
      const fetchUploaded = await ctx.app.inject({ method: "GET", url: uploadedUrl });
      expect(fetchUploaded.statusCode).toBe(200);

      // Malicious .exe upload must be blocked
      const uploadBlocked = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/assets/upload?kind=logos",
        headers: { "content-type": `multipart/form-data; boundary=${boundary}` },
        payload: makeMultipart("malware.exe", "application/octet-stream", Buffer.from("MZ"))
      });
      expect(uploadBlocked.statusCode).toBe(400);
    } finally {
      await ctx.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("verifies Phase 2 features: Multi-Brand, Theme Export/Import, Rundown, L-Band Proof-of-Play, Dynamic QR, Soundboard & RBAC Token Enforcement", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "kawsar-easyobs-p2-"));
    const ctx = await createEasyObsServer({ dataDir: tmpDir, port: 0 });
    try {
      // 1. Multi-Brand Switcher
      const createBrand = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/brands",
        payload: { name: "কাওসার স্পোর্টস টিভি" }
      });
      expect(createBrand.statusCode).toBe(200);
      const secondBrandId = createBrand.json().brand.id as string;
      expect(secondBrandId).toContain("kawsar_easyobs_brand_");

      const switchRes = await ctx.app.inject({
        method: "POST",
        url: `/api/v1/brands/${secondBrandId}/activate`
      });
      expect(switchRes.statusCode).toBe(200);
      expect(switchRes.json().state.brandName).toBe("কাওসার স্পোর্টস টিভি");

      // 2. Theme JSON Export & Import
      const themeExp = await ctx.app.inject({ method: "GET", url: "/api/v1/theme/export" });
      expect(themeExp.statusCode).toBe(200);
      const exported = themeExp.json().theme;
      expect(exported.author).toBe("kawsar");
      exported.designId = "design-6";
      const themeImp = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/theme/import",
        payload: exported
      });
      expect(themeImp.statusCode).toBe(200);
      expect(themeImp.json().state.preview.designId).toBe("design-6");

      // 3. Dynamic QR Overlay Auto-Generation + L-Band Proof-of-Play Tracking
      const p = createDefaultNewsroomPayload("কাওসার স্পোর্টস টিভি");
      p.qrOverlay.enabled = true;
      p.qrOverlay.url = "https://easyobs.kawsar.bd/live";
      p.ads.lband.enabled = true;
      p.ads.lband.label = "গ্রামীণ স্পন্সর L-Band";
      const qrPreview = await ctx.app.inject({
        method: "PUT",
        url: "/api/v1/state/preview",
        payload: p
      });
      expect(qrPreview.statusCode).toBe(200);
      expect(qrPreview.json().state.preview.qrOverlay.qrDataUrl).toMatch(
        /^data:image\/png;base64,/
      );

      // Push L-Band On-Air, then turn off to record Proof-of-Play impression
      await ctx.app.inject({ method: "POST", url: "/api/v1/state/push-live" });
      p.ads.lband.enabled = false;
      await ctx.app.inject({ method: "PUT", url: "/api/v1/state/preview", payload: p });
      await ctx.app.inject({ method: "POST", url: "/api/v1/state/push-live" });

      const proofRes = await ctx.app.inject({ method: "GET", url: "/api/v1/ads/proof-of-play" });
      expect(proofRes.statusCode).toBe(200);
      expect(proofRes.json().totalImpressions).toBeGreaterThanOrEqual(1);

      const csvRes = await ctx.app.inject({ method: "GET", url: "/api/v1/ads/proof-of-play.csv" });
      expect(csvRes.statusCode).toBe(200);
      expect(csvRes.body).toContain("lband");

      const htmlRes = await ctx.app.inject({ method: "GET", url: "/api/v1/ads/proof-of-play.html" });
      expect(htmlRes.statusCode).toBe(200);
      expect(htmlRes.body).toContain("Proof-of-Play");

      // 4. Rundown Playlist Next & Go Live
      const cueRes = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/rundown",
        payload: {
          title: "সংবাদ ১ — শিরোনাম",
          headline: "রানডাউন থেকে সরাসরি অন-এয়ার বুলেটিন",
          infoCardMode: "quote",
          infoCardQuote: "এটি একটি অটোমেটেড কোট কার্ড"
        }
      });
      expect(cueRes.statusCode).toBe(200);

      const nextLive = await ctx.app.inject({ method: "POST", url: "/api/v1/rundown/next-live" });
      expect(nextLive.statusCode).toBe(200);
      expect(nextLive.json().state.onAir.lowerThird.headline).toBe(
        "রানডাউন থেকে সরাসরি অন-এয়ার বুলেটিন"
      );
      expect(nextLive.json().state.onAir.infoCard.mode).toBe("quote");

      // 5. Soundboard Built-in SFX Clips
      const sfxList = await ctx.app.inject({ method: "GET", url: "/api/v1/soundboard" });
      expect(sfxList.statusCode).toBe(200);
      const clips = sfxList.json().clips as Array<{ id: string }>;
      expect(clips.length).toBeGreaterThanOrEqual(4);
      const sfxPlay = await ctx.app.inject({
        method: "POST",
        url: `/api/v1/soundboard/${clips[0]!.id}/play`
      });
      expect(sfxPlay.statusCode).toBe(200);

      // 6. RBAC Expiring Token Enforcement & Revocation
      const tokRes = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/security/tokens",
        payload: { label: "গ্রাফিক্স অপারেটর", role: "graphics", expiresInHours: 12 }
      });
      expect(tokRes.statusCode).toBe(200);
      const graphicsToken = tokRes.json().token.token as string;
      expect(graphicsToken).toContain("kawsar_tok_");

      // Graphics role CAN edit Preview, CANNOT push live (403)
      const allowedPreview = await ctx.app.inject({
        method: "PUT",
        url: "/api/v1/state/preview",
        headers: { [EASYOBS_META.authHeader]: graphicsToken },
        payload: p
      });
      expect(allowedPreview.statusCode).toBe(200);

      const forbiddenLive = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/state/push-live",
        headers: { [EASYOBS_META.authHeader]: graphicsToken }
      });
      expect(forbiddenLive.statusCode).toBe(403);

      // Revoking token immediately blocks even Preview (401)
      const revokeRes = await ctx.app.inject({
        method: "POST",
        url: `/api/v1/security/tokens/${graphicsToken}/revoke`
      });
      expect(revokeRes.statusCode).toBe(200);
      expect(revokeRes.json().revoked).toBe(true);

      const blockedAfterRevoke = await ctx.app.inject({
        method: "PUT",
        url: "/api/v1/state/preview",
        headers: { [EASYOBS_META.authHeader]: graphicsToken },
        payload: p
      });
      expect(blockedAfterRevoke.statusCode).toBe(401);

      // 7. Hardware Encoder Detection endpoint
      const encRes = await ctx.app.inject({ method: "GET", url: "/api/v1/obs/encoders" });
      expect(encRes.statusCode).toBe(200);
      expect(encRes.json().encoders.length).toBeGreaterThanOrEqual(4);
    } finally {
      await ctx.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("verifies Phase 3: Cricket/Football scoring math, Scorer QR RBAC, Points Table, Instant Replay & Social Comment Pin + Auto Poll", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "kawsar-easyobs-p3-"));
    const ctx = await createEasyObsServer({ dataDir: tmpDir, port: 0 });
    try {
      // 1. Remote Scorer QR issues scoped scorer token
      const qrRes = await ctx.app.inject({ method: "GET", url: "/api/v1/sports/scorer-qr" });
      expect(qrRes.statusCode).toBe(200);
      const { token: scorerToken, qrDataUrl } = qrRes.json() as {
        token: string;
        qrDataUrl: string;
      };
      expect(scorerToken).toContain("kawsar_tok_");
      expect(qrDataUrl).toMatch(/^data:image\/png;base64,/);

      // Scorer token CANNOT push news live (403), CAN score cricket balls (200)
      const forbiddenNews = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/state/push-live",
        headers: { [EASYOBS_META.authHeader]: scorerToken }
      });
      expect(forbiddenNews.statusCode).toBe(403);

      // 2. Cricket Ball Math (+6 stinger, wide doesn't increment balls, wicket resets partnership, undo)
      const beforeRuns = ctx.sports.getState().cricket.runs;
      const beforeBalls = ctx.sports.getState().cricket.balls;

      const sixRes = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/sports/cricket/ball",
        headers: { [EASYOBS_META.authHeader]: scorerToken },
        payload: { runs: 6 }
      });
      expect(sixRes.statusCode).toBe(200);
      const afterSix = sixRes.json().sports;
      expect(afterSix.cricket.runs).toBe(beforeRuns + 6);
      expect(afterSix.cricket.balls).toBe(beforeBalls + 1);
      expect(afterSix.stinger.type).toBe("six");

      const wideRes = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/sports/cricket/ball",
        headers: { [EASYOBS_META.authHeader]: scorerToken },
        payload: { runs: 0, extra: "wide" }
      });
      expect(wideRes.json().sports.cricket.runs).toBe(beforeRuns + 7);
      expect(wideRes.json().sports.cricket.balls).toBe(beforeBalls + 1); // legal balls unchanged

      const wktRes = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/sports/cricket/ball",
        headers: { [EASYOBS_META.authHeader]: scorerToken },
        payload: { runs: 0, wicket: true, newBatterName: "সাকিব আল হাসান" }
      });
      expect(wktRes.json().sports.cricket.partnershipRuns).toBe(0);
      expect(wktRes.json().sports.cricket.strikerName).toBe("সাকিব আল হাসান");
      expect(wktRes.json().sports.stinger.type).toBe("wicket");

      // Undo wicket cleanly
      const undoRes = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/sports/undo",
        headers: { [EASYOBS_META.authHeader]: scorerToken }
      });
      expect(undoRes.statusCode).toBe(200);
      expect(undoRes.json().sports.cricket.runs).toBe(beforeRuns + 7);

      // 3. Tournament Auto Points Table Update
      const ptsRes = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/sports/tournament/match-result",
        payload: {
          homeTeam: "ঢাকা টাইগার্স",
          awayTeam: "চট্টগ্রাম চ্যালেঞ্জার্স",
          winner: "home",
          homeNrrDelta: 0.4,
          awayNrrDelta: -0.4
        }
      });
      expect(ptsRes.statusCode).toBe(200);
      expect(ptsRes.json().sports.tournament.pointsTable[0].teamName).toBe("ঢাকা টাইগার্স");
      expect(ptsRes.json().sports.tournament.pointsTable[0].points).toBe(8);

      // 4. Instant Slow-Motion Replay Overlay Activation
      const rplRes = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/sports/replay",
        payload: { speedPercent: 50, durationSec: 5 }
      });
      expect(rplRes.statusCode).toBe(200);
      expect(rplRes.json().sports.replayBadgeActive).toBe(true);
      expect(rplRes.json().sports.replaySpeedLabel).toBe("0.5x");

      // 5. Social Live Comments + XSS Protection + Auto Poll Vote Deduplication + Pin/Unpin
      const votesBefore = ctx.social.getState().poll.options[0]!.votes;
      const c1 = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/social/comments/ingest",
        payload: {
          platform: "youtube",
          authorName: "কাওসার ফ্যান",
          message: "<script>x()</script> দারুণ ম্যাচ! #A"
        }
      });
      expect(c1.statusCode).toBe(200);
      const socialAfterC1 = c1.json().social;
      expect(socialAfterC1.comments[0].message).not.toContain("<script>");
      expect(socialAfterC1.poll.options[0].votes).toBe(votesBefore + 1);

      // Same author commenting #A again must NOT double-count poll vote
      const c2 = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/social/comments/ingest",
        payload: {
          platform: "youtube",
          authorName: "কাওসার ফ্যান",
          message: "আবারও #A!"
        }
      });
      expect(c2.json().social.poll.options[0].votes).toBe(votesBefore + 1);

      // Pin & Unpin On-Air
      const commentId = socialAfterC1.comments[0].id as string;
      const pinRes = await ctx.app.inject({
        method: "POST",
        url: `/api/v1/social/comments/${commentId}/pin`
      });
      expect(pinRes.statusCode).toBe(200);
      expect(pinRes.json().social.pinnedComment.id).toBe(commentId);

      const unpinRes = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/social/comments/unpin"
      });
      expect(unpinRes.json().social.pinnedComment).toBeNull();
    } finally {
      await ctx.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("verifies Phase 4: WebRTC Guest Room, Green Room -> On-Stage, Backstage Chat, 8-Cam Switcher, STUN/TURN, ISO Upload & Guest RBAC", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "kawsar-easyobs-p4-"));
    const ctx = await createEasyObsServer({ dataDir: tmpDir, port: 0 });
    try {
      // 1. Invite QR generates scoped guest token & QR data URLs
      const invRes = await ctx.app.inject({
        method: "GET",
        url: "/api/v1/studio/invite-qr?slot=3"
      });
      expect(invRes.statusCode).toBe(200);
      const inv = invRes.json() as {
        token: string;
        guestQrDataUrl: string;
        camQrDataUrl: string;
        camSlot: number;
      };
      expect(inv.token).toContain("kawsar_tok_");
      expect(inv.guestQrDataUrl).toMatch(/^data:image\/png;base64,/);
      expect(inv.camQrDataUrl).toMatch(/^data:image\/png;base64,/);
      expect(inv.camSlot).toBe(3);

      // 2. Guest RBAC: can join green room & chat, CANNOT change room layout or push news live
      const joinRes = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/studio/participants",
        headers: { [EASYOBS_META.authHeader]: inv.token },
        payload: {
          name: "অতিথি নাজমুল",
          roleTitle: "অর্থনীতিবিদ",
          location: "সিলেট",
          kind: "guest"
        }
      });
      expect(joinRes.statusCode).toBe(200);
      const guestPeerId = joinRes.json().participant.peerId as string;
      expect(joinRes.json().participant.stageStatus).toBe("green_room");

      const forbiddenLayout = await ctx.app.inject({
        method: "PUT",
        url: "/api/v1/studio/room/config",
        headers: { [EASYOBS_META.authHeader]: inv.token },
        payload: { layout: "grid" }
      });
      expect(forbiddenLayout.statusCode).toBe(403);

      // 3. Producer brings guest on-stage, switches layout & configures TURN server
      const onStageRes = await ctx.app.inject({
        method: "PATCH",
        url: `/api/v1/studio/participants/${guestPeerId}`,
        payload: { stageStatus: "on_stage", speaking: true }
      });
      expect(onStageRes.statusCode).toBe(200);

      const cfgRes = await ctx.app.inject({
        method: "PUT",
        url: "/api/v1/studio/room/config",
        payload: {
          layout: "main_plus_side",
          activeProgramCameraSlot: 3,
          webrtcConfig: {
            iceServers: [
              { urls: "stun:stun.l.google.com:19302", username: "", credential: "" },
              { urls: "turn:coturn.kawsar.bd:3478", username: "kawsar", credential: "secret" }
            ],
            mixMinusEnabled: true
          }
        }
      });
      expect(cfgRes.statusCode).toBe(200);
      expect(cfgRes.json().room.layout).toBe("main_plus_side");
      expect(cfgRes.json().room.activeProgramCameraSlot).toBe(3);
      expect(cfgRes.json().room.webrtcConfig.iceServers).toHaveLength(2);

      // 4. Register Mobile Camera Slot #3 with 150ms A/V sync delay
      const camRes = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/studio/participants",
        headers: { [EASYOBS_META.authHeader]: inv.token },
        payload: {
          name: "মোবাইল ক্যাম #৩",
          kind: "camera",
          cameraSlot: 3
        }
      });
      expect(camRes.statusCode).toBe(200);
      const camPeerId = camRes.json().participant.peerId as string;
      const syncPatch = await ctx.app.inject({
        method: "PATCH",
        url: `/api/v1/studio/participants/${camPeerId}`,
        payload: { syncDelayMs: 150 }
      });
      expect(syncPatch.statusCode).toBe(200);

      // 5. Backstage Producer Private Chat / IFB
      const chatRes = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/studio/chat",
        payload: {
          sender: "প্রডিউসার",
          targetPeerId: guestPeerId,
          text: "১০ সেকেন্ড পর আপনাকে লাইভে নিচ্ছি"
        }
      });
      expect(chatRes.statusCode).toBe(200);
      expect(chatRes.json().room.backstageChat.length).toBeGreaterThanOrEqual(2);

      // 6. ISO Multi-Track Recording Upload
      const boundary = "----KawsarIsoBoundary";
      const body = Buffer.concat([
        Buffer.from(
          `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="guest_track.webm"\r\nContent-Type: video/webm\r\n\r\n`
        ),
        Buffer.from("WEBM_MOCK_ISO_TRACK_BYTES"),
        Buffer.from(`\r\n--${boundary}--\r\n`)
      ]);
      const isoRes = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/studio/iso-upload?peerName=অতিথি+নাজমুল",
        headers: {
          [EASYOBS_META.authHeader]: inv.token,
          "content-type": `multipart/form-data; boundary=${boundary}`
        },
        payload: body
      });
      expect(isoRes.statusCode).toBe(200);
      expect(isoRes.json().url).toContain("/uploads/iso/kawsar_easyobs_asset_");
      expect(isoRes.json().room.isoRecordings).toHaveLength(1);
    } finally {
      await ctx.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("verifies Phase 5: AI Live Captions, Teleprompter, FFmpeg 9:16 Reels Clip Maker, Multi-RTMP Masked Keys & SRT Fallback Slate", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "kawsar-easyobs-p5-"));
    const ctx = await createEasyObsServer({ dataDir: tmpDir, port: 0 });
    try {
      // 1. Live Auto Captions enable + XSS-safe push + history + clear
      const capCfg = await ctx.app.inject({
        method: "PUT",
        url: "/api/v1/captions/config",
        payload: { enabled: true, language: "bn-BD", fontSizePx: 36 }
      });
      expect(capCfg.statusCode).toBe(200);
      expect(capCfg.json().production.captions.enabled).toBe(true);

      const capPush = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/captions/push",
        payload: { text: "<script>bad()</script>শুভ সন্ধ্যা কাওসার টিভি দর্শক", isFinal: true }
      });
      expect(capPush.statusCode).toBe(200);
      const afterCap = capPush.json().production.captions;
      expect(afterCap.currentText).not.toContain("<script>");
      expect(afterCap.currentText).toContain("শুভ সন্ধ্যা");
      expect(afterCap.history.length).toBeGreaterThanOrEqual(1);

      const capClear = await ctx.app.inject({ method: "POST", url: "/api/v1/captions/clear" });
      expect(capClear.statusCode).toBe(200);
      expect(capClear.json().production.captions.currentText).toBe("");

      // 2. Mirrored Teleprompter sync
      const tpRes = await ctx.app.inject({
        method: "PUT",
        url: "/api/v1/teleprompter",
        payload: {
          script: "প্রথম সংবাদ: ঢাকায় শুরু হলো ডিজিটাল সম্প্রচার সম্মেলন।",
          mirrorHorizontal: true,
          speedPxPerSec: 65,
          fontSizePx: 64
        }
      });
      expect(tpRes.statusCode).toBe(200);
      expect(tpRes.json().production.teleprompter.mirrorHorizontal).toBe(true);
      expect(tpRes.json().production.teleprompter.speedPxPerSec).toBe(65);

      // 3. 1-Click 9:16 Vertical Reels Clip Maker via real FFmpeg pipeline
      const clipRes = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/clips/bookmark",
        payload: {
          label: "ব্রেকিং হাইলাইট রিলস",
          durationSec: 5,
          cropMode: "center_crop",
          autoRenderNow: true
        }
      });
      expect(clipRes.statusCode).toBe(200);
      const bookmark = clipRes.json().bookmark as {
        id: string;
        status: string;
        outputUrl: string;
      };
      expect(bookmark.status).toBe("ready");
      expect(bookmark.outputUrl).toMatch(/^\/uploads\/clips\/kawsar_easyobs_clip_.*_reel_9x16\.mp4$/);

      // Generated MP4 is immediately downloadable over HTTP
      const mp4Fetch = await ctx.app.inject({ method: "GET", url: bookmark.outputUrl });
      expect(mp4Fetch.statusCode).toBe(200);
      expect(mp4Fetch.rawPayload.length).toBeGreaterThan(5000);

      // 4. Multi-RTMP Destination with masked stream key & Clean/Dirty mode
      const rtmpRes = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/streaming/destinations",
        payload: {
          name: "Facebook Page Main",
          platform: "facebook",
          rtmpUrl: "rtmps://live-api-s.facebook.com:443/rtmp/",
          streamKey: "FB-SECRET-KEY-987654",
          enabled: true
        }
      });
      expect(rtmpRes.statusCode).toBe(200);
      const dests = rtmpRes.json().production.rtmpDestinations as Array<{
        name: string;
        streamKeyMasked: string;
      }>;
      const added = dests.find((d) => d.name === "Facebook Page Main");
      expect(added).toBeDefined();
      expect(added?.streamKeyMasked).not.toContain("SECRET");
      expect(added?.streamKeyMasked).toContain("••••••");

      const recModeRes = await ctx.app.inject({
        method: "PUT",
        url: "/api/v1/streaming/recording-mode",
        payload: { mode: "clean_and_dirty" }
      });
      expect(recModeRes.statusCode).toBe(200);
      expect(recModeRes.json().production.cleanDirtyRecordingMode).toBe("clean_and_dirty");

      // 5. SRT Field Signal Drop triggers Automatic Fallback Slate & Recovery clears it
      const srtDrop = await ctx.app.inject({
        method: "PUT",
        url: "/api/v1/streaming/srt",
        payload: { enabled: true, signalStatus: "reconnecting" }
      });
      expect(srtDrop.statusCode).toBe(200);
      expect(srtDrop.json().production.srt.fallbackSlateActive).toBe(true);

      const srtRecover = await ctx.app.inject({
        method: "PUT",
        url: "/api/v1/streaming/srt",
        payload: { signalStatus: "connected" }
      });
      expect(srtRecover.statusCode).toBe(200);
      expect(srtRecover.json().production.srt.fallbackSlateActive).toBe(false);
    } finally {
      await ctx.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }, 25_000);

  it("verifies Phase 6: Performance FPS Mode, Safe Idle Auto-Updater Live Lock, Redacted Diagnostic ZIP & Watchdog Crash Recovery", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "kawsar-easyobs-p6-"));
    const ctx = await createEasyObsServer({ dataDir: tmpDir, port: 0 });
    try {
      // 1. Live System Health & FPS Budget Mode Toggle (60fps GPU <-> 30fps Lite)
      const healthRes = await ctx.app.inject({ method: "GET", url: "/api/v1/system/health" });
      expect(healthRes.statusCode).toBe(200);
      const health = healthRes.json();
      expect(health.system.version).toBe(EASYOBS_META.version);
      expect(health.system.authorId).toBe("kawsar");
      expect(health.system.processMemory.rssMb).toBeGreaterThan(0);

      const liteRes = await ctx.app.inject({
        method: "PUT",
        url: "/api/v1/system/fps-mode",
        payload: { fpsMode: 30 }
      });
      expect(liteRes.statusCode).toBe(200);
      expect(liteRes.json().system.performanceProfile).toBe("lite_30fps");
      expect(ctx.engine.getState().onAir.fpsMode).toBe(30);

      // 2. Safe Idle Auto-Updater strictly blocks when Live Lock is active (409) and allows when idle (200)
      const checkRes = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/system/update/check",
        payload: { overrideManifest: { version: "9.9.0", notes: "Test upgrade" } }
      });
      expect(checkRes.statusCode).toBe(200);
      expect(checkRes.json().updateStatus.updateAvailable).toBe(true);

      await ctx.app.inject({
        method: "POST",
        url: "/api/v1/system/update/simulate-live-lock",
        payload: { active: true }
      });

      const blockedRes = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/system/update/apply"
      });
      expect(blockedRes.statusCode).toBe(409);
      expect(blockedRes.json().blockedByLive).toBe(true);
      expect(blockedRes.json().status.deferredUntilIdle).toBe(true);

      await ctx.app.inject({
        method: "POST",
        url: "/api/v1/system/update/simulate-live-lock",
        payload: { active: false }
      });

      const allowedRes = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/system/update/apply"
      });
      expect(allowedRes.statusCode).toBe(200);
      expect(allowedRes.json().allowed).toBe(true);

      // 3. 1-Click Diagnostic Support Bundle ZIP — valid PKZIP + ZERO leaked tokens/stream keys
      const rawSecretKey = "ULTRA_SECRET_FB_KEY_999888";
      await ctx.app.inject({
        method: "POST",
        url: "/api/v1/streaming/destinations",
        payload: {
          name: "Secret Stream",
          platform: "facebook",
          rtmpUrl: "rtmps://live-api-s.facebook.com:443/rtmp/",
          streamKey: rawSecretKey,
          enabled: true
        }
      });
      const tokCreate = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/security/tokens",
        payload: { label: "Test Op", role: "producer", expiresInHours: 4 }
      });
      const rawToken = tokCreate.json().token.token as string;
      ctx.engine.recordExternalAudit(
        "kawsar",
        "test:secret_leak_guard",
        `token=${rawToken} streamKey=${rawSecretKey}`
      );

      const zipRes = await ctx.app.inject({
        method: "GET",
        url: "/api/v1/system/diagnostics.zip"
      });
      expect(zipRes.statusCode).toBe(200);
      expect(zipRes.headers["content-type"]).toContain("application/zip");
      const zipBuf = zipRes.rawPayload;
      // PKZIP local header signature PK\x03\x04
      expect(zipBuf.readUInt32LE(0)).toBe(0x04034b50);

      // Parse & inflate every file inside the ZIP archive
      const extractedFiles = new Map<string, string>();
      let cursor = 0;
      while (cursor + 30 <= zipBuf.length && zipBuf.readUInt32LE(cursor) === 0x04034b50) {
        const compSize = zipBuf.readUInt32LE(cursor + 18);
        const nameLen = zipBuf.readUInt16LE(cursor + 26);
        const extraLen = zipBuf.readUInt16LE(cursor + 28);
        const name = zipBuf.subarray(cursor + 30, cursor + 30 + nameLen).toString("utf8");
        const dataStart = cursor + 30 + nameLen + extraLen;
        const raw = zlib.inflateRawSync(zipBuf.subarray(dataStart, dataStart + compSize));
        extractedFiles.set(name, raw.toString("utf8"));
        cursor = dataStart + compSize;
      }

      expect(extractedFiles.has("README.txt")).toBe(true);
      expect(extractedFiles.has("system_info.json")).toBe(true);
      expect(extractedFiles.has("config_summary.json")).toBe(true);
      expect(extractedFiles.has("audit_logs.json")).toBe(true);

      const combinedText = Array.from(extractedFiles.values()).join("\n");
      expect(combinedText).not.toContain(rawSecretKey);
      expect(combinedText).not.toContain(rawToken);
      expect(combinedText).toContain("[REDACTED_KAWSAR_EASYOBS]");

      // 4. Watchdog Supervisor automatically restarts a crashing process & logs recovery
      const wd = new WatchdogSupervisor({
        command: process.execPath,
        args: ["-e", "process.exit(1)"],
        dataDir: tmpDir,
        port: 0,
        healthIntervalMs: 60_000,
        backoffBaseMs: 80,
        maxBackoffMs: 150
      });
      wd.start();
      await new Promise((r) => setTimeout(r, 420));
      wd.stop();
      expect(wd.getRestartCount()).toBeGreaterThanOrEqual(1);
      const wdLog = fs.readFileSync(path.join(tmpDir, "watchdog_events.jsonl"), "utf8");
      expect(wdLog).toContain("watchdog:restart");
    } finally {
      await ctx.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("verifies Phase 7: Multi-Platform Connect (9 Platforms), Dual-Canvas Go-Live, Bangla Auto-Moderation, Cross-Reply & Donation Alerts", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "kawsar-easyobs-p7-"));
    const ctx = await createEasyObsServer({ dataDir: tmpDir, port: 0 });
    try {
      // 1. Add Facebook (16:9) & TikTok (9:16) with secret keys (must be masked in state)
      const fbAdd = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/multiplatform/accounts",
        payload: {
          platform: "facebook",
          label: "কাওসার নিউজ পেজ",
          channelHandle: "@kawsarnews",
          streamKey: "FB_TOP_SECRET_KEY_12345",
          apiToken: "EAAB_SECRET_OAUTH_TOKEN",
          canvas: "16x9",
          enabledForGoLive: true
        }
      });
      expect(fbAdd.statusCode).toBe(200);
      expect(fbAdd.json().account.hasStreamKey).toBe(true);
      expect(fbAdd.json().account.streamKeyMasked).not.toContain("SECRET");
      expect(fbAdd.json().account.hasApiToken).toBe(true);

      const ttAdd = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/multiplatform/accounts",
        payload: {
          platform: "tiktok",
          label: "TikTok Vertical",
          streamKey: "TT_SECRET_KEY_888999",
          canvas: "9x16",
          enabledForGoLive: true
        }
      });
      expect(ttAdd.statusCode).toBe(200);

      // 2. Simultaneous Dual-Canvas Go-Live (Dry-Run mode verifies both 16x9 & 9x16 canvases active)
      const goLive = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/multiplatform/go-live",
        payload: { simulateOnly: true }
      });
      expect(goLive.statusCode).toBe(200);
      expect(goLive.json().startedCount).toBe(2);
      expect(goLive.json().canvasesActive).toEqual(["16x9", "9x16"]);
      expect(goLive.json().multiplatform.broadcast.liveActive).toBe(true);

      const stopLive = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/multiplatform/stop-live"
      });
      expect(stopLive.statusCode).toBe(200);
      expect(stopLive.json().multiplatform.broadcast.liveActive).toBe(false);

      // 3. Bangla + English Auto-Moderation: clean comment passes, Bangla profanity & URL quarantined
      const cleanChat = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/multiplatform/chat/ingest",
        payload: {
          platform: "youtube",
          authorName: "তানভীর আহমেদ",
          message: "চমৎকার সংবাদ বিশ্লেষণ!"
        }
      });
      expect(cleanChat.statusCode).toBe(200);
      expect(cleanChat.json().quarantined).toBe(false);
      const cleanMsgId = cleanChat.json().message.id as string;

      const spamUrlChat = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/multiplatform/chat/ingest",
        payload: {
          platform: "facebook",
          authorName: "SpamBot",
          message: "Click free prize https://phishing.xyz/win এখনই!"
        }
      });
      expect(spamUrlChat.json().quarantined).toBe(true);

      const banglaBlockedChat = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/multiplatform/chat/ingest",
        payload: {
          platform: "tiktok",
          authorName: "TrollUser",
          message: "অনলাইন জুয়া খেলুন!"
        }
      });
      expect(banglaBlockedChat.json().quarantined).toBe(true);
      const qId = banglaBlockedChat.json().message.id as string;

      // Ban troll author from quarantine
      const banRes = await ctx.app.inject({
        method: "POST",
        url: `/api/v1/multiplatform/quarantine/${qId}/resolve`,
        payload: { action: "ban_author" }
      });
      expect(banRes.statusCode).toBe(200);
      expect(banRes.json().multiplatform.moderation.blockedAuthors).toContain("TrollUser");

      // Pin clean multi-platform comment directly On-Air via Social overlay bridge
      const pinRes = await ctx.app.inject({
        method: "POST",
        url: `/api/v1/multiplatform/chat/${cleanMsgId}/pin-on-air`
      });
      expect(pinRes.statusCode).toBe(200);
      expect(pinRes.json().social.pinnedComment.message).toBe("চমৎকার সংবাদ বিশ্লেষণ!");

      // Cross-Post Reply
      const replyRes = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/multiplatform/chat/reply",
        payload: { text: "সবাইকে ধন্যবাদ! সাবস্ক্রাইব করুন।" }
      });
      expect(replyRes.statusCode).toBe(200);
      expect(replyRes.json().multiplatform.crossPostHistory.length).toBeGreaterThanOrEqual(1);

      // 4. SuperChat / bKash Donation Alert On-Air + Dismiss
      const alertRes = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/multiplatform/alerts/trigger",
        payload: {
          kind: "bkash_donation",
          senderName: "মাহমুদ হাসান",
          amountDisplay: "৳১,০০০",
          amountNumeric: 1000,
          message: "স্বাধীন সাংবাদিকতার পাশে আছি!"
        }
      });
      expect(alertRes.statusCode).toBe(200);
      expect(alertRes.json().triggered).toBe(true);
      expect(alertRes.json().multiplatform.activeAlert.amountDisplay).toBe("৳১,০০০");

      const dismissRes = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/multiplatform/alerts/dismiss"
      });
      expect(dismissRes.json().multiplatform.activeAlert).toBeNull();
    } finally {
      await ctx.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("verifies Phase 8: AI Auto-Director, News Script/SEO Apply, Bilingual Subtitles, Burned-In Bangla Viral Reel, MoJo Bot Approve & Tunnel", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "kawsar-easyobs-p8-"));
    const ctx = await createEasyObsServer({ dataDir: tmpDir, port: 0 });
    try {
      // 1. AI Auto-Director enables and switches guest spotlight on speaker event
      await ctx.app.inject({
        method: "PUT",
        url: "/api/v1/aidirector/director",
        payload: { enabled: true, cooldownSeconds: 2, switchGuestSpotlight: true }
      });
      const dirSw = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/aidirector/director/simulate-speaker",
        payload: { peerId: "peer_guest_9", peerName: "অতিথি সায়েম", forceNow: true }
      });
      expect(dirSw.statusCode).toBe(200);
      expect(dirSw.json().switched).toBe(true);
      expect(ctx.studioRoom.getRoom().spotlightPeerId).toBe("peer_guest_9");

      // 2. AI News Script, Ticker & SEO Generator + 1-Click Apply to Preview & Teleprompter
      const genRes = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/aidirector/news/generate",
        payload: {
          rawText:
            "ঢাকায় আজ শুরু হলো ডিজিটাল মিডিয়া সম্মেলন। দেশের ৬৪ জেলা থেকে সংবাদকর্মীরা যোগ দিয়েছেন। লাইভ ব্রডকাস্ট আরও সহজ করতে নতুন প্রযুক্তি প্রদর্শিত হচ্ছে।"
        }
      });
      expect(genRes.statusCode).toBe(200);
      expect(genRes.json().aidirector.newsDraft.headline).toContain("ডিজিটাল মিডিয়া সম্মেলন");
      expect(genRes.json().aidirector.newsDraft.tickers.length).toBeGreaterThanOrEqual(3);

      const applyRes = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/aidirector/news/apply"
      });
      expect(applyRes.statusCode).toBe(200);
      expect(applyRes.json().state.preview.lowerThird.headline).toContain("ডিজিটাল মিডিয়া সম্মেলন");
      expect(applyRes.json().production.teleprompter.script).toContain("[অ্যাঙ্কর ওপেনিং]");

      // 3. Bilingual Bangla -> English Live Subtitle Push
      const biRes = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/aidirector/whisper/bilingual-push",
        payload: { text: "ব্রেকিং নিউজ: ঢাকা থেকে সরাসরি সম্প্রচার" }
      });
      expect(biRes.statusCode).toBe(200);
      expect(biRes.json().translated).toContain("Breaking News");
      expect(biRes.json().translated).toContain("Dhaka");

      // 4. Burned-In Bangla Captioned 9:16 Viral Reel via real FFmpeg ASS filter
      const reelRes = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/aidirector/viral-reel",
        payload: {
          captionText: "ছক্কা! দুর্দান্ত ব্যাটিং — কাওসার স্টুডিও",
          durationSec: 2,
          autoRender: true
        }
      });
      expect(reelRes.statusCode).toBe(200);
      expect(reelRes.json().event.status).toBe("ready");
      expect(reelRes.json().event.clipUrl).toMatch(/^\/uploads\/clips\/kawsar_easyobs_viral_.*_captioned_9x16\.mp4$/);
      const mp4Check = await ctx.app.inject({ method: "GET", url: reelRes.json().event.clipUrl });
      expect(mp4Check.statusCode).toBe(200);
      expect(mp4Check.rawPayload.length).toBeGreaterThan(5000);

      // 5. Telegram / WhatsApp MoJo Reporter Ingest -> 1-Click Approve & Go Live
      const subRes = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/mojo/webhook",
        payload: {
          source: "whatsapp",
          reporterName: "রিপোর্টার রানা",
          location: "সিলেট",
          text: "সিলেট বিমানবন্দরে নতুন আন্তর্জাতিক টার্মিনাল উদ্বোধন হয়েছে।"
        }
      });
      expect(subRes.statusCode).toBe(200);
      const subId = subRes.json().submission.id as string;

      const appMojo = await ctx.app.inject({
        method: "POST",
        url: `/api/v1/mojo/submissions/${subId}/approve`,
        payload: { target: "lower_third", pushLiveNow: true }
      });
      expect(appMojo.statusCode).toBe(200);
      expect(appMojo.json().state.onAir.lowerThird.headline).toContain("সিলেট বিমানবন্দরে");
      expect(appMojo.json().state.onAir.lowerThird.reporterName).toBe("রিপোর্টার রানা");

      // 6. Tunnel status query works cleanly without error
      const aiGet = await ctx.app.inject({ method: "GET", url: "/api/v1/aidirector" });
      expect(aiGet.statusCode).toBe(200);
      expect(typeof aiGet.json().aidirector.tunnel.cloudflaredInstalled).toBe("boolean");
    } finally {
      await ctx.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }, 25_000);

  it("verifies Phase 9 (v2.0.0): Election Tally, 64-District Prayer/Weather, CSV Sync, WebM Alpha Stinger, 24/7 Playout, MIDI/Hardware Trigger & Full Backup ZIP", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "kawsar-easyobs-p9-"));
    const ctx = await createEasyObsServer({ dataDir: tmpDir, port: 0 });
    try {
      // 1. All 64 Bangladesh districts registered + Election seat update
      const getTv = await ctx.app.inject({ method: "GET", url: "/api/v1/tvdata" });
      expect(getTv.statusCode).toBe(200);
      expect(getTv.json().districts).toHaveLength(64);

      const firstPartyId = getTv.json().tvdata.dataOverlay.parties[0].id as string;
      const beforeSeats = getTv.json().tvdata.dataOverlay.parties[0].seats as number;
      const seatRes = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/tvdata/election/seat",
        payload: { partyId: firstPartyId, deltaSeats: 3 }
      });
      expect(seatRes.statusCode).toBe(200);
      expect(seatRes.json().tvdata.dataOverlay.parties[0].seats).toBe(beforeSeats + 3);

      // 2. Offline 64-district Prayer/Sahri/Iftar calculation (Sylhet)
      const prayerRes = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/tvdata/weather-prayer/sync",
        payload: { districtId: "sylhet", showPrayerBadgeOnAir: true, fetchLiveWeather: false }
      });
      expect(prayerRes.statusCode).toBe(200);
      expect(prayerRes.json().tvdata.weatherPrayer.districtNameBn).toBe("সিলেট");
      expect(prayerRes.json().tvdata.weatherPrayer.prayer.iftarTime).toMatch(/^[০-৯]{2}:[০-৯]{2}$/);

      // 3. Google Sheets / CSV Live Sync into Election & Ticker
      const csvElection = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/tvdata/sheets/sync",
        payload: {
          target: "election",
          csvText: "name,seats,leading,voteShare,color\nকাওসার ফ্রন্ট,180,10,55.0,#16a34a\nপ্রতিদ্বন্দ্বী দল,90,5,32.0,#2563eb"
        }
      });
      expect(csvElection.statusCode).toBe(200);
      expect(csvElection.json().rowsSynced).toBe(2);
      expect(csvElection.json().tvdata.dataOverlay.parties[0].name).toBe("কাওসার ফ্রন্ট");

      const csvTicker = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/tvdata/sheets/sync",
        payload: {
          target: "ticker",
          csvText: "headline,source\nগুগল শিট থেকে সরাসরি ব্রেকিং আপডেট,Sheet Desk"
        }
      });
      expect(csvTicker.statusCode).toBe(200);
      expect(csvTicker.json().state.preview.ticker.items[0].text).toContain("গুগল শিট থেকে");

      // 4. Custom Branded Logo Stinger Generator (real FFmpeg VP9 Alpha .webm)
      const stingerRes = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/tvdata/stingers/generate",
        payload: { channelName: "easyOBS নিউজ ২৪", primaryColor: "#b91c1c", accentColor: "#facc15" }
      });
      expect(stingerRes.statusCode).toBe(200);
      const stUrl = stingerRes.json().stinger.url as string;
      expect(stUrl).toMatch(/^\/uploads\/stingers\/kawsar_easyobs_stinger_.*\.webm$/);
      const webmFetch = await ctx.app.inject({ method: "GET", url: stUrl });
      expect(webmFetch.statusCode).toBe(200);
      expect(webmFetch.rawPayload.length).toBeGreaterThan(2000);

      // 5. 24/7 Virtual TV Channel Playout start -> next -> stop
      const startPl = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/tvdata/playout/control",
        payload: { action: "start" }
      });
      expect(startPl.json().tvdata.playout.running).toBe(true);
      const nextPl = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/tvdata/playout/control",
        payload: { action: "next" }
      });
      expect(nextPl.json().tvdata.playout.currentIndex).toBe(1);
      await ctx.app.inject({
        method: "POST",
        url: "/api/v1/tvdata/playout/control",
        payload: { action: "stop" }
      });

      // 6. MIDI / Stream Deck Hardware Action Trigger (cam_3)
      const hwRes = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/hardware/trigger/cam_3"
      });
      expect(hwRes.statusCode).toBe(200);
      expect(hwRes.json().room.activeProgramCameraSlot).toBe(3);

      // 7. 1-Click Full Studio Snapshot Backup ZIP + Verify Restore Integrity
      const backupRes = await ctx.app.inject({ method: "GET", url: "/api/v1/backup/full.zip" });
      expect(backupRes.statusCode).toBe(200);
      expect(backupRes.headers["content-type"]).toContain("application/zip");
      const verify = ctx.tvData.verifyBackupZip(backupRes.rawPayload);
      expect(verify.valid).toBe(true);
      expect(verify.hasSqliteDb).toBe(true);
      expect(verify.manifest?.["version"]).toBe("2.0.0");

      // 8. Cross-Platform Dependency Health Checker & Safe Allowlisted 1-Click Installer
      const depsRes = await ctx.app.inject({ method: "GET", url: "/api/v1/system/dependencies" });
      expect(depsRes.statusCode).toBe(200);
      const depReport = depsRes.json() as {
        summary: { total: number; installedCount: number };
        dependencies: Array<{ id: string; installed: boolean }>;
      };
      expect(depReport.summary.total).toBe(6);
      expect(depReport.dependencies.find((d) => d.id === "node")?.installed).toBe(true);
      expect(depReport.dependencies.find((d) => d.id === "ffmpeg")?.installed).toBe(true);

      // Unknown dependency ID strictly rejected (400)
      const badDep = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/system/dependencies/rm_rf_evil/install",
        payload: { dryRun: true }
      });
      expect(badDep.statusCode).toBe(400);

      // Dry-run install on allowlisted dependency returns structured status cleanly
      const dryDep = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/system/dependencies/tailscale/install",
        payload: { dryRun: true }
      });
      expect(dryDep.statusCode).toBe(200);
      expect(["installed", "manual_required"]).toContain(dryDep.json().status);
    } finally {
      await ctx.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }, 25_000);
});
