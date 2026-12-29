import React, { useEffect, useState } from "react";
import { Copy, KeyRound, RefreshCw, ShieldBan, Users } from "lucide-react";
import { ConnectedClientInfo, OperatorRole, ScopedTokenInfo } from "@kawsar/shared";
import { apiFetch } from "../api.js";

interface AuditEntry {
  id: number;
  actor: string;
  action: string;
  summary: string;
  createdAt: number;
}

interface Props {
  copyText: (text: string, label: string) => Promise<void>;
  notify: (msg: string) => void;
}

export function SecurityAndAuditTab({ copyText, notify }: Props) {
  const [tokens, setTokens] = useState<ScopedTokenInfo[]>([]);
  const [sessions, setSessions] = useState<ConnectedClientInfo[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditEntry[]>([]);
  const [label, setLabel] = useState("");
  const [role, setRole] = useState<OperatorRole>("producer");
  const [expiresHours, setExpiresHours] = useState<number>(24);
  const [auditFilter, setAuditFilter] = useState("");

  const refreshAll = async () => {
    const [tRes, sRes, aRes] = await Promise.all([
      apiFetch("/api/v1/security/tokens"),
      apiFetch("/api/v1/security/sessions"),
      apiFetch(`/api/v1/audit${auditFilter ? `?action=${encodeURIComponent(auditFilter)}` : ""}`)
    ]);
    if (tRes.ok) setTokens(((await tRes.json()) as { tokens: ScopedTokenInfo[] }).tokens);
    if (sRes.ok)
      setSessions(((await sRes.json()) as { sessions: ConnectedClientInfo[] }).sessions);
    if (aRes.ok) setAuditLogs(((await aRes.json()) as { logs: AuditEntry[] }).logs);
  };

  useEffect(() => {
    void refreshAll();
  }, [auditFilter]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div className="eo-grid-2">
        {/* RBAC Expiring Tokens (F-PROD-14, F-CTRL-04) */}
        <div className="eo-card">
          <h3>
            <KeyRound size={16} /> রোল-বেজড এক্সপায়ারিং টোকেন ও রিভোক কন্ট্রোল
          </h3>
          <div className="eo-row">
            <input
              className="eo-input"
              style={{ flex: "1 1 180px" }}
              placeholder="অপারেটরের নাম (যেমন: রাকিব)"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
            <select
              className="eo-select"
              style={{ width: 165 }}
              value={role}
              onChange={(e) => setRole(e.target.value as OperatorRole)}
            >
              <option value="producer">Producer (সব)</option>
              <option value="graphics">Graphics (Preview+Ad)</option>
              <option value="host">Host (SFX)</option>
              <option value="scorer">Scorer (Sports)</option>
              <option value="overlay">Overlay (Read-Only)</option>
              <option value="admin">Admin</option>
            </select>
            <input
              type="number"
              className="eo-input"
              style={{ width: 85 }}
              min={0}
              max={720}
              value={expiresHours}
              onChange={(e) => setExpiresHours(Number(e.target.value) || 0)}
              title="কত ঘণ্টা মেয়াদ (0 = মেয়াদহীন)"
            />
            <span style={{ fontSize: 12, color: "#94a3b8" }}>ঘণ্টা</span>
            <button
              className="eo-btn primary"
              onClick={async () => {
                if (!label.trim()) {
                  notify("অপারেটরের নাম দিন");
                  return;
                }
                const res = await apiFetch("/api/v1/security/tokens", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    label: label.trim(),
                    role,
                    expiresInHours: expiresHours > 0 ? expiresHours : null
                  })
                });
                if (res.ok) {
                  const data = (await res.json()) as { tokens: ScopedTokenInfo[] };
                  setTokens(data.tokens);
                  setLabel("");
                  notify("সিকিউর এক্সপায়ারিং টোকেন তৈরি হয়েছে");
                }
              }}
            >
              টোকেন তৈরি
            </button>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {tokens.length === 0 ? (
              <p style={{ fontSize: 12, color: "#94a3b8" }}>
                এখনো কোনো রিমোট অপারেটর টোকেন তৈরি হয়নি।
              </p>
            ) : (
              tokens.map((t) => {
                const revoked = t.revokedAt !== null;
                const expired = t.expiresAt !== null && Date.now() > t.expiresAt;
                const shareUrl = `${window.location.origin}/?token=${t.token}`;
                return (
                  <div key={t.token} className="eo-list-item">
                    <span className={`eo-pill ${revoked || expired ? "live" : "ok"}`}>
                      {t.role}
                    </span>
                    <span style={{ fontWeight: 700 }}>{t.label}</span>
                    <span className="eo-code" style={{ maxWidth: 180 }}>
                      {t.token.slice(0, 18)}...
                    </span>
                    {!revoked && !expired ? (
                      <>
                        <button
                          className="eo-btn"
                          aria-label="টোকেন লিংক কপি করুন"
                          onClick={() => void copyText(shareUrl, `${t.label} লিংক`)}
                        >
                          <Copy size={13} /> লিংক
                        </button>
                        <button
                          className="eo-btn danger"
                          onClick={async () => {
                            const res = await apiFetch(
                              `/api/v1/security/tokens/${t.token}/revoke`,
                              { method: "POST" }
                            );
                            if (res.ok) {
                              const data = (await res.json()) as {
                                tokens: ScopedTokenInfo[];
                                sessions: ConnectedClientInfo[];
                                kickedSessions: number;
                              };
                              setTokens(data.tokens);
                              setSessions(data.sessions);
                              notify(`টোকেন রিভোক হয়েছে (${data.kickedSessions} সেশন ডিসকানেক্ট)`);
                            }
                          }}
                        >
                          <ShieldBan size={13} /> Revoke
                        </button>
                      </>
                    ) : (
                      <span className="eo-pill live">
                        {revoked ? "Revoked" : "Expired"}
                      </span>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Connected Devices / Sessions Manager (F-PROD-16) */}
        <div className="eo-card">
          <div className="eo-row" style={{ justifyContent: "space-between" }}>
            <h3>
              <Users size={16} /> কানেক্টেড ডিভাইস ও সেশন ({sessions.length})
            </h3>
            <button className="eo-btn" onClick={() => void refreshAll()}>
              <RefreshCw size={14} /> রিফ্রেশ
            </button>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {sessions.map((s) => (
              <div key={s.sessionId} className="eo-list-item">
                <span className="eo-pill ok">{s.clientType}</span>
                <span className="eo-pill">{s.role}</span>
                <span style={{ flex: "1 1 120px" }}>
                  <strong>{s.actor}</strong> ({s.ip})
                </span>
                <button
                  className="eo-btn danger"
                  onClick={async () => {
                    const res = await apiFetch(
                      `/api/v1/security/sessions/${s.sessionId}/kick`,
                      { method: "POST" }
                    );
                    if (res.ok) {
                      const data = (await res.json()) as { sessions: ConnectedClientInfo[] };
                      setSessions(data.sessions);
                      notify("ডিভাইস ডিসকানেক্ট করা হয়েছে");
                    }
                  }}
                >
                  Kick
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Filterable Audit Trail */}
      <div className="eo-card">
        <div className="eo-row" style={{ justifyContent: "space-between" }}>
          <h3>ব্রডকাস্ট অডিট লগ</h3>
          <div className="eo-row">
            <select
              className="eo-select"
              style={{ width: "auto" }}
              value={auditFilter}
              onChange={(e) => setAuditFilter(e.target.value)}
            >
              <option value="">সব অ্যাকশন</option>
              <option value="live:">On-Air / Undo / Panic</option>
              <option value="brand:">Brand Switch</option>
              <option value="rundown:">Rundown</option>
              <option value="ads:">Ads</option>
              <option value="sfx:">Soundboard</option>
              <option value="security:">Security</option>
            </select>
            <button
              className="eo-btn"
              aria-label="অডিট লগ রিফ্রেশ করুন"
              title="অডিট লগ রিফ্রেশ করুন"
              onClick={() => void refreshAll()}
            >
              <RefreshCw size={14} />
            </button>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {auditLogs.map((entry) => (
            <div key={entry.id} className="eo-list-item">
              <span className="eo-pill">{entry.actor}</span>
              <span className="eo-pill ok">{entry.action}</span>
              <span style={{ flex: "1 1 200px", minWidth: 160 }}>{entry.summary}</span>
              <span style={{ fontSize: 11, color: "#94a3b8", whiteSpace: "nowrap" }}>
                {new Date(entry.createdAt).toLocaleTimeString()}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
