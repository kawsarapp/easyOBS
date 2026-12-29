import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export type DependencyId = "node" | "ffmpeg" | "obs" | "cloudflared" | "tailscale" | "git";

export type DependencyInstallState =
  | "idle"
  | "installing"
  | "installed"
  | "manual_required"
  | "error";

export interface DependencyStatus {
  id: DependencyId;
  name: string;
  purposeBn: string;
  required: boolean;
  installed: boolean;
  version: string;
  binaryPath: string;
  canAutoInstall: boolean;
  installCommand: string;
  installCommandWin: string;
  installCommandLinux: string;
  installState: DependencyInstallState;
  lastLog: string;
  lastError: string;
}

export interface DependencyHealthReport {
  platform: NodeJS.Platform;
  checkedAt: number;
  summary: {
    total: number;
    installedCount: number;
    missingRequiredCount: number;
    allRequiredReady: boolean;
  };
  dependencies: DependencyStatus[];
}

interface DependencySpec {
  id: DependencyId;
  name: string;
  purposeBn: string;
  required: boolean;
  wingetId: string;
  installCommandWin: string;
  installCommandLinux: string;
}

const DEPENDENCY_SPECS: readonly DependencySpec[] = [
  {
    id: "node",
    name: "Node.js Runtime (22.13+ / 24 LTS)",
    purposeBn: "easyOBS সার্ভার, WebSocket ও বিল্ট-ইন SQLite ইঞ্জিন",
    required: true,
    wingetId: "OpenJS.NodeJS.LTS",
    installCommandWin: "winget install --id OpenJS.NodeJS.LTS -e --accept-package-agreements",
    installCommandLinux: "sudo apt-get update && sudo apt-get install -y nodejs"
  },
  {
    id: "ffmpeg",
    name: "FFmpeg Media Engine",
    purposeBn: "৯:১৬ রিলস ক্লিপ, বাংলা ASS ক্যাপশন বার্ন-ইন, WebM Stinger ও মাল্টি-RTMP",
    required: true,
    wingetId: "Gyan.FFmpeg",
    installCommandWin: "winget install --id Gyan.FFmpeg -e --accept-package-agreements",
    installCommandLinux: "sudo apt-get update && sudo apt-get install -y ffmpeg"
  },
  {
    id: "obs",
    name: "OBS Studio (v28+ WebSocket v5)",
    purposeBn: "মূল ব্রডকাস্ট স্টুডিও, সিন অটো-সেটআপ, অডিও প্রিসেট ও স্লো-মো রিপ্লে",
    required: true,
    wingetId: "OBSProject.OBSStudio",
    installCommandWin: "winget install --id OBSProject.OBSStudio -e --accept-package-agreements",
    installCommandLinux: "sudo apt-get update && sudo apt-get install -y obs-studio"
  },
  {
    id: "cloudflared",
    name: "Cloudflare Tunnel (cloudflared)",
    purposeBn: "পোর্ট-ফরওয়ার্ডিং ছাড়াই ১-ক্লিক ৪জি পাবলিক HTTPS টানেল",
    required: false,
    wingetId: "Cloudflare.cloudflared",
    installCommandWin: "winget install --id Cloudflare.cloudflared -e --accept-package-agreements",
    installCommandLinux:
      "mkdir -p ~/.local/bin && curl -fsSL https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64 -o ~/.local/bin/cloudflared && chmod +x ~/.local/bin/cloudflared"
  },
  {
    id: "tailscale",
    name: "Tailscale HTTPS Funnel",
    purposeBn: "বিকল্প ৪জি প্রাইভেট/পাবলিক রিমোট নেটওয়ার্ক টানেল",
    required: false,
    wingetId: "Tailscale.Tailscale",
    installCommandWin: "winget install --id Tailscale.Tailscale -e --accept-package-agreements",
    installCommandLinux: "curl -fsSL https://tailscale.com/install.sh | sh"
  },
  {
    id: "git",
    name: "Git Version Control",
    purposeBn: "GitHub থেকে সরাসরি নতুন আপডেট Pull করার জন্য",
    required: false,
    wingetId: "Git.Git",
    installCommandWin: "winget install --id Git.Git -e --accept-package-agreements",
    installCommandLinux: "sudo apt-get update && sudo apt-get install -y git"
  }
] as const;

function probeCommand(bin: string, args: string[]): { ok: boolean; output: string } {
  try {
    const res = spawnSync(bin, args, { timeout: 2500, shell: false, encoding: "utf8" });
    const out = `${res.stdout ?? ""}\n${res.stderr ?? ""}`.trim();
    return { ok: res.status === 0, output: out };
  } catch {
    return { ok: false, output: "" };
  }
}

function firstVersionLine(raw: string): string {
  const line = raw.split(/\r?\n/).find((l) => l.trim().length > 0) ?? "";
  return line.trim().slice(0, 90);
}

function detectTool(id: DependencyId): { installed: boolean; version: string; binaryPath: string } {
  if (id === "node") {
    return { installed: true, version: process.version, binaryPath: process.execPath };
  }

  if (id === "ffmpeg") {
    const p = probeCommand("ffmpeg", ["-version"]);
    if (p.ok) {
      const m = p.output.match(/ffmpeg version\s+([^\s]+)/i);
      return { installed: true, version: m?.[1] ?? firstVersionLine(p.output), binaryPath: "ffmpeg" };
    }
    return { installed: false, version: "", binaryPath: "" };
  }

  if (id === "git") {
    const p = probeCommand("git", ["--version"]);
    if (p.ok) {
      return { installed: true, version: firstVersionLine(p.output), binaryPath: "git" };
    }
    return { installed: false, version: "", binaryPath: "" };
  }

  if (id === "obs") {
    if (process.platform === "win32") {
      const winCandidates = [
        path.join(process.env["ProgramFiles"] ?? "C:\\Program Files", "obs-studio", "bin", "64bit", "obs64.exe"),
        path.join(process.env["ProgramFiles(x86)"] ?? "C:\\Program Files (x86)", "obs-studio", "bin", "64bit", "obs64.exe")
      ];
      for (const c of winCandidates) {
        if (fs.existsSync(c)) {
          return { installed: true, version: "Windows OBS Studio", binaryPath: c };
        }
      }
      const p = probeCommand("obs64", ["--version"]);
      if (p.ok) return { installed: true, version: firstVersionLine(p.output), binaryPath: "obs64" };
      return { installed: false, version: "", binaryPath: "" };
    }

    const nativeObs = probeCommand("obs", ["--version"]);
    if (nativeObs.ok) {
      return { installed: true, version: firstVersionLine(nativeObs.output), binaryPath: "obs" };
    }
    const flatpakObs = probeCommand("flatpak", ["info", "com.obsproject.Studio"]);
    if (flatpakObs.ok) {
      const ver = flatpakObs.output.match(/Version:\s*([^\s]+)/i)?.[1] ?? "Flatpak";
      return { installed: true, version: `Flatpak ${ver}`, binaryPath: "flatpak:com.obsproject.Studio" };
    }
    return { installed: false, version: "", binaryPath: "" };
  }

  if (id === "cloudflared") {
    const candidates =
      process.platform === "win32"
        ? [
            "cloudflared",
            path.join(process.env["ProgramFiles"] ?? "C:\\Program Files", "cloudflared", "cloudflared.exe"),
            path.join(os.homedir(), ".local", "bin", "cloudflared.exe")
          ]
        : [
            "cloudflared",
            path.join(os.homedir(), ".local", "bin", "cloudflared"),
            "/usr/local/bin/cloudflared",
            "/usr/bin/cloudflared"
          ];

    for (const c of candidates) {
      if (c !== "cloudflared" && !fs.existsSync(c)) continue;
      const p = probeCommand(c, ["--version"]);
      if (p.ok) {
        return { installed: true, version: firstVersionLine(p.output), binaryPath: c };
      }
    }
    return { installed: false, version: "", binaryPath: "" };
  }

  if (id === "tailscale") {
    const p = probeCommand("tailscale", ["--version"]);
    if (p.ok) {
      return { installed: true, version: firstVersionLine(p.output), binaryPath: "tailscale" };
    }
    return { installed: false, version: "", binaryPath: "" };
  }

  return { installed: false, version: "", binaryPath: "" };
}

/**
 * Cross-platform Dependency Health Checker & Safe Allowlisted 1-Click Installer.
 * Checks Node.js, FFmpeg, OBS Studio, cloudflared, Tailscale & Git on Windows & Linux,
 * and supports safe non-shell allowlisted auto-installation from the Health tab.
 */
export class DependencyHealthService {
  private readonly states = new Map<
    DependencyId,
    { installState: DependencyInstallState; lastLog: string; lastError: string }
  >();

  private canAutoInstallOnCurrentOs(id: DependencyId): boolean {
    if (process.platform === "win32") {
      return probeCommand("winget", ["--version"]).ok;
    }
    if (id === "cloudflared") return true; // User-local ~/.local/bin download — zero sudo!
    if (id === "obs" && probeCommand("flatpak", ["--version"]).ok) return true; // User-level Flatpak — zero sudo!
    return probeCommand("pkexec", ["--version"]).ok;
  }

  scanAll(): DependencyHealthReport {
    const dependencies: DependencyStatus[] = DEPENDENCY_SPECS.map((spec) => {
      const detected = detectTool(spec.id);
      const runtime = this.states.get(spec.id);
      const installState: DependencyInstallState =
        runtime?.installState === "installing"
          ? "installing"
          : detected.installed
            ? "installed"
            : runtime?.installState ?? "idle";

      return {
        id: spec.id,
        name: spec.name,
        purposeBn: spec.purposeBn,
        required: spec.required,
        installed: detected.installed,
        version: detected.version,
        binaryPath: detected.binaryPath,
        canAutoInstall: this.canAutoInstallOnCurrentOs(spec.id),
        installCommand:
          process.platform === "win32" ? spec.installCommandWin : spec.installCommandLinux,
        installCommandWin: spec.installCommandWin,
        installCommandLinux: spec.installCommandLinux,
        installState,
        lastLog: runtime?.lastLog ?? "",
        lastError: detected.installed ? "" : runtime?.lastError ?? ""
      };
    });

    const installedCount = dependencies.filter((d) => d.installed).length;
    const missingRequiredCount = dependencies.filter((d) => d.required && !d.installed).length;

    return {
      platform: process.platform,
      checkedAt: Date.now(),
      summary: {
        total: dependencies.length,
        installedCount,
        missingRequiredCount,
        allRequiredReady: missingRequiredCount === 0
      },
      dependencies
    };
  }

  async installDependency(
    id: DependencyId,
    options?: { dryRun?: boolean }
  ): Promise<{
    started: boolean;
    status: DependencyInstallState;
    message: string;
    report: DependencyHealthReport;
  }> {
    const spec = DEPENDENCY_SPECS.find((s) => s.id === id);
    if (!spec) {
      return {
        started: false,
        status: "error",
        message: "Unknown dependency ID",
        report: this.scanAll()
      };
    }

    const current = detectTool(id);
    if (current.installed) {
      this.states.set(id, {
        installState: "installed",
        lastLog: `ইতিমধ্যে ইনস্টল আছে (${current.version})`,
        lastError: ""
      });
      return {
        started: false,
        status: "installed",
        message: `${spec.name} ইতিমধ্যে ইনস্টল আছে (${current.version})`,
        report: this.scanAll()
      };
    }

    if (options?.dryRun) {
      const cmd = process.platform === "win32" ? spec.installCommandWin : spec.installCommandLinux;
      this.states.set(id, {
        installState: "manual_required",
        lastLog: `ড্রাই-রান ইনস্টল কমান্ড প্রস্তুত: ${cmd}`,
        lastError: ""
      });
      return {
        started: false,
        status: "manual_required",
        message: `ড্রাই-রান কমান্ড প্রস্তুত: ${cmd}`,
        report: this.scanAll()
      };
    }

    // 1. Windows: use winget with strict allowlisted package ID
    if (process.platform === "win32") {
      if (!probeCommand("winget", ["--version"]).ok) {
        this.states.set(id, {
          installState: "manual_required",
          lastLog: spec.installCommandWin,
          lastError: "winget পাওয়া যায়নি — Microsoft Store থেকে App Installer আপডেট করুন"
        });
        return {
          started: false,
          status: "manual_required",
          message: "winget পাওয়া যায়নি — ম্যানুয়াল কমান্ড কপি করে চালান",
          report: this.scanAll()
        };
      }

      return this.spawnManagedInstall(
        id,
        "winget",
        [
          "install",
          "--id",
          spec.wingetId,
          "-e",
          "--accept-package-agreements",
          "--accept-source-agreements"
        ],
        `${spec.name} Windows winget দিয়ে ইনস্টল শুরু হয়েছে...`
      );
    }

    // 2. Linux: cloudflared direct user-local binary install (zero sudo!)
    if (id === "cloudflared") {
      this.states.set(id, {
        installState: "installing",
        lastLog: "~/.local/bin/cloudflared ডাউনলোড হচ্ছে...",
        lastError: ""
      });
      const archSlug = process.arch === "arm64" ? "arm64" : "amd64";
      const dlUrl = `https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-${archSlug}`;
      try {
        const res = await fetch(dlUrl, { signal: AbortSignal.timeout(30_000) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const buf = Buffer.from(await res.arrayBuffer());
        const binDir = path.join(os.homedir(), ".local", "bin");
        fs.mkdirSync(binDir, { recursive: true });
        const dest = path.join(binDir, "cloudflared");
        fs.writeFileSync(dest, buf);
        fs.chmodSync(dest, 0o755);
        this.states.set(id, {
          installState: "installed",
          lastLog: `সফলভাবে ইনস্টল হয়েছে: ${dest}`,
          lastError: ""
        });
        return {
          started: true,
          status: "installed",
          message: "cloudflared সফলভাবে ~/.local/bin-এ ইনস্টল হয়েছে!",
          report: this.scanAll()
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Download failed";
        this.states.set(id, {
          installState: "error",
          lastLog: "",
          lastError: `ডাউনলোড ব্যর্থ: ${msg}`
        });
        return {
          started: false,
          status: "error",
          message: `cloudflared ডাউনলোড ব্যর্থ: ${msg}`,
          report: this.scanAll()
        };
      }
    }

    // 3. Linux: OBS Studio via user-level Flatpak if available (zero sudo!)
    if (id === "obs" && probeCommand("flatpak", ["--version"]).ok) {
      return this.spawnManagedInstall(
        id,
        "flatpak",
        ["install", "--user", "-y", "flathub", "com.obsproject.Studio"],
        "OBS Studio (Flatpak --user) ব্যাকগ্রাউন্ডে ইনস্টল শুরু হয়েছে..."
      );
    }

    // 4. Linux system packages via graphical pkexec + apt-get (never hangs on hidden TTY sudo!)
    const aptPkgMap: Partial<Record<DependencyId, string>> = {
      ffmpeg: "ffmpeg",
      obs: "obs-studio",
      git: "git",
      node: "nodejs"
    };
    const aptPkg = aptPkgMap[id];
    if (aptPkg && probeCommand("pkexec", ["--version"]).ok && probeCommand("apt-get", ["--version"]).ok) {
      return this.spawnManagedInstall(
        id,
        "pkexec",
        ["apt-get", "install", "-y", aptPkg],
        `${spec.name} ইনস্টলের জন্য সিস্টেম পাসওয়ার্ড পপআপ পাঠানো হয়েছে...`
      );
    }

    // Graceful fallback: return exact 1-click copyable terminal command
    this.states.set(id, {
      installState: "manual_required",
      lastLog: spec.installCommandLinux,
      lastError: "অটো-ইনস্টলারের জন্য সিস্টেম পারমিশন প্রয়োজন — কমান্ড কপি করে টার্মিনালে চালান"
    });
    return {
      started: false,
      status: "manual_required",
      message: `টার্মিনালে এই কমান্ডটি চালান: ${spec.installCommandLinux}`,
      report: this.scanAll()
    };
  }

  private spawnManagedInstall(
    id: DependencyId,
    bin: string,
    args: string[],
    startMsg: string
  ): {
    started: boolean;
    status: DependencyInstallState;
    message: string;
    report: DependencyHealthReport;
  } {
    this.states.set(id, {
      installState: "installing",
      lastLog: startMsg,
      lastError: ""
    });

    const proc = spawn(bin, args, { shell: false });
    let tail = "";
    const collect = (chunk: Buffer) => {
      tail = `${tail}${chunk.toString()}`.slice(-320);
      this.states.set(id, {
        installState: "installing",
        lastLog: tail.trim() || startMsg,
        lastError: ""
      });
    };
    proc.stdout.on("data", collect);
    proc.stderr.on("data", collect);
    proc.on("error", (err) => {
      this.states.set(id, {
        installState: "error",
        lastLog: tail.trim(),
        lastError: err.message
      });
    });
    proc.on("close", (code) => {
      if (code === 0) {
        this.states.set(id, {
          installState: "installed",
          lastLog: "ইনস্টলেশন সফলভাবে সম্পন্ন হয়েছে!",
          lastError: ""
        });
      } else {
        this.states.set(id, {
          installState: "error",
          lastLog: tail.trim(),
          lastError: `ইনস্টলার বন্ধ হয়েছে (code=${code ?? "signal"})`
        });
      }
    });

    return {
      started: true,
      status: "installing",
      message: startMsg,
      report: this.scanAll()
    };
  }
}
