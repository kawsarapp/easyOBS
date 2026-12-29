import { EASYOBS_META, ObsTelemetry, sanitizeText } from "@kawsar/shared";

export interface ReleaseManifest {
  version: string;
  releaseDate: string;
  notes: string;
  windowsUrl: string;
  linuxDebUrl: string;
  linuxAppImageUrl: string;
}

export interface UpdateStatus {
  currentVersion: string;
  latestVersion: string;
  updateAvailable: boolean;
  checkedAt: number;
  source: "local_baseline" | "remote_manifest" | "manual_check";
  broadcastBusy: boolean;
  busyReason: string;
  deferredUntilIdle: boolean;
  pendingVersion: string | null;
  releaseNotes: string;
  downloadUrls: {
    windows: string;
    linuxDeb: string;
    linuxAppImage: string;
  };
}

export function compareSemver(a: string, b: string): number {
  const pa = a.replace(/^v/i, "").split(".").map((n) => Number.parseInt(n, 10) || 0);
  const pb = b.replace(/^v/i, "").split(".").map((n) => Number.parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff > 0 ? 1 : -1;
  }
  return 0;
}

/**
 * Safe Idle Auto-Updater (F-PROD-19).
 * Strictly blocks any update installation or server restart while OBS is actively
 * streaming or recording so an On-Air broadcast can NEVER be interrupted.
 */
export class SafeIdleUpdateService {
  private latestManifest: ReleaseManifest = {
    version: EASYOBS_META.version,
    releaseDate: "2026-12-28",
    notes: "easyOBS v1.0.0 Production Release (Windows & Linux) — by Kawsar",
    windowsUrl: "",
    linuxDebUrl: "",
    linuxAppImageUrl: ""
  };
  private checkedAt = Date.now();
  private source: UpdateStatus["source"] = "local_baseline";
  private deferredUntilIdle = false;
  private simulatedLiveLock = false;

  setSimulatedLiveLock(active: boolean): void {
    this.simulatedLiveLock = active;
  }

  getBroadcastLockState(telemetry: ObsTelemetry): { busy: boolean; reason: string } {
    if (telemetry.streaming && telemetry.recording) {
      return {
        busy: true,
        reason: "OBS-এ লাইভ স্ট্রিমিং ও রেকর্ডিং দুটোই চালু আছে — আপডেট লক করা হয়েছে"
      };
    }
    if (telemetry.streaming) {
      return {
        busy: true,
        reason: "OBS-এ লাইভ স্ট্রিমিং চালু আছে — অন-এয়ার চলাকালীন আপডেট/রিস্টার্ট নিষিদ্ধ"
      };
    }
    if (telemetry.recording) {
      return {
        busy: true,
        reason: "OBS-এ রেকর্ডিং চালু আছে — রেকর্ডিং শেষ হলে আপডেট করা যাবে"
      };
    }
    if (this.simulatedLiveLock) {
      return {
        busy: true,
        reason: "সিমুলেটেড অন-এয়ার সেফটি লক সক্রিয় — আইডল না হওয়া পর্যন্ত আপডেট ব্লক"
      };
    }
    return { busy: false, reason: "" };
  }

  getStatus(telemetry: ObsTelemetry): UpdateStatus {
    const lock = this.getBroadcastLockState(telemetry);
    const updateAvailable = compareSemver(this.latestManifest.version, EASYOBS_META.version) > 0;
    return {
      currentVersion: EASYOBS_META.version,
      latestVersion: this.latestManifest.version,
      updateAvailable,
      checkedAt: this.checkedAt,
      source: this.source,
      broadcastBusy: lock.busy,
      busyReason: lock.reason,
      deferredUntilIdle: this.deferredUntilIdle,
      pendingVersion: this.deferredUntilIdle ? this.latestManifest.version : null,
      releaseNotes: this.latestManifest.notes,
      downloadUrls: {
        windows: this.latestManifest.windowsUrl,
        linuxDeb: this.latestManifest.linuxDebUrl,
        linuxAppImage: this.latestManifest.linuxAppImageUrl
      }
    };
  }

  async checkForUpdates(params: {
    telemetry: ObsTelemetry;
    manifestUrl?: string;
    overrideManifest?: Partial<ReleaseManifest>;
  }): Promise<UpdateStatus> {
    this.checkedAt = Date.now();

    if (params.overrideManifest?.version) {
      this.latestManifest = {
        ...this.latestManifest,
        version: sanitizeText(params.overrideManifest.version, 30),
        releaseDate: sanitizeText(params.overrideManifest.releaseDate ?? "2026-12-28", 30),
        notes: sanitizeText(
          params.overrideManifest.notes ?? "নতুন আপডেট পাওয়া গেছে",
          400
        ),
        windowsUrl: sanitizeText(params.overrideManifest.windowsUrl ?? "", 300),
        linuxDebUrl: sanitizeText(params.overrideManifest.linuxDebUrl ?? "", 300),
        linuxAppImageUrl: sanitizeText(params.overrideManifest.linuxAppImageUrl ?? "", 300)
      };
      this.source = "manual_check";
      return this.getStatus(params.telemetry);
    }

    const url = params.manifestUrl?.trim() || process.env["EASYOBS_UPDATE_MANIFEST_URL"]?.trim();
    if (url && /^https?:\/\//i.test(url)) {
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
        if (res.ok) {
          const data = (await res.json()) as Partial<ReleaseManifest>;
          if (typeof data.version === "string" && data.version.trim()) {
            this.latestManifest = {
              version: sanitizeText(data.version, 30),
              releaseDate: sanitizeText(data.releaseDate ?? "", 30),
              notes: sanitizeText(data.notes ?? "", 400),
              windowsUrl: sanitizeText(data.windowsUrl ?? "", 300),
              linuxDebUrl: sanitizeText(data.linuxDebUrl ?? "", 300),
              linuxAppImageUrl: sanitizeText(data.linuxAppImageUrl ?? "", 300)
            };
            this.source = "remote_manifest";
          }
        }
      } catch {
        // Offline-first: gracefully keep local baseline without throwing
      }
    }

    return this.getStatus(params.telemetry);
  }

  attemptApplyUpdate(telemetry: ObsTelemetry): {
    allowed: boolean;
    blockedByLive: boolean;
    message: string;
    status: UpdateStatus;
  } {
    const lock = this.getBroadcastLockState(telemetry);
    if (lock.busy) {
      this.deferredUntilIdle = true;
      return {
        allowed: false,
        blockedByLive: true,
        message: `${lock.reason}। স্ট্রিম/রেকর্ডিং শেষ হলে স্বয়ংক্রিয়ভাবে আইডল অবস্থায় আপডেট প্রযোজ্য হবে।`,
        status: this.getStatus(telemetry)
      };
    }

    const updateAvailable = compareSemver(this.latestManifest.version, EASYOBS_META.version) > 0;
    this.deferredUntilIdle = false;
    return {
      allowed: true,
      blockedByLive: false,
      message: updateAvailable
        ? `OBS আইডল আছে — v${this.latestManifest.version} আপডেট ইনস্টল করার জন্য নিরাপদ!`
        : `আপনার easyOBS (v${EASYOBS_META.version}) সর্বশেষ ভার্সনে আছে এবং সিস্টেম আইডল।`,
      status: this.getStatus(telemetry)
    };
  }
}
