import { describe, expect, it } from "vitest";
import {
  EASYOBS_META,
  OBS_SOURCE_IDS,
  createDefaultNewsroomPayload,
  redactSecrets,
  sanitizeFilename,
  sanitizeText,
  sanitizeUrl
} from "../index.js";
import {
  getEasyObsDataDir,
  getObsConfigCandidates,
  getRecommendedEncoders
} from "../node.js";

describe("@kawsar/shared — identity, sanitization & Win/Linux adapters", () => {
  it("exposes kawsar easyOBS namespace constants", () => {
    expect(EASYOBS_META.appName).toBe("easyOBS");
    expect(EASYOBS_META.appId).toBe("bd.kawsar.easyobs");
    expect(EASYOBS_META.authorId).toBe("kawsar");
    expect(OBS_SOURCE_IDS.overlay16x9).toBe("kawsar_easyobs_overlay_16x9");
  });

  it("strips XSS HTML tags while preserving Bengali conjuncts and ZWJ/ZWNJ", () => {
    const banglaWithXss =
      '<script>alert(1)</script>র\u200D্যাব ও ঢাকা <b>সরাসরি</b> খবর';
    const result = sanitizeText(banglaWithXss);
    expect(result).toBe("alert(1)র\u200D্যাব ও ঢাকা সরাসরি খবর");
    expect(result).not.toContain("<script>");
    expect(result).toContain("\u200D"); // ZWJ preserved for র‍্যাব
  });

  it("blocks dangerous URL protocols while permitting safe http/https and local uploads", () => {
    expect(sanitizeUrl("javascript:alert(1)")).toBe("");
    expect(sanitizeUrl("data:text/html,<script>x</script>")).toBe("");
    expect(sanitizeUrl("/uploads/../../../etc/passwd")).toBe("");
    expect(sanitizeUrl("/uploads/kawsar_logo.png")).toBe("/uploads/kawsar_logo.png");
    expect(sanitizeUrl("https://example.com/feed.xml")).toBe("https://example.com/feed.xml");
  });

  it("sanitizes filenames safely across Windows and Linux", () => {
    expect(sanitizeFilename("..\\..\\evil:file?.png")).toBe("evil_file_.png");
  });

  it("redacts RTMP stream keys and auth tokens for diagnostic exports", () => {
    const raw =
      'rtmps://live-api-s.facebook.com:443/rtmp/FB-12345-secret-key password="mySecret123" x-kawsar-easyobs-token: tok_abc999';
    const clean = redactSecrets(raw);
    expect(clean).not.toContain("FB-12345-secret-key");
    expect(clean).not.toContain("mySecret123");
    expect(clean).not.toContain("tok_abc999");
    expect(clean).toContain("REDACTED_KAWSAR_EASYOBS");
  });

  it("resolves Windows and Linux data & OBS config directories cleanly", () => {
    const winData = getEasyObsDataDir({
      platform: "win32",
      env: { LOCALAPPDATA: "C:\\Users\\Kawsar\\AppData\\Local" },
      homeDir: "C:\\Users\\Kawsar"
    });
    expect(winData).toBe("C:\\Users\\Kawsar\\AppData\\Local\\kawsar-easyobs");

    const winObs = getObsConfigCandidates({
      platform: "win32",
      env: { APPDATA: "C:\\Users\\Kawsar\\AppData\\Roaming" },
      homeDir: "C:\\Users\\Kawsar"
    });
    expect(winObs[0]?.profilesDir).toBe(
      "C:\\Users\\Kawsar\\AppData\\Roaming\\obs-studio\\basic\\profiles"
    );

    const linuxObs = getObsConfigCandidates({
      platform: "linux",
      env: {},
      homeDir: "/home/kawsar"
    });
    expect(linuxObs.map((c) => c.kind)).toEqual([
      "linux-native",
      "linux-flatpak",
      "linux-snap"
    ]);
    expect(linuxObs[0]?.scenesDir).toBe("/home/kawsar/.config/obs-studio/basic/scenes");
    expect(linuxObs[1]?.scenesDir).toBe(
      "/home/kawsar/.var/app/com.obsproject.Studio/config/obs-studio/basic/scenes"
    );
  });

  it("returns OS-specific hardware encoders for Windows and Linux", () => {
    expect(getRecommendedEncoders("win32").map((e) => e.id)).toContain("amf");
    expect(getRecommendedEncoders("linux").map((e) => e.id)).toContain("vaapi");
  });

  it("creates valid default Bengali newsroom payload", () => {
    const def = createDefaultNewsroomPayload();
    expect(def.schemaVersion).toBe(EASYOBS_META.schemaVersion);
    expect(def.branding.fontFamily).toBe("Noto Sans Bengali");
    expect(def.ticker.items.length).toBeGreaterThanOrEqual(3);
  });
});
