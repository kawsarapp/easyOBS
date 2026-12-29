import React, { useEffect, useRef, useState } from "react";
import { FlipHorizontal2, Pause, Play, RotateCcw } from "lucide-react";
import { ProductionToolsState, WsServerMessageSchema } from "@kawsar/shared";
import { apiFetch, getActiveUrlToken } from "../api.js";

/**
 * Synchronized Mirrored Anchor Teleprompter (`/?view=prompter`)
 * Supports producer-controlled speed, font size, horizontal/vertical mirror for glass rigs,
 * and Spacebar play/pause.
 */
export function TeleprompterView() {
  const [prod, setProd] = useState<ProductionToolsState | null>(null);
  const [localScrolling, setLocalScrolling] = useState(false);
  const [localMirrorH, setLocalMirrorH] = useState(false);
  const scrollPosRef = useRef(0);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const lastCmdIdRef = useRef(0);

  useEffect(() => {
    void apiFetch("/api/v1/production")
      .then((r) => r.json())
      .then((d: { production?: ProductionToolsState }) => {
        if (d.production) {
          setProd(d.production);
          setLocalScrolling(d.production.teleprompter.scrolling);
          setLocalMirrorH(d.production.teleprompter.mirrorHorizontal);
        }
      })
      .catch(() => {});

    const token = getActiveUrlToken();
    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const params = new URLSearchParams({ client: "remote" });
    if (token) params.set("token", token);
    const ws = new WebSocket(`${proto}//${window.location.host}/ws?${params.toString()}`);

    ws.onmessage = (ev) => {
      try {
        const parsed = WsServerMessageSchema.parse(JSON.parse(String(ev.data)));
        if (parsed.type === "production:sync") {
          setProd(parsed.production);
          setLocalScrolling(parsed.production.teleprompter.scrolling);
          setLocalMirrorH(parsed.production.teleprompter.mirrorHorizontal);
          if (parsed.production.teleprompter.scrollCommandId !== lastCmdIdRef.current) {
            lastCmdIdRef.current = parsed.production.teleprompter.scrollCommandId;
            scrollPosRef.current = parsed.production.teleprompter.scrollPositionPx;
            if (containerRef.current) {
              containerRef.current.scrollTop = scrollPosRef.current;
            }
          }
        }
      } catch {
        // Ignore
      }
    };

    return () => ws.close();
  }, []);

  // Smooth 60fps requestAnimationFrame auto-scroll
  useEffect(() => {
    if (!localScrolling || !prod) return;
    let rafId = 0;
    let lastTs = performance.now();

    const step = (ts: number) => {
      const dt = (ts - lastTs) / 1000;
      lastTs = ts;
      scrollPosRef.current += prod.teleprompter.speedPxPerSec * dt;
      if (containerRef.current) {
        containerRef.current.scrollTop = scrollPosRef.current;
      }
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [localScrolling, prod]);

  // Spacebar toggles scrolling locally for the anchor
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        e.preventDefault();
        setLocalScrolling((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!prod) {
    return (
      <div style={{ background: "#000", color: "#fff", height: "100vh", padding: 32 }}>
        টেলিপ্রম্পটার লোড হচ্ছে...
      </div>
    );
  }

  const tp = prod.teleprompter;
  const scaleX = localMirrorH ? -1 : 1;
  const scaleY = tp.mirrorVertical ? -1 : 1;

  return (
    <div
      style={{
        background: "#000000",
        color: "#ffffff",
        height: "100vh",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        position: "relative"
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "8px 16px",
          background: "#0f172a",
          borderBottom: "1px solid #1e293b",
          zIndex: 20
        }}
      >
        <strong>easyOBS Teleprompter · by Kawsar</strong>
        <div className="eo-row">
          <button
            className={`eo-btn ${localScrolling ? "danger active" : "primary"}`}
            onClick={() => setLocalScrolling((v) => !v)}
          >
            {localScrolling ? <Pause size={14} /> : <Play size={14} />}
            {localScrolling ? "বিরতি (Space)" : "চালু (Space)"}
          </button>
          <button
            className="eo-btn"
            onClick={() => {
              scrollPosRef.current = 0;
              if (containerRef.current) containerRef.current.scrollTop = 0;
            }}
          >
            <RotateCcw size={14} /> Top
          </button>
          <button
            className={`eo-btn ${localMirrorH ? "primary" : ""}`}
            onClick={() => setLocalMirrorH((v) => !v)}
          >
            <FlipHorizontal2 size={14} /> Mirror
          </button>
        </div>
      </div>

      {/* Reading Eye-Line Guide */}
      {tp.showGuideLine && (
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: "34%",
            height: 3,
            background: "rgba(239, 68, 68, 0.7)",
            pointerEvents: "none",
            zIndex: 10
          }}
        />
      )}

      <div
        ref={containerRef}
        style={{
          flex: 1,
          overflowY: "auto",
          padding: "28vh 8vw 65vh 8vw"
        }}
      >
        <div
          style={{
            fontSize: `${tp.fontSizePx}px`,
            fontWeight: 700,
            lineHeight: 1.55,
            whiteSpace: "pre-wrap",
            maxWidth: 1100,
            margin: "0 auto",
            transform: `scale(${scaleX}, ${scaleY})`
          }}
        >
          {tp.script}
        </div>
      </div>
    </div>
  );
}
