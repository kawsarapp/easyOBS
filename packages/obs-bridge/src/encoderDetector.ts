import { spawnSync } from "node:child_process";
import { HardwareEncoderOption, getRecommendedEncoders } from "@kawsar/shared/node";

export interface DetectedEncoderReport {
  platform: NodeJS.Platform;
  ffmpegAvailable: boolean;
  recommended: HardwareEncoderOption;
  encoders: Array<
    HardwareEncoderOption & {
      detected: boolean;
      recommendedBitrateKbps: number;
    }
  >;
}

/**
 * Cross-platform (Windows & Linux) Hardware Encoder Auto-Detector.
 * Probes FFmpeg encoder list safely (`shell: false`) without crashing if FFmpeg is absent.
 */
export function detectHardwareEncoders(
  platform: NodeJS.Platform = process.platform
): DetectedEncoderReport {
  const candidates = getRecommendedEncoders(platform);
  let ffmpegOutput = "";
  let ffmpegAvailable = false;

  try {
    const res = spawnSync("ffmpeg", ["-hide_banner", "-encoders"], {
      encoding: "utf8",
      timeout: 3000,
      shell: false
    });
    if (res.status === 0 && typeof res.stdout === "string") {
      ffmpegAvailable = true;
      ffmpegOutput = res.stdout;
    }
  } catch {
    ffmpegAvailable = false;
  }

  const encoderCheckMap: Record<string, RegExp> = {
    nvenc: /\bh264_nvenc\b/,
    qsv: /\bh264_qsv\b/,
    amf: /\bh264_amf\b/,
    vaapi: /\bh264_vaapi\b/,
    x264: /\blibx264\b/
  };

  const bitrateByEncoder: Record<string, number> = {
    nvenc: 6000,
    qsv: 5000,
    amf: 5000,
    vaapi: 5000,
    x264: 4500
  };

  const enriched = candidates.map((enc) => {
    const regex = encoderCheckMap[enc.id];
    const detected = ffmpegAvailable && regex ? regex.test(ffmpegOutput) : enc.id === "x264";
    return {
      ...enc,
      detected,
      recommendedBitrateKbps: bitrateByEncoder[enc.id] ?? 4500
    };
  });

  const best = enriched.find((e) => e.detected) ?? enriched[enriched.length - 1]!;
  return {
    platform,
    ffmpegAvailable,
    recommended: best,
    encoders: enriched
  };
}
