import fs from "node:fs";
import path from "node:path";
import {
  AspectRatio,
  EASYOBS_META,
  FpsMode,
  OBS_SCENE_IDS,
  OBS_SOURCE_IDS
} from "@kawsar/shared";
import { ObsConfigLocation, getObsConfigCandidates } from "@kawsar/shared/node";

export interface ObsBundleOptions {
  serverBaseUrl: string;
  aspectRatio: AspectRatio;
  fpsMode: FpsMode;
  targetPlatform: NodeJS.Platform;
  overlayToken?: string;
}

export interface GeneratedObsBundle {
  profileName: string;
  sceneCollectionName: string;
  basicIni: string;
  sceneCollectionJson: Record<string, unknown>;
  installWindowsBat: string;
  installLinuxSh: string;
  overlayUrl: string;
  dockUrl: string;
}

export function getCameraInputKindForPlatform(platform: NodeJS.Platform): string {
  if (platform === "win32") return "dshow_input";
  if (platform === "darwin") return "macos-avcapture";
  return "v4l2_input";
}

export function buildOverlayUrl(
  serverBaseUrl: string,
  aspectRatio: AspectRatio,
  fpsMode: FpsMode,
  overlayToken?: string
): string {
  const base = serverBaseUrl.replace(/\/+$/, "");
  const params = new URLSearchParams({
    aspect: aspectRatio,
    mode: "live",
    fps: String(fpsMode)
  });
  if (overlayToken) {
    params.set("token", overlayToken);
  }
  return `${base}/overlay/?${params.toString()}`;
}

export function generateObsBundle(options: ObsBundleOptions): GeneratedObsBundle {
  const { serverBaseUrl, aspectRatio, fpsMode, targetPlatform, overlayToken } = options;
  const width = aspectRatio === "16x9" ? 1920 : 1080;
  const height = aspectRatio === "16x9" ? 1080 : 1920;
  const suffix = fpsMode === 60 ? `${aspectRatio}_60fps` : `${aspectRatio}_30fps`;
  const profileName = `${EASYOBS_META.profilePrefix}_${suffix}`;
  const sceneCollectionName = `${EASYOBS_META.profilePrefix}_${aspectRatio}`;
  const overlaySourceName =
    aspectRatio === "16x9" ? OBS_SOURCE_IDS.overlay16x9 : OBS_SOURCE_IDS.overlay9x16;
  const cameraKind = getCameraInputKindForPlatform(targetPlatform);
  const overlayUrl = buildOverlayUrl(serverBaseUrl, aspectRatio, fpsMode, overlayToken);
  const dockUrl = `${serverBaseUrl.replace(/\/+$/, "")}/?dock=1`;

  const basicIni = [
    "[General]",
    `Name=${profileName}`,
    "",
    "[Video]",
    `BaseCX=${width}`,
    `BaseCY=${height}`,
    `OutputCX=${width}`,
    `OutputCY=${height}`,
    "FPSType=0",
    `FPSCommon=${fpsMode}`,
    "ScaleType=bicubic",
    "ColorFormat=NV12",
    "ColorSpace=709",
    "ColorRange=Partial",
    "",
    "[Audio]",
    "SampleRate=48000",
    "ChannelSetup=Stereo",
    "",
    "[SimpleOutput]",
    "VBitrate=4500",
    "ABitrate=160",
    "RecQuality=Stream",
    "RecFormat2=mkv",
    "RecRB=true",
    "RecRBTime=20",
    "RecRBSize=512",
    ""
  ].join("\n");

  const browserSource = {
    name: overlaySourceName,
    id: "browser_source",
    versioned_id: "browser_source",
    settings: {
      url: overlayUrl,
      width,
      height,
      fps: fpsMode,
      fps_custom: true,
      shutdown: false,
      restart_when_active: false,
      reroute_audio: true,
      css: "body { background-color: rgba(0, 0, 0, 0); margin: 0; overflow: hidden; }"
    },
    mixers: 255,
    sync: 0,
    flags: 0,
    volume: 1.0,
    enabled: true
  };

  const cameraSource = {
    name: OBS_SOURCE_IDS.cameraInput,
    id: cameraKind,
    versioned_id: cameraKind,
    settings: {},
    mixers: 255,
    sync: 0,
    flags: 0,
    volume: 1.0,
    enabled: true
  };

  const makeSceneItem = (name: string, id: number) => ({
    name,
    id,
    visible: true,
    locked: false,
    pos: { x: 0.0, y: 0.0 },
    scale: { x: 1.0, y: 1.0 },
    bounds_type: 2,
    bounds_align: 0,
    bounds: { x: width, y: height }
  });

  const sceneCollectionJson = {
    name: sceneCollectionName,
    current_scene: OBS_SCENE_IDS.live,
    current_program_scene: OBS_SCENE_IDS.live,
    metadata: {
      generator: EASYOBS_META.appName,
      appId: EASYOBS_META.appId,
      author: EASYOBS_META.authorId,
      schemaVersion: EASYOBS_META.schemaVersion
    },
    sources: [
      cameraSource,
      browserSource,
      {
        name: OBS_SCENE_IDS.live,
        id: "scene",
        versioned_id: "scene",
        settings: {
          id_counter: 3,
          items: [
            makeSceneItem(OBS_SOURCE_IDS.cameraInput, 1),
            makeSceneItem(overlaySourceName, 2)
          ]
        }
      },
      {
        name: OBS_SCENE_IDS.cameraOnly,
        id: "scene",
        versioned_id: "scene",
        settings: {
          id_counter: 2,
          items: [makeSceneItem(OBS_SOURCE_IDS.cameraInput, 1)]
        }
      },
      {
        name: OBS_SCENE_IDS.graphicsOnly,
        id: "scene",
        versioned_id: "scene",
        settings: {
          id_counter: 2,
          items: [makeSceneItem(overlaySourceName, 1)]
        }
      }
    ]
  };

  const installWindowsBat = [
    "@echo off",
    "setlocal",
    `echo Installing ${EASYOBS_META.appName} (by ${EASYOBS_META.authorName}) OBS Profile & Scenes...`,
    'set "OBS_BASIC=%APPDATA%\\obs-studio\\basic"',
    `if not exist "%OBS_BASIC%\\profiles\\${profileName}" mkdir "%OBS_BASIC%\\profiles\\${profileName}"`,
    'if not exist "%OBS_BASIC%\\scenes" mkdir "%OBS_BASIC%\\scenes"',
    `copy /Y "%~dp0profiles\\${profileName}\\basic.ini" "%OBS_BASIC%\\profiles\\${profileName}\\basic.ini" >nul`,
    `copy /Y "%~dp0scenes\\${sceneCollectionName}.json" "%OBS_BASIC%\\scenes\\${sceneCollectionName}.json" >nul`,
    "echo.",
    `echo Done! Open OBS Studio -> Profile -> ${profileName}`,
    `echo and Scene Collection -> ${sceneCollectionName}.`,
    `echo Dock URL: ${dockUrl}`,
    "pause"
  ].join("\r\n");

  const installLinuxSh = [
    "#!/usr/bin/env bash",
    "set -euo pipefail",
    `echo "Installing ${EASYOBS_META.appName} (by ${EASYOBS_META.authorName}) OBS Profile & Scenes on Linux..."`,
    'SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"',
    'TARGETS=(',
    '  "${XDG_CONFIG_HOME:-$HOME/.config}/obs-studio/basic"',
    '  "$HOME/.var/app/com.obsproject.Studio/config/obs-studio/basic"',
    '  "$HOME/snap/obs-studio/current/.config/obs-studio/basic"',
    ")",
    "INSTALLED=0",
    'for TARGET in "${TARGETS[@]}"; do',
    '  if [ -d "$(dirname "$TARGET")" ]; then',
    `    mkdir -p "$TARGET/profiles/${profileName}" "$TARGET/scenes"`,
    `    cp -f "$SCRIPT_DIR/profiles/${profileName}/basic.ini" "$TARGET/profiles/${profileName}/basic.ini"`,
    `    cp -f "$SCRIPT_DIR/scenes/${sceneCollectionName}.json" "$TARGET/scenes/${sceneCollectionName}.json"`,
    '    echo "Installed into: $TARGET"',
    "    INSTALLED=1",
    "  fi",
    "done",
    'if [ "$INSTALLED" -eq 0 ]; then',
    '  TARGET="${XDG_CONFIG_HOME:-$HOME/.config}/obs-studio/basic"',
    `  mkdir -p "$TARGET/profiles/${profileName}" "$TARGET/scenes"`,
    `  cp -f "$SCRIPT_DIR/profiles/${profileName}/basic.ini" "$TARGET/profiles/${profileName}/basic.ini"`,
    `  cp -f "$SCRIPT_DIR/scenes/${sceneCollectionName}.json" "$TARGET/scenes/${sceneCollectionName}.json"`,
    '  echo "Created default OBS config directory and installed into: $TARGET"',
    "fi",
    `echo "Open OBS Studio -> Profile -> ${profileName} & Scene Collection -> ${sceneCollectionName}"`,
    `echo "In-OBS Dock URL: ${dockUrl}"`,
    ""
  ].join("\n");

  return {
    profileName,
    sceneCollectionName,
    basicIni,
    sceneCollectionJson,
    installWindowsBat,
    installLinuxSh,
    overlayUrl,
    dockUrl
  };
}

export interface InstallResult {
  installedPaths: string[];
  bundle: GeneratedObsBundle;
}

/**
 * Installs easyOBS OBS Profile & Scene Collection directly onto the local Windows or Linux OBS config directory.
 */
export function installObsBundleLocally(
  options: ObsBundleOptions,
  explicitLocations?: ObsConfigLocation[]
): InstallResult {
  const bundle = generateObsBundle(options);
  const candidates = explicitLocations ?? getObsConfigCandidates();
  const existingTargets = candidates.filter((loc) =>
    fs.existsSync(path.dirname(loc.basicDir))
  );
  const targets = existingTargets.length > 0 ? existingTargets : candidates.slice(0, 1);

  const installedPaths: string[] = [];
  for (const loc of targets) {
    const profileFolder = path.join(loc.profilesDir, bundle.profileName);
    fs.mkdirSync(profileFolder, { recursive: true });
    fs.mkdirSync(loc.scenesDir, { recursive: true });

    const iniPath = path.join(profileFolder, "basic.ini");
    const scenePath = path.join(loc.scenesDir, `${bundle.sceneCollectionName}.json`);

    fs.writeFileSync(iniPath, bundle.basicIni, "utf8");
    fs.writeFileSync(scenePath, JSON.stringify(bundle.sceneCollectionJson, null, 2), "utf8");
    installedPaths.push(loc.basicDir);
  }

  return { installedPaths, bundle };
}
