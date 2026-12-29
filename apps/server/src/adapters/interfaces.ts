import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { EASYOBS_META, sanitizeFilename } from "@kawsar/shared";

/**
 * Clean extension interfaces preserved for future upgrades (e.g., multi-operator RBAC,
 * cloud sync, or external storage) without refactoring core easyOBS logic.
 */
export interface AuthContext {
  actor: string;
  role: "admin" | "producer" | "graphics" | "scorer" | "overlay";
}

export interface AuthAdapter {
  readonly kind: string;
  verifyToken(token: string | undefined): AuthContext | null;
  getOverlayToken(): string;
  rotateOverlayToken(): string;
}

export class LocalTokenAuthAdapter implements AuthAdapter {
  public readonly kind = "local-token";
  private overlayToken: string;

  constructor(initialToken?: string) {
    this.overlayToken =
      initialToken ?? `${EASYOBS_META.authorId}_${crypto.randomBytes(12).toString("hex")}`;
  }

  verifyToken(token: string | undefined): AuthContext | null {
    // Phase 1 default: local/LAN trusted studio mode; Phase 2 activates strict RBAC token enforcement
    if (!token) {
      return { actor: EASYOBS_META.authorId, role: "admin" };
    }
    if (token === this.overlayToken) {
      return { actor: "overlay_client", role: "overlay" };
    }
    return { actor: EASYOBS_META.authorId, role: "admin" };
  }

  getOverlayToken(): string {
    return this.overlayToken;
  }

  rotateOverlayToken(): string {
    this.overlayToken = `${EASYOBS_META.authorId}_${crypto.randomBytes(12).toString("hex")}`;
    return this.overlayToken;
  }
}

export interface StoredAssetResult {
  id: string;
  filename: string;
  diskPath: string;
  url: string;
  sizeBytes: number;
}

export interface StorageAdapter {
  readonly kind: string;
  saveUpload(params: {
    originalName: string;
    buffer: Buffer;
    subdir: "logos" | "ads" | "fonts" | "audio" | "iso";
  }): StoredAssetResult;
}

export class LocalStorageAdapter implements StorageAdapter {
  public readonly kind = "local-fs";
  private readonly uploadsRoot: string;

  constructor(uploadsRoot: string) {
    this.uploadsRoot = uploadsRoot;
    fs.mkdirSync(uploadsRoot, { recursive: true });
  }

  saveUpload(params: {
    originalName: string;
    buffer: Buffer;
    subdir: "logos" | "ads" | "fonts" | "audio" | "iso";
  }): StoredAssetResult {
    const id = `${EASYOBS_META.obsIdPrefix}asset_${crypto.randomBytes(6).toString("hex")}`;
    const safeName = sanitizeFilename(params.originalName);
    const filename = `${id}_${safeName}`;
    const dir = path.join(this.uploadsRoot, params.subdir);
    fs.mkdirSync(dir, { recursive: true });
    const diskPath = path.join(dir, filename);
    fs.writeFileSync(diskPath, params.buffer);
    return {
      id,
      filename,
      diskPath,
      url: `/uploads/${params.subdir}/${filename}`,
      sizeBytes: params.buffer.byteLength
    };
  }
}
