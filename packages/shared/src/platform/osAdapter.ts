import os from "node:os";
import path from "node:path";
import { EASYOBS_META } from "../constants.js";

export type SupportedPlatform = "win32" | "linux";

export interface PlatformContext {
  platform: NodeJS.Platform;
  env: Record<string, string | undefined>;
  homeDir: string;
}

export interface ObsConfigLocation {
  label: string;
  kind: "windows" | "linux-native" | "linux-flatpak" | "linux-snap";
  basicDir: string;
  profilesDir: string;
  scenesDir: string;
}

export interface HardwareEncoderOption {
  id: string;
  label: string;
  obsEncoderId: string;
  priority: number;
}

function getDefaultContext(): PlatformContext {
  return {
    platform: process.platform,
    env: process.env,
    homeDir: os.homedir()
  };
}

function joinForPlatform(platform: NodeJS.Platform, ...parts: string[]): string {
  return platform === "win32" ? path.win32.join(...parts) : path.posix.join(...parts);
}

/**
 * Resolves the OS-appropriate application data directory for easyOBS (SQLite DB, uploads, logs).
 */
export function getEasyObsDataDir(ctx: PlatformContext = getDefaultContext()): string {
  if (ctx.env["EASYOBS_DATA_DIR"]) {
    return ctx.env["EASYOBS_DATA_DIR"];
  }
  if (ctx.platform === "win32") {
    const base =
      ctx.env["LOCALAPPDATA"] ??
      joinForPlatform("win32", ctx.homeDir, "AppData", "Local");
    return joinForPlatform("win32", base, EASYOBS_META.dataDirName);
  }
  const xdg =
    ctx.env["XDG_DATA_HOME"] ??
    joinForPlatform("linux", ctx.homeDir, ".local", "share");
  return joinForPlatform("linux", xdg, EASYOBS_META.dataDirName);
}

/**
 * Resolves all standard OBS Studio `basic` config paths for Windows and Linux
 * (including native Linux, Flatpak, and Snap OBS Studio installs).
 */
export function getObsConfigCandidates(
  ctx: PlatformContext = getDefaultContext()
): ObsConfigLocation[] {
  if (ctx.platform === "win32") {
    const appData =
      ctx.env["APPDATA"] ??
      joinForPlatform("win32", ctx.homeDir, "AppData", "Roaming");
    const basicDir = joinForPlatform("win32", appData, "obs-studio", "basic");
    return [
      {
        label: "Windows OBS Studio (%APPDATA%)",
        kind: "windows",
        basicDir,
        profilesDir: joinForPlatform("win32", basicDir, "profiles"),
        scenesDir: joinForPlatform("win32", basicDir, "scenes")
      }
    ];
  }

  const xdgConfig =
    ctx.env["XDG_CONFIG_HOME"] ??
    joinForPlatform("linux", ctx.homeDir, ".config");
  const nativeBasic = joinForPlatform("linux", xdgConfig, "obs-studio", "basic");
  const flatpakBasic = joinForPlatform(
    "linux",
    ctx.homeDir,
    ".var",
    "app",
    "com.obsproject.Studio",
    "config",
    "obs-studio",
    "basic"
  );
  const snapBasic = joinForPlatform(
    "linux",
    ctx.homeDir,
    "snap",
    "obs-studio",
    "current",
    ".config",
    "obs-studio",
    "basic"
  );

  return [
    {
      label: "Linux OBS Studio (Native ~/.config)",
      kind: "linux-native",
      basicDir: nativeBasic,
      profilesDir: joinForPlatform("linux", nativeBasic, "profiles"),
      scenesDir: joinForPlatform("linux", nativeBasic, "scenes")
    },
    {
      label: "Linux OBS Studio (Flatpak)",
      kind: "linux-flatpak",
      basicDir: flatpakBasic,
      profilesDir: joinForPlatform("linux", flatpakBasic, "profiles"),
      scenesDir: joinForPlatform("linux", flatpakBasic, "scenes")
    },
    {
      label: "Linux OBS Studio (Snap)",
      kind: "linux-snap",
      basicDir: snapBasic,
      profilesDir: joinForPlatform("linux", snapBasic, "profiles"),
      scenesDir: joinForPlatform("linux", snapBasic, "scenes")
    }
  ];
}

/**
 * Returns recommended OBS encoders ordered by performance for the target OS.
 */
export function getRecommendedEncoders(
  platform: NodeJS.Platform = process.platform
): HardwareEncoderOption[] {
  if (platform === "win32") {
    return [
      { id: "nvenc", label: "NVIDIA NVENC H.264", obsEncoderId: "jim_nvenc", priority: 1 },
      { id: "qsv", label: "Intel QuickSync H.264", obsEncoderId: "obs_qsv11", priority: 2 },
      { id: "amf", label: "AMD HW H.264 (AMF)", obsEncoderId: "h264_texture_amf", priority: 3 },
      { id: "x264", label: "Software x264 (CPU)", obsEncoderId: "obs_x264", priority: 4 }
    ];
  }
  return [
    { id: "nvenc", label: "NVIDIA NVENC H.264", obsEncoderId: "ffmpeg_nvenc", priority: 1 },
    { id: "vaapi", label: "Linux VAAPI H.264 (Intel/AMD)", obsEncoderId: "ffmpeg_vaapi", priority: 2 },
    { id: "qsv", label: "Intel QuickSync H.264", obsEncoderId: "obs_qsv11", priority: 3 },
    { id: "x264", label: "Software x264 (CPU)", obsEncoderId: "obs_x264", priority: 4 }
  ];
}
