import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  BROADCAST_AUDIO_FILTERS,
  detectHardwareEncoders,
  generateObsBundle,
  installObsBundleLocally
} from "../index.js";

describe("@kawsar/obs-bridge — Windows & Linux OBS Profile/Scene generator", () => {
  it("generates Windows 16x9 60fps profile & dshow_input scenes with kawsar prefix", () => {
    const bundle = generateObsBundle({
      serverBaseUrl: "http://127.0.0.1:4780",
      aspectRatio: "16x9",
      fpsMode: 60,
      targetPlatform: "win32"
    });

    expect(bundle.profileName).toBe("kawsar_easyobs_16x9_60fps");
    expect(bundle.sceneCollectionName).toBe("kawsar_easyobs_16x9");
    expect(bundle.basicIni).toContain("BaseCX=1920");
    expect(bundle.basicIni).toContain("BaseCY=1080");
    expect(bundle.basicIni).toContain("FPSCommon=60");
    expect(bundle.installWindowsBat).toContain("%APPDATA%\\obs-studio\\basic");
    expect(JSON.stringify(bundle.sceneCollectionJson)).toContain("dshow_input");
    expect(JSON.stringify(bundle.sceneCollectionJson)).toContain("kawsar_easyobs_overlay_16x9");
  });

  it("generates Linux 9x16 30fps profile & v4l2_input scenes with Flatpak installer", () => {
    const bundle = generateObsBundle({
      serverBaseUrl: "http://127.0.0.1:4780",
      aspectRatio: "9x16",
      fpsMode: 30,
      targetPlatform: "linux"
    });

    expect(bundle.profileName).toBe("kawsar_easyobs_9x16_30fps");
    expect(bundle.basicIni).toContain("BaseCX=1080");
    expect(bundle.basicIni).toContain("BaseCY=1920");
    expect(bundle.basicIni).toContain("FPSCommon=30");
    expect(bundle.installLinuxSh).toContain("com.obsproject.Studio");
    expect(JSON.stringify(bundle.sceneCollectionJson)).toContain("v4l2_input");
  });

  it("installs profile and scene JSON cleanly into a target OBS config directory", () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "kawsar-easyobs-test-"));
    try {
      const basicDir = path.join(tmpRoot, "obs-studio", "basic");
      fs.mkdirSync(path.dirname(basicDir), { recursive: true });
      const res = installObsBundleLocally(
        {
          serverBaseUrl: "http://127.0.0.1:4780",
          aspectRatio: "16x9",
          fpsMode: 60,
          targetPlatform: "linux"
        },
        [
          {
            label: "Temp Test OBS",
            kind: "linux-native",
            basicDir,
            profilesDir: path.join(basicDir, "profiles"),
            scenesDir: path.join(basicDir, "scenes")
          }
        ]
      );

      expect(res.installedPaths).toEqual([basicDir]);
      expect(
        fs.existsSync(path.join(basicDir, "profiles", res.bundle.profileName, "basic.ini"))
      ).toBe(true);
      expect(
        fs.existsSync(path.join(basicDir, "scenes", `${res.bundle.sceneCollectionName}.json`))
      ).toBe(true);
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it("detects hardware encoders cleanly on Linux & Windows and exposes kawsar broadcast audio filters", () => {
    const linuxReport = detectHardwareEncoders("linux");
    expect(linuxReport.encoders.length).toBeGreaterThanOrEqual(4);
    expect(linuxReport.recommended.id).toBeTruthy();

    const winReport = detectHardwareEncoders("win32");
    expect(winReport.encoders.map((e) => e.id)).toContain("amf");

    expect(BROADCAST_AUDIO_FILTERS.map((f) => f.filterName)).toEqual([
      "kawsar_easyobs_rnnoise",
      "kawsar_easyobs_compressor",
      "kawsar_easyobs_limiter"
    ]);
  });
});
