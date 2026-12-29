import crypto from "node:crypto";
import {
  ConnectedClientInfo,
  EASYOBS_META,
  OperatorRole,
  OperatorRoleSchema,
  ScopedTokenInfo,
  sanitizeText
} from "@kawsar/shared";
import { EasyObsDatabase } from "../db/database.js";

export interface ActiveWsSession {
  info: ConnectedClientInfo;
  tokenUsed?: string;
  close: (reason: string) => void;
}

const ROLE_CAPABILITIES: Record<OperatorRole, Set<string>> = {
  admin: new Set(["preview", "live", "undo", "panic", "ads", "obs", "security", "brands", "sfx", "studio", "guest"]),
  producer: new Set(["preview", "live", "undo", "panic", "ads", "obs", "sfx", "studio", "guest"]),
  graphics: new Set(["preview", "ads", "sfx"]),
  scorer: new Set(["sports"]),
  host: new Set(["sfx", "studio", "guest"]),
  guest: new Set(["guest"]),
  overlay: new Set([])
};

export class SecurityAndSessionService {
  private readonly db: EasyObsDatabase;
  private sessions = new Map<string, ActiveWsSession>();

  constructor(db: EasyObsDatabase) {
    this.db = db;
  }

  createToken(params: {
    label: string;
    role: OperatorRole;
    expiresInHours?: number | null;
  }): ScopedTokenInfo {
    const role = OperatorRoleSchema.parse(params.role);
    const label = sanitizeText(params.label || `${role} link`, 80);
    const token = `${EASYOBS_META.authorId}_tok_${crypto.randomBytes(14).toString("hex")}`;
    const now = Date.now();
    const expiresAt =
      params.expiresInHours && params.expiresInHours > 0
        ? now + Math.round(params.expiresInHours * 3600 * 1000)
        : null;

    this.db.db
      .prepare(
        "INSERT INTO access_tokens (token, label, role, expires_at, revoked_at, created_at) VALUES (?, ?, ?, ?, NULL, ?)"
      )
      .run(token, label, role, expiresAt, now);

    return {
      token,
      label,
      role,
      expiresAt,
      revokedAt: null,
      createdAt: now
    };
  }

  listTokens(): ScopedTokenInfo[] {
    const rows = this.db.db
      .prepare(
        "SELECT token, label, role, expires_at, revoked_at, created_at FROM access_tokens ORDER BY created_at DESC LIMIT 100"
      )
      .all() as Array<{
      token: string;
      label: string;
      role: OperatorRole;
      expires_at: number | null;
      revoked_at: number | null;
      created_at: number;
    }>;

    return rows.map((r) => ({
      token: r.token,
      label: r.label,
      role: r.role,
      expiresAt: r.expires_at,
      revokedAt: r.revoked_at,
      createdAt: r.created_at
    }));
  }

  verifyToken(token: string | undefined): {
    valid: boolean;
    role: OperatorRole;
    actor: string;
    reason?: string;
  } {
    // Localhost/trusted studio fallback when no explicit token is supplied
    if (!token) {
      return { valid: true, role: "admin", actor: EASYOBS_META.authorId };
    }

    const row = this.db.db
      .prepare(
        "SELECT token, label, role, expires_at, revoked_at FROM access_tokens WHERE token = ?"
      )
      .get(token) as
      | {
          token: string;
          label: string;
          role: OperatorRole;
          expires_at: number | null;
          revoked_at: number | null;
        }
      | undefined;

    if (!row) {
      return { valid: false, role: "overlay", actor: "unknown", reason: "Token not found" };
    }
    if (row.revoked_at !== null) {
      return { valid: false, role: "overlay", actor: row.label, reason: "Token has been revoked" };
    }
    if (row.expires_at !== null && Date.now() > row.expires_at) {
      return { valid: false, role: "overlay", actor: row.label, reason: "Token has expired" };
    }

    return { valid: true, role: row.role, actor: row.label };
  }

  canPerform(role: OperatorRole, capability: string): boolean {
    return ROLE_CAPABILITIES[role]?.has(capability) ?? false;
  }

  revokeToken(token: string): { revoked: boolean; kickedSessions: number } {
    const res = this.db.db
      .prepare("UPDATE access_tokens SET revoked_at = ? WHERE token = ? AND revoked_at IS NULL")
      .run(Date.now(), token);

    let kickedSessions = 0;
    for (const [sessionId, session] of this.sessions.entries()) {
      if (session.tokenUsed === token) {
        session.close("Access token revoked by studio admin");
        this.sessions.delete(sessionId);
        kickedSessions += 1;
      }
    }

    return { revoked: Number(res.changes ?? 0) > 0, kickedSessions };
  }

  registerSession(params: {
    clientType: ConnectedClientInfo["clientType"];
    role: OperatorRole;
    actor: string;
    ip: string;
    tokenUsed?: string;
    close: (reason: string) => void;
  }): ConnectedClientInfo {
    const sessionId = `${EASYOBS_META.obsIdPrefix}sess_${crypto.randomBytes(5).toString("hex")}`;
    const info: ConnectedClientInfo = {
      sessionId,
      clientType: params.clientType,
      role: params.role,
      actor: params.actor,
      ip: params.ip,
      connectedAt: Date.now()
    };
    this.sessions.set(sessionId, {
      info,
      tokenUsed: params.tokenUsed,
      close: params.close
    });
    return info;
  }

  unregisterSession(sessionId: string): void {
    this.sessions.delete(sessionId);
  }

  listSessions(): ConnectedClientInfo[] {
    return Array.from(this.sessions.values()).map((s) => s.info);
  }

  kickSession(sessionId: string): boolean {
    const session = this.sessions.get(sessionId);
    if (!session) return false;
    session.close("Disconnected by studio admin");
    this.sessions.delete(sessionId);
    return true;
  }
}
