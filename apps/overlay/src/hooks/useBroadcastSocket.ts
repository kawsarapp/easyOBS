import { useCallback, useEffect, useRef, useState } from "react";
import {
  AiDirectorMojoState,
  BroadcastState,
  MultiPlatformState,
  ProductionToolsState,
  SfxTrigger,
  SocialState,
  SportsState,
  StudioRoomState,
  TvDataOpsState,
  WsServerMessageSchema
} from "@kawsar/shared";

export interface IncomingSignal {
  roomId: string;
  fromPeerId: string;
  targetPeerId: string;
  signalType: "offer" | "answer" | "ice" | "request_offer";
  data?: unknown;
}

export interface OverlayConnectionState {
  state: BroadcastState | null;
  sports: SportsState | null;
  social: SocialState | null;
  studioRoom: StudioRoomState | null;
  production: ProductionToolsState | null;
  multiPlatform: MultiPlatformState | null;
  aiDirector: AiDirectorMojoState | null;
  tvData: TvDataOpsState | null;
  connected: boolean;
  sendWs: (msg: Record<string, unknown>) => void;
}

export function useBroadcastSocket(
  onSfx?: (sfx: SfxTrigger) => void,
  onSignal?: (signal: IncomingSignal) => void
): OverlayConnectionState {
  const [state, setState] = useState<BroadcastState | null>(null);
  const [sports, setSports] = useState<SportsState | null>(null);
  const [social, setSocial] = useState<SocialState | null>(null);
  const [studioRoom, setStudioRoom] = useState<StudioRoomState | null>(null);
  const [production, setProduction] = useState<ProductionToolsState | null>(null);
  const [multiPlatform, setMultiPlatform] = useState<MultiPlatformState | null>(null);
  const [aiDirector, setAiDirector] = useState<AiDirectorMojoState | null>(null);
  const [tvData, setTvData] = useState<TvDataOpsState | null>(null);
  const [connected, setConnected] = useState(false);
  const retryMsRef = useRef(500);
  const socketRef = useRef<WebSocket | null>(null);
  const sfxRef = useRef(onSfx);
  const signalRef = useRef(onSignal);
  sfxRef.current = onSfx;
  signalRef.current = onSignal;

  const sendWs = useCallback((msg: Record<string, unknown>) => {
    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify(msg));
    }
  }, []);

  useEffect(() => {
    let active = true;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    const urlParams = new URLSearchParams(window.location.search);
    const token = urlParams.get("token");

    const loadInitialHttpState = async () => {
      try {
        const [stRes, spRes, soRes, rmRes, prRes, mpRes, aiRes, tvRes] = await Promise.all([
          fetch("/api/v1/state"),
          fetch("/api/v1/sports"),
          fetch("/api/v1/social"),
          fetch("/api/v1/studio/room"),
          fetch("/api/v1/production"),
          fetch("/api/v1/multiplatform"),
          fetch("/api/v1/aidirector"),
          fetch("/api/v1/tvdata")
        ]);
        if (!active) return;
        if (stRes.ok) {
          const d = (await stRes.json()) as { state?: BroadcastState };
          if (d.state) setState((prev) => prev ?? d.state ?? null);
        }
        if (spRes.ok) {
          const d = (await spRes.json()) as { sports?: SportsState };
          if (d.sports) setSports((prev) => prev ?? d.sports ?? null);
        }
        if (soRes.ok) {
          const d = (await soRes.json()) as { social?: SocialState };
          if (d.social) setSocial((prev) => prev ?? d.social ?? null);
        }
        if (rmRes.ok) {
          const d = (await rmRes.json()) as { room?: StudioRoomState };
          if (d.room) setStudioRoom((prev) => prev ?? d.room ?? null);
        }
        if (prRes.ok) {
          const d = (await prRes.json()) as { production?: ProductionToolsState };
          if (d.production) setProduction((prev) => prev ?? d.production ?? null);
        }
        if (mpRes.ok) {
          const d = (await mpRes.json()) as { multiplatform?: MultiPlatformState };
          if (d.multiplatform) setMultiPlatform((prev) => prev ?? d.multiplatform ?? null);
        }
        if (aiRes.ok) {
          const d = (await aiRes.json()) as { aidirector?: AiDirectorMojoState };
          if (d.aidirector) setAiDirector((prev) => prev ?? d.aidirector ?? null);
        }
        if (tvRes.ok) {
          const d = (await tvRes.json()) as { tvdata?: TvDataOpsState };
          if (d.tvdata) setTvData((prev) => prev ?? d.tvdata ?? null);
        }
      } catch {
        // WS reconnect handles recovery
      }
    };

    const connect = () => {
      if (!active) return;
      const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
      const wsParams = new URLSearchParams({ client: "overlay" });
      if (token) wsParams.set("token", token);
      const wsUrl = `${proto}//${window.location.host}/ws?${wsParams.toString()}`;
      const socket = new WebSocket(wsUrl);
      socketRef.current = socket;

      socket.onopen = () => {
        if (!active) return;
        setConnected(true);
        retryMsRef.current = 500;
        socket.send(JSON.stringify({ type: "state:request_sync" }));
      };

      socket.onmessage = (event) => {
        if (!active) return;
        try {
          const parsed = WsServerMessageSchema.parse(JSON.parse(String(event.data)));
          if (parsed.type === "state:sync") {
            setState(parsed.state);
          } else if (parsed.type === "sports:sync") {
            setSports(parsed.sports);
          } else if (parsed.type === "social:sync") {
            setSocial(parsed.social);
          } else if (parsed.type === "studio:sync") {
            setStudioRoom(parsed.room);
          } else if (parsed.type === "production:sync") {
            setProduction(parsed.production);
          } else if (parsed.type === "multiplatform:sync") {
            setMultiPlatform(parsed.multiplatform);
          } else if (parsed.type === "aidirector:sync") {
            setAiDirector(parsed.aidirector);
          } else if (parsed.type === "tvdata:sync") {
            setTvData(parsed.tvdata);
          } else if (parsed.type === "sfx:play" && sfxRef.current) {
            sfxRef.current(parsed.sfx);
          } else if (parsed.type === "webrtc:signal" && signalRef.current) {
            signalRef.current(parsed);
          }
        } catch {
          // Ignore malformed frames
        }
      };

      socket.onclose = () => {
        if (!active) return;
        setConnected(false);
        const delay = retryMsRef.current;
        retryMsRef.current = Math.min(delay * 2, 5000);
        reconnectTimer = setTimeout(connect, delay);
      };

      socket.onerror = () => {
        socket.close();
      };
    };

    void loadInitialHttpState();
    connect();

    return () => {
      active = false;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      socketRef.current?.close();
    };
  }, []);

  return { state, sports, social, studioRoom, production, multiPlatform, aiDirector, tvData, connected, sendWs };
}
