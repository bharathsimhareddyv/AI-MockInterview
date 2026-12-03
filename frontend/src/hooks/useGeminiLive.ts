"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type LiveConnectionStatus =
  | "connecting"
  | "connected"
  | "reconnecting"
  | "ending"
  | "ended"
  | "error";

export type LiveServerPayload = {
  type: string;
  [key: string]: unknown;
};

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
const RECONNECT_BASE_MS = 1000;
const RECONNECT_MAX_MS = 15000;
const MAX_RECONNECT_ATTEMPTS = 8;

const NON_RETRYABLE_ERROR_CODES = new Set([
  "FORBIDDEN",
  "QUOTA_EXCEEDED",
  "ORIGIN_DENIED",
  "SESSION_ALREADY_ACTIVE",
  "IDLE_TIMEOUT",
]);

export interface UseGeminiLiveOptions {
  sessionId?: string;
  accessToken: string | null;
  interviewer?: "panel" | "male" | "female";
  onMessage: (message: LiveServerPayload) => void;
}

export function useGeminiLive({ sessionId, accessToken, interviewer = "panel", onMessage }: UseGeminiLiveOptions) {
  const [status, setStatus] = useState<LiveConnectionStatus>("connecting");
  const [reconnectAttempt, setReconnectAttempt] = useState(0);
  const [statusMessage, setStatusMessage] = useState("");

  const socketRef = useRef<WebSocket | null>(null);
  const mountedRef = useRef(false);
  const intentionalCloseRef = useRef(false);
  const fatalErrorRef = useRef(false);
  const reconnectAttemptRef = useRef(0);
  const reconnectTimerRef = useRef<number | null>(null);

  const tokenRef = useRef(accessToken);
  tokenRef.current = accessToken;

  const sessionIdRef = useRef(sessionId);
  sessionIdRef.current = sessionId;

  const onMessageRef = useRef(onMessage);
  onMessageRef.current = onMessage;

  const interviewerRef = useRef(interviewer);
  interviewerRef.current = interviewer;

  const clearReconnectTimer = useCallback(() => {
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
  }, []);

  const send = useCallback((message: Record<string, unknown>): boolean => {
    const socket = socketRef.current;
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify(message));
      return true;
    }
    return false;
  }, []);

  const connect = useCallback(() => {
    const id = sessionIdRef.current;
    const token = tokenRef.current;
    if (!mountedRef.current || intentionalCloseRef.current || fatalErrorRef.current || !id || !token) {
      return;
    }

    const existing = socketRef.current;
    if (existing && (existing.readyState === WebSocket.OPEN || existing.readyState === WebSocket.CONNECTING)) {
      return;
    }

    clearReconnectTimer();
    const attemptNum = reconnectAttemptRef.current;
    setStatus(attemptNum > 0 ? "reconnecting" : "connecting");
    if (attemptNum > 0) {
      setStatusMessage(`Reconnecting (attempt ${attemptNum})...`);
    }

    const wsBase = API.replace(/^http/, "ws");
    const socket = new WebSocket(`${wsBase}/ws/interview?interviewId=${encodeURIComponent(id)}`);
    socketRef.current = socket;

    socket.onopen = () => {
      if (socketRef.current !== socket || !mountedRef.current || intentionalCloseRef.current) {
        socket.close(1000, "Stale socket");
        return;
      }
      reconnectAttemptRef.current = 0;
      setReconnectAttempt(0);
      setStatusMessage("");
      socket.send(JSON.stringify({
        type: "START_SESSION",
        sessionId: id,
        token: tokenRef.current,
        interviewer: interviewerRef.current,
      }));
    };

    socket.onmessage = (event) => {
      if (socketRef.current !== socket) return;
      let message: LiveServerPayload;
      try {
        message = JSON.parse(String(event.data)) as LiveServerPayload;
      } catch {
        return;
      }

      if (message.type === "SESSION_READY" || message.type === "SESSION_RESUMED") {
        reconnectAttemptRef.current = 0;
        setReconnectAttempt(0);
        setStatus("connected");
        setStatusMessage("");
      } else if (message.type === "RECONNECTING") {
        const attempt = Number(message.attempt ?? 1);
        setReconnectAttempt(attempt);
        setStatus("reconnecting");
        setStatusMessage(`Reconnecting (attempt ${attempt})...`);
      } else if (message.type === "SESSION_ENDED") {
        intentionalCloseRef.current = true;
        clearReconnectTimer();
        setStatus("ended");
      } else if (message.type === "ERROR") {
        const code = String(message.code ?? "");
        const errorMsg = String(message.message ?? "The interview connection encountered an error.");
        if (NON_RETRYABLE_ERROR_CODES.has(code) || code === "GEMINI_CLOSED") {
          fatalErrorRef.current = true;
          clearReconnectTimer();
          setStatus("error");
          setStatusMessage(errorMsg);
        }
      }

      onMessageRef.current(message);
    };

    socket.onerror = (event) => {
      if (socketRef.current !== socket) return;
      console.error("[LiveWS] onerror:", {
        sessionId: id,
        readyState: socket.readyState,
        event,
      });
    };

    socket.onclose = (event) => {
      console.warn("[LiveWS] onclose:", {
        sessionId: id,
        code: event.code,
        reason: event.reason || "(no reason)",
        wasClean: event.wasClean,
      });

      // Ignore close events from stale/superseded sockets (e.g. StrictMode unmount).
      if (socketRef.current !== socket) {
        return;
      }
      socketRef.current = null;

      // Do not reconnect after intentional close, unmount, fatal error, or server-side supersede (4000).
      if (
        !mountedRef.current ||
        intentionalCloseRef.current ||
        fatalErrorRef.current ||
        event.code === 4000
      ) {
        return;
      }

      const nextAttempt = reconnectAttemptRef.current + 1;
      if (nextAttempt > MAX_RECONNECT_ATTEMPTS) {
        setStatus("error");
        setStatusMessage(`Connection lost after ${MAX_RECONNECT_ATTEMPTS} reconnect attempts. Please click Reconnect.`);
        return;
      }

      reconnectAttemptRef.current = nextAttempt;
      setReconnectAttempt(nextAttempt);
      setStatus("reconnecting");
      setStatusMessage(`Reconnecting (attempt ${nextAttempt})...`);

      const delayMs = Math.min(RECONNECT_BASE_MS * 2 ** (nextAttempt - 1), RECONNECT_MAX_MS);
      clearReconnectTimer();
      reconnectTimerRef.current = window.setTimeout(() => {
        connect();
      }, delayMs);
    };
  }, [clearReconnectTimer]);

  const reconnectNow = useCallback(() => {
    fatalErrorRef.current = false;
    intentionalCloseRef.current = false;
    reconnectAttemptRef.current = 0;
    setReconnectAttempt(0);
    setStatusMessage("");
    if (socketRef.current && socketRef.current.readyState !== WebSocket.CLOSED) {
      socketRef.current.close(4000, "Manual reconnect");
      socketRef.current = null;
    }
    connect();
  }, [connect]);

  const endSession = useCallback(() => {
    intentionalCloseRef.current = true;
    clearReconnectTimer();
    setStatus("ending");
    const sent = send({ type: "END_SESSION", sessionId: sessionIdRef.current });
    if (!sent) {
      setStatus("ended");
    }
  }, [clearReconnectTimer, send]);

  const hasToken = Boolean(accessToken);

  useEffect(() => {
    if (!sessionId || !hasToken) return;

    mountedRef.current = true;
    intentionalCloseRef.current = false;
    fatalErrorRef.current = false;
    reconnectAttemptRef.current = 0;

    // Defer 0ms so React StrictMode's immediate unmount cancels the first mount cleanly.
    const startTimer = window.setTimeout(() => {
      connect();
    }, 0);

    return () => {
      window.clearTimeout(startTimer);
      mountedRef.current = false;
      intentionalCloseRef.current = true;
      clearReconnectTimer();
      const socket = socketRef.current;
      socketRef.current = null;
      if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
        socket.close(1000, "Component cleanup");
      }
    };
  }, [sessionId, hasToken, connect, clearReconnectTimer]);

  return {
    status,
    reconnectAttempt,
    statusMessage,
    send,
    reconnectNow,
    endSession,
  };
}
