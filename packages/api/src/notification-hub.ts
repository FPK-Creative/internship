import { DurableObject } from "cloudflare:workers";
import type { NotificationRecord } from "@logbook/shared";
import type { Env } from "./types";

export class NotificationHub extends DurableObject<Env["Bindings"]> {
  constructor(ctx: DurableObjectState, env: Env["Bindings"]) {
    super(ctx, env);
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("Expected WebSocket", { status: 426 });
    }

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    return new Response(null, { status: 101, webSocket: client });
  }

  broadcast(notification: NotificationRecord) {
    const message = JSON.stringify({ type: "notification", notification });
    for (const socket of this.ctx.getWebSockets()) {
      socket.send(message);
    }
  }

  webSocketClose(ws: WebSocket, code: number, reason: string) {
    ws.close(code, reason);
  }
}
