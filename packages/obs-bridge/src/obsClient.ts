import fs from "node:fs";
import path from "node:path";
import OBSWebSocket from "obs-websocket-js";
import {
  AspectRatio,
  FpsMode,
  OBS_SCENE_IDS,
  OBS_SOURCE_IDS,
  ObsConnectionConfig,
  ObsTelemetry
} from "@kawsar/shared";
import { buildOverlayUrl, getCameraInputKindForPlatform } from "./profileGenerator.js";

export type TelemetryListener = (telemetry: ObsTelemetry) => void;

export const BROADCAST_AUDIO_FILTERS = [
  {
    filterName: "kawsar_easyobs_rnnoise",
    filterKind: "noise_suppress_filter_v2",
    filterSettings: { method: "rnnoise", intensity: 1.0 }
  },
  {
    filterName: "kawsar_easyobs_compressor",
    filterKind: "compressor_filter",
    filterSettings: {
      ratio: 4.0,
      threshold: -18.0,
      attack_time: 6,
      release_time: 60,
      output_gain: 3.0
    }
  },
  {
    filterName: "kawsar_easyobs_limiter",
    filterKind: "limiter_filter",
    filterSettings: {
      threshold: -1.0,
      release_time: 60
    }
  }
] as const;

export class EasyObsBridgeClient {
  private obs = new OBSWebSocket();
  private connected = false;
  private lastError = "";
  private obsVersion = "";
  private websocketVersion = "";
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private listeners = new Set<TelemetryListener>();
  private lastTelemetry: ObsTelemetry = {
    connected: false,
    obsVersion: "",
    websocketVersion: "",
    currentScene: "",
    scenes: [],
    audioInputs: [],
    streaming: false,
    recording: false,
    fps: 0,
    cpuUsage: 0,
    droppedFrames: 0,
    healthStatus: "offline",
    alerts: [],
    lastError: ""
  };

  constructor() {
    this.obs.on("ConnectionClosed", () => {
      this.connected = false;
      this.stopPolling();
      this.emitTelemetry({
        ...this.lastTelemetry,
        connected: false,
        healthStatus: "offline"
      });
    });
  }

  onTelemetry(listener: TelemetryListener): () => void {
    this.listeners.add(listener);
    listener(this.lastTelemetry);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getLatestTelemetry(): ObsTelemetry {
    return this.lastTelemetry;
  }

  async connect(config: ObsConnectionConfig): Promise<ObsTelemetry> {
    await this.disconnect();
    const url = `ws://${config.host}:${config.port}`;
    try {
      const hello = await this.obs.connect(url, config.password || undefined);
      this.connected = true;
      this.lastError = "";
      this.websocketVersion = String(hello.obsWebSocketVersion ?? "");
      const version = await this.obs.call("GetVersion");
      this.obsVersion = String(version.obsVersion ?? "");
      const telemetry = await this.refreshTelemetry();
      this.startPolling();
      return telemetry;
    } catch (err) {
      this.connected = false;
      this.lastError = err instanceof Error ? err.message : "OBS connection failed";
      const telemetry: ObsTelemetry = {
        ...this.lastTelemetry,
        connected: false,
        healthStatus: "offline",
        lastError: this.lastError
      };
      this.emitTelemetry(telemetry);
      throw err;
    }
  }

  async disconnect(): Promise<void> {
    this.stopPolling();
    if (this.connected) {
      try {
        await this.obs.disconnect();
      } catch {
        // Ignore disconnect errors when socket already closed
      }
    }
    this.connected = false;
    this.emitTelemetry({
      ...this.lastTelemetry,
      connected: false,
      healthStatus: "offline"
    });
  }

  async refreshTelemetry(): Promise<ObsTelemetry> {
    if (!this.connected) {
      return this.lastTelemetry;
    }
    try {
      const [sceneList, streamStatus, recordStatus, stats, inputList] = await Promise.all([
        this.obs.call("GetSceneList"),
        this.obs.call("GetStreamStatus"),
        this.obs.call("GetRecordStatus"),
        this.obs.call("GetStats"),
        this.obs.call("GetInputList")
      ]);

      const scenes = (sceneList.scenes ?? [])
        .map((s) => String((s as Record<string, unknown>)["sceneName"] ?? ""))
        .filter(Boolean);

      const audioInputs = (inputList.inputs ?? [])
        .filter((i) => {
          const kind = String((i as Record<string, unknown>)["inputKind"] ?? "");
          return (
            kind.includes("audio") ||
            kind.includes("wasapi") ||
            kind.includes("pulse") ||
            kind.includes("alsa") ||
            kind.includes("pipewire")
          );
        })
        .map((i) => String((i as Record<string, unknown>)["inputName"] ?? ""))
        .filter(Boolean);

      const fps = Number(Number(stats.activeFps ?? 0).toFixed(1));
      const cpuUsage = Number(Number(stats.cpuUsage ?? 0).toFixed(1));
      const droppedFrames = Number(streamStatus.outputSkippedFrames ?? 0);

      const alerts: string[] = [];
      let healthStatus: ObsTelemetry["healthStatus"] = "good";

      if (cpuUsage >= 80) {
        alerts.push(`হাই CPU ব্যবহার (${cpuUsage}%) — 30fps Lite Mode বিবেচনা করুন`);
        healthStatus = "critical";
      } else if (cpuUsage >= 60) {
        alerts.push(`CPU ব্যবহার বেশি (${cpuUsage}%)`);
        healthStatus = "warn";
      }

      if (droppedFrames > 50) {
        alerts.push(`স্ট্রিম ফ্রেম ড্রপ (${droppedFrames}) — ইন্টারনেট/বিটরেট চেক করুন`);
        healthStatus = "critical";
      } else if (droppedFrames > 0) {
        alerts.push(`সামান্য ফ্রেম ড্রপ (${droppedFrames})`);
        if (healthStatus === "good") healthStatus = "warn";
      }

      if (fps > 0 && fps < 24) {
        alerts.push(`লো FPS (${fps})`);
        healthStatus = "critical";
      }

      const telemetry: ObsTelemetry = {
        connected: true,
        obsVersion: this.obsVersion,
        websocketVersion: this.websocketVersion,
        currentScene: String(sceneList.currentProgramSceneName ?? ""),
        scenes,
        audioInputs,
        streaming: Boolean(streamStatus.outputActive),
        recording: Boolean(recordStatus.outputActive),
        fps,
        cpuUsage,
        droppedFrames,
        healthStatus,
        alerts,
        lastError: ""
      };
      this.emitTelemetry(telemetry);
      return telemetry;
    } catch (err) {
      this.lastError = err instanceof Error ? err.message : "Telemetry fetch failed";
      this.emitTelemetry({ ...this.lastTelemetry, lastError: this.lastError });
      return this.lastTelemetry;
    }
  }

  /**
   * 1-Click Auto OBS Setup via OBS WebSocket v5 (supports single or Dual 16:9 + 9:16 setup).
   */
  async autoSetupScenes(params: {
    serverBaseUrl: string;
    aspectRatio: AspectRatio;
    fpsMode: FpsMode;
    overlayToken?: string;
    dualCanvas?: boolean;
  }): Promise<{ createdScenes: string[]; overlaySourceName: string; overlayUrl: string }> {
    if (!this.connected) {
      throw new Error("OBS WebSocket is not connected");
    }

    const { serverBaseUrl, aspectRatio, fpsMode, overlayToken, dualCanvas } = params;
    const width = aspectRatio === "16x9" ? 1920 : 1080;
    const height = aspectRatio === "16x9" ? 1080 : 1920;
    const overlaySourceName =
      aspectRatio === "16x9" ? OBS_SOURCE_IDS.overlay16x9 : OBS_SOURCE_IDS.overlay9x16;
    const overlayUrl = buildOverlayUrl(serverBaseUrl, aspectRatio, fpsMode, overlayToken);

    const existingScenesRes = await this.obs.call("GetSceneList");
    const existingSceneNames = new Set(
      (existingScenesRes.scenes ?? []).map((s) =>
        String((s as Record<string, unknown>)["sceneName"] ?? "")
      )
    );

    const targetScenes: string[] = [
      OBS_SCENE_IDS.live,
      OBS_SCENE_IDS.cameraOnly,
      OBS_SCENE_IDS.graphicsOnly
    ];
    if (dualCanvas) {
      targetScenes.push("রিলস ৯:১৬ (easyOBS)");
    }

    const createdScenes: string[] = [];
    for (const sceneName of targetScenes) {
      if (!existingSceneNames.has(sceneName)) {
        await this.obs.call("CreateScene", { sceneName });
        createdScenes.push(sceneName);
      }
    }

    const existingInputsRes = await this.obs.call("GetInputList");
    const existingInputNames = new Set(
      (existingInputsRes.inputs ?? []).map((i) =>
        String((i as Record<string, unknown>)["inputName"] ?? "")
      )
    );

    const upsertBrowserSource = async (
      sceneName: string,
      inputName: string,
      url: string,
      w: number,
      h: number
    ) => {
      const settings = {
        url,
        width: w,
        height: h,
        fps: fpsMode,
        fps_custom: true,
        shutdown: false,
        restart_when_active: false,
        reroute_audio: true
      };
      if (!existingInputNames.has(inputName)) {
        await this.obs.call("CreateInput", {
          sceneName,
          inputName,
          inputKind: "browser_source",
          inputSettings: settings,
          sceneItemEnabled: true
        });
        existingInputNames.add(inputName);
      } else {
        await this.obs.call("SetInputSettings", {
          inputName,
          inputSettings: settings,
          overlay: true
        });
      }
    };

    await upsertBrowserSource(OBS_SCENE_IDS.live, overlaySourceName, overlayUrl, width, height);

    if (dualCanvas) {
      const portraitUrl = buildOverlayUrl(serverBaseUrl, "9x16", fpsMode, overlayToken);
      await upsertBrowserSource(
        "রিলস ৯:১৬ (easyOBS)",
        OBS_SOURCE_IDS.overlay9x16,
        portraitUrl,
        1080,
        1920
      );
    }

    // Ensure Graphics-Only scene also includes the Browser Source
    const graphicsItems = await this.obs.call("GetSceneItemList", {
      sceneName: OBS_SCENE_IDS.graphicsOnly
    });
    const hasOverlayInGraphics = (graphicsItems.sceneItems ?? []).some(
      (item) => String((item as Record<string, unknown>)["sourceName"]) === overlaySourceName
    );
    if (!hasOverlayInGraphics) {
      await this.obs.call("CreateSceneItem", {
        sceneName: OBS_SCENE_IDS.graphicsOnly,
        sourceName: overlaySourceName,
        sceneItemEnabled: true
      });
    }

    // Create OS-appropriate camera input placeholder if missing
    if (!existingInputNames.has(OBS_SOURCE_IDS.cameraInput)) {
      try {
        await this.obs.call("CreateInput", {
          sceneName: OBS_SCENE_IDS.cameraOnly,
          inputName: OBS_SOURCE_IDS.cameraInput,
          inputKind: getCameraInputKindForPlatform(process.platform),
          inputSettings: {},
          sceneItemEnabled: true
        });
      } catch {
        // Ignore if host OBS build uses an alternate capture plugin
      }
    }

    await this.obs.call("SetCurrentProgramScene", {
      sceneName: OBS_SCENE_IDS.live
    });
    await this.refreshTelemetry();

    return { createdScenes, overlaySourceName, overlayUrl };
  }

  /**
   * 1-Click Broadcast Audio Cleanup Preset (F-PROD-08):
   * Applies RNNoise Noise Suppression + Compressor + -1dB Limiter to an OBS mic source.
   */
  async applyBroadcastAudioPreset(
    sourceName: string
  ): Promise<{ sourceName: string; appliedFilters: string[] }> {
    if (!this.connected) {
      throw new Error("OBS WebSocket is not connected");
    }

    const existingRes = await this.obs.call("GetSourceFilterList", { sourceName });
    const existingNames = new Set(
      (existingRes.filters ?? []).map((f) =>
        String((f as Record<string, unknown>)["filterName"] ?? "")
      )
    );

    const appliedFilters: string[] = [];
    for (const filter of BROADCAST_AUDIO_FILTERS) {
      if (existingNames.has(filter.filterName)) {
        await this.obs.call("SetSourceFilterSettings", {
          sourceName,
          filterName: filter.filterName,
          filterSettings: { ...filter.filterSettings },
          overlay: true
        });
      } else {
        await this.obs.call("CreateSourceFilter", {
          sourceName,
          filterName: filter.filterName,
          filterKind: filter.filterKind,
          filterSettings: { ...filter.filterSettings }
        });
      }
      appliedFilters.push(filter.filterName);
    }

    return { sourceName, appliedFilters };
  }

  async switchScene(sceneName: string): Promise<void> {
    if (!this.connected) {
      throw new Error("OBS WebSocket is not connected");
    }
    await this.obs.call("SetCurrentProgramScene", { sceneName });
    await this.refreshTelemetry();
  }

  /**
   * Instant Slow-Motion Replay via OBS Replay Buffer (F-SPT-05):
   * Saves current Replay Buffer, copies highlight clip if requested, and plays it back
   * in `kawsar_easyobs_replay_player` Media Source at slow-motion speed (25% / 50% / 75%).
   */
  async triggerInstantReplay(params: {
    speedPercent: 25 | 50 | 75;
    highlightDir?: string;
    durationSec?: number;
  }): Promise<{ savedPath: string; highlightCopyPath: string; speedPercent: number }> {
    if (!this.connected) {
      throw new Error("OBS WebSocket is not connected");
    }

    // Ensure Replay Buffer is running
    const rbStatus = await this.obs.call("GetReplayBufferStatus");
    if (!rbStatus.outputActive) {
      await this.obs.call("StartReplayBuffer");
    }

    await this.obs.call("SaveReplayBuffer");
    // Give OBS a short beat to flush file metadata
    await new Promise((r) => setTimeout(r, 450));
    const lastReplay = await this.obs.call("GetLastReplayBufferReplay");
    const savedPath = String(lastReplay.savedReplayPath ?? "");
    if (!savedPath) {
      throw new Error("OBS Replay Buffer returned no saved file path");
    }

    let highlightCopyPath = "";
    if (params.highlightDir && fs.existsSync(savedPath)) {
      fs.mkdirSync(params.highlightDir, { recursive: true });
      const destName = `kawsar_easyobs_highlight_${Date.now()}${path.extname(savedPath) || ".mkv"}`;
      highlightCopyPath = path.join(params.highlightDir, destName);
      fs.copyFileSync(savedPath, highlightCopyPath);
    }

    const currentScene =
      this.lastTelemetry.currentScene ||
      String((await this.obs.call("GetSceneList")).currentProgramSceneName ?? "");

    const inputList = await this.obs.call("GetInputList");
    const exists = (inputList.inputs ?? []).some(
      (i) => String((i as Record<string, unknown>)["inputName"]) === OBS_SOURCE_IDS.replayMedia
    );

    const mediaSettings = {
      local_file: savedPath,
      speed_percent: params.speedPercent,
      looping: false,
      restart_on_activate: true,
      clear_on_media_end: true
    };

    if (!exists && currentScene) {
      await this.obs.call("CreateInput", {
        sceneName: currentScene,
        inputName: OBS_SOURCE_IDS.replayMedia,
        inputKind: "ffmpeg_source",
        inputSettings: mediaSettings,
        sceneItemEnabled: true
      });
    } else {
      await this.obs.call("SetInputSettings", {
        inputName: OBS_SOURCE_IDS.replayMedia,
        inputSettings: mediaSettings,
        overlay: true
      });
      await this.obs.call("TriggerMediaInputAction", {
        inputName: OBS_SOURCE_IDS.replayMedia,
        mediaAction: "OBS_WEBSOCKET_MEDIA_INPUT_ACTION_RESTART"
      });
    }

    return { savedPath, highlightCopyPath, speedPercent: params.speedPercent };
  }

  /**
   * Millisecond A/V Sync Calibration (F-PROD-09): sets OBS Input Audio Sync Offset.
   */
  async setInputAudioSyncOffset(inputName: string, offsetMs: number): Promise<void> {
    if (!this.connected) {
      throw new Error("OBS WebSocket is not connected");
    }
    const clampedMs = Math.max(-950, Math.min(2000, Math.round(offsetMs)));
    await this.obs.call("SetInputAudioSyncOffset", {
      inputName,
      inputAudioSyncOffset: clampedMs
    });
  }

  /**
   * Auto Audio Ducking (F-PROD-09): smoothly lowers background/BGM source volume
   * while host speaks, then restores original volume after `durationMs`.
   */
  async triggerAudioDuck(params: {
    targetInputName: string;
    duckVolumeMul: number;
    durationMs: number;
  }): Promise<{ previousMul: number; duckedMul: number }> {
    if (!this.connected) {
      throw new Error("OBS WebSocket is not connected");
    }
    const volRes = await this.obs.call("GetInputVolume", {
      inputName: params.targetInputName
    });
    const previousMul = Number(volRes.inputVolumeMul ?? 1);
    const duckedMul = Math.max(0.05, Math.min(1, params.duckVolumeMul));

    await this.obs.call("SetInputVolume", {
      inputName: params.targetInputName,
      inputVolumeMul: duckedMul
    });

    setTimeout(() => {
      if (this.connected) {
        void this.obs
          .call("SetInputVolume", {
            inputName: params.targetInputName,
            inputVolumeMul: previousMul
          })
          .catch(() => {});
      }
    }, Math.max(1000, Math.min(60000, params.durationMs)));

    return { previousMul, duckedMul };
  }

  private startPolling(): void {
    this.stopPolling();
    this.pollTimer = setInterval(() => {
      void this.refreshTelemetry();
    }, 3000);
  }

  private stopPolling(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  private emitTelemetry(telemetry: ObsTelemetry): void {
    this.lastTelemetry = telemetry;
    for (const listener of this.listeners) {
      listener(telemetry);
    }
  }
}
