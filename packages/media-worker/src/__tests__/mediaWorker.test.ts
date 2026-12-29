import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  MultiRtmpRelayController,
  exportVerticalReelClip,
  generateDemoSourceClip,
  isFfmpegInstalled,
  parseFfmpegTelemetryLine
} from "../index.js";

describe("@kawsar/media-worker — FFmpeg 9:16 Reels Clip Maker & Multi-RTMP Relay", () => {
  it("builds valid FFmpeg multi-RTMP tee output specs cleanly", () => {
    const relay = new MultiRtmpRelayController();
    const tee = relay.buildTeeOutputSpec([
      { rtmpUrl: "rtmps://live-api-s.facebook.com:443/rtmp/", streamKey: "fb_key_1" },
      { rtmpUrl: "rtmp://a.rtmp.youtube.com/live2", streamKey: "yt_key_2" }
    ]);
    expect(tee).toBe(
      "[f=flv:onfail=ignore]rtmps://live-api-s.facebook.com:443/rtmp/fb_key_1|[f=flv:onfail=ignore]rtmp://a.rtmp.youtube.com/live2/yt_key_2"
    );

    const verticalArgs = relay.buildCanvasFfmpegArgs({
      ingestUrl: "rtmp://127.0.0.1:1935/live/kawsar_16x9",
      destinations: [{ rtmpUrl: "rtmp://push.tiktokv.com/live/", streamKey: "tt_key" }],
      transcodeVerticalFrom16x9: true
    });
    expect(verticalArgs).toContain("scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,format=yuv420p");

    const parsed = parseFfmpegTelemetryLine("frame=  420 fps= 60.0 q=23.0 size= 2560kB time=00:00:07.00 bitrate=4520.4kbits/s");
    expect(parsed.fps).toBe(60);
    expect(parsed.bitrateKbps).toBe(4520);
  });

  it("transcodes a 16:9 clip into a real 1080x1920 9:16 vertical MP4 via FFmpeg", async () => {
    expect(isFfmpegInstalled()).toBe(true);
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "kawsar-easyobs-clip-"));
    try {
      const srcPath = path.join(tmpDir, "source_16x9.mp4");
      const outPath = path.join(tmpDir, "reel_9x16.mp4");
      await generateDemoSourceClip(srcPath, 2);
      const res = await exportVerticalReelClip({
        inputPath: srcPath,
        outputPath: outPath,
        durationSec: 2,
        cropMode: "center_crop",
        burnCaptionText: "ছক্কা! দুর্দান্ত ব্যাটিং — easyOBS"
      });
      expect(fs.existsSync(res.outputPath)).toBe(true);
      expect(res.burnedCaption).toBe(true);
      expect(res.sizeBytes).toBeGreaterThan(5000);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }, 20_000);
});
