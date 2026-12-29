import fs from "node:fs";
import path from "node:path";
import {
  BrandSummary,
  EASYOBS_META,
  ObsTelemetry,
  ProductionToolsState,
  redactSecrets
} from "@kawsar/shared";
import { getObsConfigCandidates } from "@kawsar/shared/node";
import { detectHardwareEncoders } from "@kawsar/obs-bridge";
import { AuditLogEntry } from "../engine/broadcastEngine.js";
import { SystemPerformanceSnapshot } from "./systemHealthService.js";
import { UpdateStatus } from "./updateService.js";
import { buildZipArchive } from "./zipBuilder.js";

export interface DiagnosticBundleInput {
  system: SystemPerformanceSnapshot;
  obsTelemetry: ObsTelemetry;
  updateStatus: UpdateStatus;
  brands: BrandSummary[];
  activeBrandId: string;
  auditLogs: AuditLogEntry[];
  production: ProductionToolsState;
  tokenSummary: Array<{ id: string; label: string; role: string; revoked: boolean }>;
  activeSessionsCount: number;
}

function readLatestObsLogTail(maxLines = 250): { foundPath: string; content: string } {
  const candidates = getObsConfigCandidates();
  for (const cand of candidates) {
    const logsDir = path.resolve(cand.basicDir, "..", "logs");
    if (!fs.existsSync(logsDir)) continue;
    try {
      const files = fs
        .readdirSync(logsDir)
        .filter((f) => f.endsWith(".txt") || f.endsWith(".log"))
        .map((f) => path.join(logsDir, f))
        .filter((p) => fs.statSync(p).isFile())
        .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
      if (files[0]) {
        const raw = fs.readFileSync(files[0], "utf8");
        const tail = raw.split(/\r?\n/).slice(-maxLines).join("\n");
        return {
          foundPath: files[0],
          content: redactSecrets(tail)
        };
      }
    } catch {
      // Skip unreadable directory
    }
  }
  return {
    foundPath: "none",
    content: "No local OBS Studio log files found on this machine."
  };
}

/**
 * 1-Click Diagnostic Support Bundle ZIP Generator (F-PROD-20).
 * Bundles system info, live health telemetry, hardware encoders, redacted audit logs,
 * safe non-secret config summary, and latest OBS Studio log tail into a portable ZIP.
 * Stream keys, OBS passwords, and auth tokens are strictly excluded and redacted.
 */
export function generateDiagnosticZip(input: DiagnosticBundleInput): {
  filename: string;
  buffer: Buffer;
  entryNames: string[];
} {
  const ts = new Date().toISOString().replace(/[:.]/g, "-");
  const filename = `${EASYOBS_META.obsIdPrefix}diagnostics_${ts}.zip`;

  const obsLog = readLatestObsLogTail(250);
  const encoders = detectHardwareEncoders(process.platform);

  const safeConfigSummary = {
    app: EASYOBS_META,
    activeBrandId: input.activeBrandId,
    brands: input.brands,
    activeSessionsCount: input.activeSessionsCount,
    tokens: input.tokenSummary,
    cleanDirtyRecordingMode: input.production.cleanDirtyRecordingMode,
    rtmpDestinations: input.production.rtmpDestinations.map((d) => ({
      id: d.id,
      name: d.name,
      platform: d.platform,
      rtmpUrl: redactSecrets(d.rtmpUrl),
      hasStreamKey: Boolean(d.streamKeyMasked),
      enabled: d.enabled
    })),
    srt: {
      enabled: input.production.srt.enabled,
      signalStatus: input.production.srt.signalStatus,
      fallbackSlateActive: input.production.srt.fallbackSlateActive,
      listenUrl: redactSecrets(input.production.srt.listenUrl)
    },
    captions: {
      enabled: input.production.captions.enabled,
      language: input.production.captions.language,
      provider: input.production.captions.provider
    }
  };

  const readme = [
    `easyOBS Diagnostic Support Bundle`,
    `=================================`,
    `App      : ${EASYOBS_META.appName} v${EASYOBS_META.version} (${EASYOBS_META.appId})`,
    `Author   : ${EASYOBS_META.authorName} (${EASYOBS_META.authorId})`,
    `Generated: ${new Date().toISOString()}`,
    `OS       : ${input.system.platform} (${input.system.arch})`,
    `Node.js  : ${input.system.nodeVersion}`,
    `FFmpeg   : ${input.system.ffmpegAvailable ? "Available" : "Not detected"}`,
    `OBS Log  : ${obsLog.foundPath}`,
    ``,
    `SECURITY NOTE: All OBS passwords, RTMP stream keys, and kawsar_tok_* access`,
    `tokens have been automatically excluded and redacted before packaging.`
  ].join("\n");

  const entries = [
    { name: "README.txt", content: redactSecrets(readme) },
    {
      name: "system_info.json",
      content: redactSecrets(
        JSON.stringify(
          {
            system: input.system,
            hardwareEncoders: encoders,
            obsConfigCandidates: getObsConfigCandidates()
          },
          null,
          2
        )
      )
    },
    {
      name: "health_snapshot.json",
      content: redactSecrets(
        JSON.stringify(
          {
            obsTelemetry: input.obsTelemetry,
            updateStatus: input.updateStatus
          },
          null,
          2
        )
      )
    },
    {
      name: "config_summary.json",
      content: redactSecrets(JSON.stringify(safeConfigSummary, null, 2))
    },
    {
      name: "audit_logs.json",
      content: redactSecrets(JSON.stringify(input.auditLogs, null, 2))
    },
    {
      name: "obs_logs_tail.txt",
      content: obsLog.content
    }
  ];

  return {
    filename,
    buffer: buildZipArchive(entries),
    entryNames: entries.map((e) => e.name)
  };
}
