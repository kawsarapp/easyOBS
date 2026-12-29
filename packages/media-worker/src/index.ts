import { ChildProcess, spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

export interface VerticalClipOptions {
  inputPath: string;
  outputPath: string;
  durationSec?: number;
  tailSeconds?: number;
  cropMode?: "center_crop" | "blur_pad";
  burnCaptionText?: string;
  fontsDir?: string;
}

export interface VerticalClipResult {
  outputPath: string;
  sizeBytes: number;
  cropMode: "center_crop" | "blur_pad";
  burnedCaption: boolean;
}

export interface RelayDestinationTarget {
  accountId?: string;
  rtmpUrl: string;
  streamKey: string;
}

export interface CanvasRelayTelemetry {
  canvas: "16x9" | "9x16";
  running: boolean;
  bitrateKbps: number;
  fps: number;
  startedAt: number;
  reconnectCount: number;
  lastError: string;
}

export function isFfmpegInstalled(): boolean {
  try {
    const res = spawnSync("ffmpeg", ["-version"], {
      timeout: 3000,
      shell: false
    });
    return res.status === 0;
  } catch {
    return false;
  }
}

export function parseFfmpegTelemetryLine(line: string): {
  bitrateKbps?: number;
  fps?: number;
} {
  const out: { bitrateKbps?: number; fps?: number } = {};
  const br = line.match(/bitrate=\s*([\d.]+)\s*kbits\/s/i);
  if (br?.[1]) {
    const val = Number.parseFloat(br[1]);
    if (Number.isFinite(val)) out.bitrateKbps = Math.round(val);
  }
  const fpsMatch = line.match(/fps=\s*([\d.]+)/i);
  if (fpsMatch?.[1]) {
    const val = Number.parseFloat(fpsMatch[1]);
    if (Number.isFinite(val)) out.fps = Math.round(val);
  }
  return out;
}

function runFfmpeg(args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const proc = spawn("ffmpeg", args, { shell: false });
    let stderr = "";
    proc.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
    });
    proc.on("error", (err) => reject(err));
    proc.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`FFmpeg exited with code ${code}: ${stderr.slice(-400)}`));
    });
  });
}

/**
 * Generates a short 16:9 sample broadcast clip using FFmpeg synthetic testsrc2 + tone
 * so 1-click 9:16 Reels export can be tested cleanly even before OBS recordings exist.
 */
export async function generateDemoSourceClip(
  outputPath: string,
  durationSec = 4
): Promise<string> {
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  await runFfmpeg([
    "-y",
    "-f",
    "lavfi",
    "-i",
    `testsrc2=size=1280x720:rate=30:duration=${durationSec}`,
    "-f",
    "lavfi",
    "-i",
    `sine=frequency=440:duration=${durationSec}`,
    "-c:v",
    "libx264",
    "-preset",
    "ultrafast",
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "aac",
    "-shortest",
    outputPath
  ]);
  return outputPath;
}

function escapeFfmpegFilterPath(p: string): string {
  return p.replace(/\\/g, "/").replace(/:/g, "\\:").replace(/'/g, "\\'");
}

function buildBanglaAssSubtitle(captionText: string, durationSec: number): string {
  const clean = captionText.replace(/\r?\n/g, "\\N").replace(/[{}]/g, "").trim();
  const totalSec = Math.max(2, Math.min(300, Math.round(durationSec)));
  const hh = String(Math.floor(totalSec / 3600));
  const mm = String(Math.floor((totalSec % 3600) / 60)).padStart(2, "0");
  const ss = String(totalSec % 60).padStart(2, "0");
  return [
    "[Script Info]",
    "ScriptType: v4.00+",
    "PlayResX: 1080",
    "PlayResY: 1920",
    "WrapStyle: 1",
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    "Style: KawsarViral,Noto Sans Bengali,60,&H0000E5FF,&H00FFFFFF,&H000F172A,&H96000000,-1,0,0,0,100,100,0,0,3,6,0,2,72,72,340,1",
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
    `Dialogue: 0,0:00:00.00,${hh}:${mm}:${ss}.00,KawsarViral,,0,0,0,,${clean}`
  ].join("\n");
}

/**
 * Converts a 16:9 broadcast clip or recording tail into a crisp 1080x1920 (9:16)
 * vertical MP4 ready for Facebook Reels, YouTube Shorts, or TikTok (Windows & Linux).
 * Optionally burns bold Bangla/English ASS captions using bundled Noto Sans Bengali fonts.
 */
export async function exportVerticalReelClip(
  options: VerticalClipOptions
): Promise<VerticalClipResult> {
  if (!fs.existsSync(options.inputPath)) {
    throw new Error(`Input clip not found: ${options.inputPath}`);
  }
  fs.mkdirSync(path.dirname(options.outputPath), { recursive: true });

  const cropMode = options.cropMode ?? "center_crop";
  const args: string[] = ["-y"];

  if (options.tailSeconds && options.tailSeconds > 0) {
    args.push("-sseof", `-${Math.round(options.tailSeconds)}`);
  }

  args.push("-i", options.inputPath);

  if (options.durationSec && options.durationSec > 0) {
    args.push("-t", String(Math.round(options.durationSec)));
  }

  let tempAssPath = "";
  let assFilterSuffix = "";
  if (options.burnCaptionText && options.burnCaptionText.trim()) {
    tempAssPath = `${options.outputPath}.kawsar_cap.ass`;
    fs.writeFileSync(
      tempAssPath,
      buildBanglaAssSubtitle(options.burnCaptionText, options.durationSec ?? 30),
      "utf8"
    );
    const escFile = escapeFfmpegFilterPath(tempAssPath);
    const fontsPart =
      options.fontsDir && fs.existsSync(options.fontsDir)
        ? `:fontsdir='${escapeFfmpegFilterPath(options.fontsDir)}'`
        : "";
    assFilterSuffix = `,ass=filename='${escFile}'${fontsPart}`;
  }

  if (cropMode === "blur_pad") {
    args.push(
      "-filter_complex",
      `[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=20:5[bg];[0:v]scale=1080:-2[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2${assFilterSuffix},format=yuv420p[v]`,
      "-map",
      "[v]",
      "-map",
      "0:a?"
    );
  } else {
    args.push(
      "-vf",
      `scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920${assFilterSuffix},format=yuv420p`
    );
  }

  args.push(
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-crf",
    "23",
    "-c:a",
    "aac",
    "-b:a",
    "128k",
    "-movflags",
    "+faststart",
    options.outputPath
  );

  try {
    await runFfmpeg(args);
  } finally {
    if (tempAssPath && fs.existsSync(tempAssPath)) {
      try {
        fs.unlinkSync(tempAssPath);
      } catch {
        // ignore cleanup failure
      }
    }
  }

  const stat = fs.statSync(options.outputPath);
  return {
    outputPath: options.outputPath,
    sizeBytes: stat.size,
    cropMode,
    burnedCaption: Boolean(options.burnCaptionText?.trim())
  };
}

interface ManagedCanvasProc {
  proc: ChildProcess | null;
  stopping: boolean;
  reconnectTimer: ReturnType<typeof setTimeout> | null;
  telemetry: CanvasRelayTelemetry;
}

/**
 * Cross-platform FFmpeg Dual-Canvas (16:9 + 9:16) Multi-RTMP Tee Relay Controller.
 * Simultaneously pushes landscape (Facebook/YouTube/Twitch/LinkedIn/Kick/X) and
 * portrait (TikTok/Instagram Reels) outputs with per-canvas auto-reconnect & live bitrate parsing.
 */
export class MultiRtmpRelayController {
  private canvases = new Map<"16x9" | "9x16", ManagedCanvasProc>();

  isRunning(canvas?: "16x9" | "9x16"): boolean {
    if (canvas) {
      const m = this.canvases.get(canvas);
      return Boolean(m?.proc && m.proc.exitCode === null);
    }
    for (const m of this.canvases.values()) {
      if (m.proc && m.proc.exitCode === null) return true;
    }
    return false;
  }

  buildTeeOutputSpec(destinations: RelayDestinationTarget[]): string {
    return destinations
      .filter((d) => d.rtmpUrl && d.streamKey)
      .map((d) => {
        const base = d.rtmpUrl.endsWith("/") ? d.rtmpUrl : `${d.rtmpUrl}/`;
        return `[f=flv:onfail=ignore]${base}${d.streamKey}`;
      })
      .join("|");
  }

  buildCanvasFfmpegArgs(params: {
    ingestUrl: string;
    destinations: RelayDestinationTarget[];
    transcodeVerticalFrom16x9?: boolean;
  }): string[] {
    const teeSpec = this.buildTeeOutputSpec(params.destinations);
    if (!teeSpec) return [];

    if (params.transcodeVerticalFrom16x9) {
      return [
        "-re",
        "-i",
        params.ingestUrl,
        "-vf",
        "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,format=yuv420p",
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-b:v",
        "3500k",
        "-c:a",
        "aac",
        "-b:a",
        "128k",
        "-f",
        "tee",
        teeSpec
      ];
    }

    return [
      "-re",
      "-i",
      params.ingestUrl,
      "-c",
      "copy",
      "-map",
      "0",
      "-f",
      "tee",
      teeSpec
    ];
  }

  startCanvasRelay(params: {
    canvas: "16x9" | "9x16";
    ingestUrl: string;
    destinations: RelayDestinationTarget[];
    transcodeVerticalFrom16x9?: boolean;
    autoReconnect?: boolean;
    onTelemetry?: (telemetry: CanvasRelayTelemetry) => void;
    onExit?: (code: number | null) => void;
  }): boolean {
    this.stopCanvasRelay(params.canvas);
    const args = this.buildCanvasFfmpegArgs(params);
    if (args.length === 0) return false;

    const managed: ManagedCanvasProc = {
      proc: null,
      stopping: false,
      reconnectTimer: null,
      telemetry: {
        canvas: params.canvas,
        running: true,
        bitrateKbps: 0,
        fps: 0,
        startedAt: Date.now(),
        reconnectCount: 0,
        lastError: ""
      }
    };
    this.canvases.set(params.canvas, managed);

    const launch = () => {
      if (managed.stopping) return;
      const proc = spawn("ffmpeg", args, { shell: false });
      managed.proc = proc;
      managed.telemetry.running = true;

      proc.stderr.on("data", (chunk: Buffer) => {
        const text = chunk.toString();
        const parsed = parseFfmpegTelemetryLine(text);
        if (parsed.bitrateKbps !== undefined) {
          managed.telemetry.bitrateKbps = parsed.bitrateKbps;
        }
        if (parsed.fps !== undefined) {
          managed.telemetry.fps = parsed.fps;
        }
        if (parsed.bitrateKbps !== undefined || parsed.fps !== undefined) {
          params.onTelemetry?.({ ...managed.telemetry });
        }
      });

      proc.on("error", (err) => {
        managed.telemetry.lastError = err.message;
        managed.telemetry.running = false;
        params.onTelemetry?.({ ...managed.telemetry });
      });

      proc.on("close", (code) => {
        if (managed.proc === proc) managed.proc = null;
        managed.telemetry.running = false;
        if (!managed.stopping && params.autoReconnect && managed.telemetry.reconnectCount < 5) {
          managed.telemetry.reconnectCount += 1;
          managed.telemetry.lastError = `Relay exited (${code ?? "signal"}), reconnecting #${managed.telemetry.reconnectCount}`;
          params.onTelemetry?.({ ...managed.telemetry });
          managed.reconnectTimer = setTimeout(launch, 3000);
          return;
        }
        params.onTelemetry?.({ ...managed.telemetry });
        params.onExit?.(code);
      });
    };

    launch();
    return true;
  }

  getCanvasStatus(canvas: "16x9" | "9x16"): CanvasRelayTelemetry | null {
    const m = this.canvases.get(canvas);
    return m ? { ...m.telemetry } : null;
  }

  stopCanvasRelay(canvas: "16x9" | "9x16"): void {
    const m = this.canvases.get(canvas);
    if (!m) return;
    m.stopping = true;
    if (m.reconnectTimer) {
      clearTimeout(m.reconnectTimer);
      m.reconnectTimer = null;
    }
    if (m.proc && m.proc.exitCode === null) {
      m.proc.kill("SIGTERM");
    }
    m.proc = null;
    m.telemetry.running = false;
    this.canvases.delete(canvas);
  }

  startRelay(params: {
    ingestUrl: string;
    destinations: RelayDestinationTarget[];
    onExit?: (code: number | null) => void;
  }): boolean {
    return this.startCanvasRelay({
      canvas: "16x9",
      ingestUrl: params.ingestUrl,
      destinations: params.destinations,
      autoReconnect: false,
      onExit: params.onExit
    });
  }

  stopRelay(): void {
    this.stopAll();
  }

  stopAll(): void {
    this.stopCanvasRelay("16x9");
    this.stopCanvasRelay("9x16");
  }
}

export interface StingerGeneratorOptions {
  outputPath: string;
  channelName: string;
  primaryColor?: string;
  accentColor?: string;
  durationSec?: number;
  fontsDir?: string;
}

/**
 * Generates a transparent-alpha VP9 WebM TV Wipe Stinger Transition (F-TV-01)
 * using FFmpeg (Windows & Linux) ready for direct OBS Studio Stinger Transition import.
 */
export async function generateBrandedStingerWebm(
  options: StingerGeneratorOptions
): Promise<{ outputPath: string; sizeBytes: number; durationSec: number }> {
  fs.mkdirSync(path.dirname(options.outputPath), { recursive: true });
  const durationSec = Math.max(1, Math.min(3, options.durationSec ?? 1.4));
  const primary = (options.primaryColor ?? "#b91c1c").replace("#", "0x");
  const accent = (options.accentColor ?? "#facc15").replace("#", "0x");

  // Build crisp 1280x720 30fps WebM VP9 alpha stinger wipe (sweeps left -> right -> clears)
  const tempAssPath = `${options.outputPath}.stinger.ass`;
  const cleanTitle = options.channelName.replace(/\r?\n/g, " ").replace(/[{}]/g, "").trim() || "easyOBS";
  const assContent = [
    "[Script Info]",
    "ScriptType: v4.00+",
    "PlayResX: 1280",
    "PlayResY: 720",
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    "Style: KawsarStinger,Noto Sans Bengali,76,&H00FFFFFF,&H0000E5FF,&H000F172A,&H00000000,-1,0,0,0,100,100,2,0,1,4,2,5,40,40,20,1",
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
    `Dialogue: 0,0:00:00.25,0:00:01.10,KawsarStinger,,0,0,0,,{\\fad(150,200)}${cleanTitle}`
  ].join("\n");

  fs.writeFileSync(tempAssPath, assContent, "utf8");
  const escAss = escapeFfmpegFilterPath(tempAssPath);
  const fontsPart =
    options.fontsDir && fs.existsSync(options.fontsDir)
      ? `:fontsdir='${escapeFfmpegFilterPath(options.fontsDir)}'`
      : "";

  const filterComplex = [
    `color=c=black@0.0:s=1280x720:r=30:d=${durationSec},format=yuva420p[base]`,
    `color=c=${primary}@0.96:s=1280x720:r=30:d=${durationSec},format=yuva420p[bar]`,
    `color=c=${accent}@1.0:s=36x720:r=30:d=${durationSec},format=yuva420p[edge]`,
    `[base][bar]overlay=x='if(lt(t,0.5),-W+(t/0.5)*W,if(lt(t,0.9),0,((t-0.9)/0.5)*W))':y=0:shortest=1[w1]`,
    `[w1][edge]overlay=x='if(lt(t,0.5),-36+(t/0.5)*W,if(lt(t,0.9),W-36,W+((t-0.9)/0.5)*W))':y=0:shortest=1,ass=filename='${escAss}'${fontsPart}[out]`
  ].join(";");

  try {
    await runFfmpeg([
      "-y",
      "-filter_complex",
      filterComplex,
      "-map",
      "[out]",
      "-c:v",
      "libvpx-vp9",
      "-pix_fmt",
      "yuva420p",
      "-b:v",
      "1500k",
      "-auto-alt-ref",
      "0",
      "-speed",
      "8",
      "-an",
      options.outputPath
    ]);
  } finally {
    if (fs.existsSync(tempAssPath)) {
      try {
        fs.unlinkSync(tempAssPath);
      } catch {
        // ignore
      }
    }
  }

  const stat = fs.statSync(options.outputPath);
  return {
    outputPath: options.outputPath,
    sizeBytes: stat.size,
    durationSec
  };
}
