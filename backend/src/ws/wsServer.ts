/**
 * @file backend/src/ws/wsServer.ts
 * WebSocket server attached to the shared HTTP server.
 * Currently handles connection lifecycle only.
 * The Gemini Live API bridge (Module 3) will be wired in here.
 */

import { WebSocketServer, WebSocket } from "ws";
import http from "http";
import { IncomingMessage } from "http";
import { ClientWsMessage } from "@ai-interview/shared";

/** Thin session context kept per socket */
interface WsClientContext {
  sessionId: string | null;
  isAuthenticated: boolean;
}

export function createWsServer(server: http.Server): WebSocketServer {
  const wss = new WebSocketServer({ server, path: "/ws" });

  wss.on("connection", (ws: WebSocket, req: IncomingMessage) => {
    const ip = req.socket.remoteAddress ?? "unknown";
    console.log(`🔌 WebSocket connected from ${ip}`);

    const ctx: WsClientContext = {
      sessionId: null,
      isAuthenticated: false,
    };

    ws.on("message", (data) => handleMessage(ws, ctx, data.toString()));
    ws.on("close", () => handleClose(ws, ctx));
    ws.on("error", (err) => handleError(ws, err));
  });

  console.log("🔌 WebSocket server ready on /ws");
  return wss;
}

// ─── Message dispatch ─────────────────────────────────────────────────────

function handleMessage(ws: WebSocket, ctx: WsClientContext, raw: string) {
  let msg: ClientWsMessage;
  try {
    msg = JSON.parse(raw) as ClientWsMessage;
  } catch {
    sendError(ws, "PARSE_ERROR", "Invalid JSON");
    return;
  }

  switch (msg.type) {
    case "START_SESSION":
      // TODO (Module 3): validate JWT, start Gemini Live session
      ctx.sessionId = msg.sessionId;
      ctx.isAuthenticated = true;
      ws.send(JSON.stringify({ type: "SESSION_READY", sessionId: msg.sessionId }));
      break;

    case "AUDIO_CHUNK":
      // TODO (Module 3): forward PCM to Gemini Live API
      if (!ctx.isAuthenticated) {
        sendError(ws, "UNAUTHORIZED", "Start a session first");
      }
      break;

    case "END_SESSION":
      // TODO (Module 3): gracefully terminate Gemini session, trigger report
      ctx.sessionId = null;
      ctx.isAuthenticated = false;
      ws.send(JSON.stringify({ type: "SESSION_ENDED", sessionId: msg.sessionId }));
      ws.close();
      break;

    default:
      sendError(ws, "UNKNOWN_MSG_TYPE", "Unrecognised message type");
  }
}

function handleClose(_ws: WebSocket, ctx: WsClientContext) {
  console.log(`🔌 WebSocket closed (session: ${ctx.sessionId ?? "none"})`);
  // TODO (Module 3): cleanup Gemini session if still active
}

function handleError(_ws: WebSocket, err: Error) {
  console.error("WebSocket error:", err.message);
}

// ─── Helpers ─────────────────────────────────────────────────────────────

function sendError(ws: WebSocket, code: string, message: string) {
  ws.send(JSON.stringify({ type: "ERROR", code, message }));
}
