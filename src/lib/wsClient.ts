import type { WsClientMessage, WsServerMessage } from '../../shared/types';

export type WsConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'reconnecting';

export class AuctionSocketClient {
  private ws: WebSocket | null = null;
  private roomCode: string | null = null;
  private participantId: string | null = null;
  private shouldReconnect = false;
  private reconnectAttempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private onMessageCb: (msg: WsServerMessage) => void;
  private onStatusCb: (status: WsConnectionStatus) => void;

  constructor(
    onMessage: (msg: WsServerMessage) => void,
    onStatus: (status: WsConnectionStatus) => void
  ) {
    this.onMessageCb = onMessage;
    this.onStatusCb = onStatus;
  }

  public connect(roomCode: string, participantId?: string): void {
    this.roomCode = roomCode.toUpperCase();
    this.participantId = participantId ?? null;
    this.shouldReconnect = true;
    this.reconnectAttempts = 0;
    this.openSocket();
  }

  public disconnect(): void {
    this.shouldReconnect = false;
    this.roomCode = null;
    this.participantId = null;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.onStatusCb('disconnected');
  }

  public send(msg: WsClientMessage): boolean {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
      return true;
    }
    return false;
  }

  private openSocket(): void {
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.close();
      this.ws = null;
    }

    this.onStatusCb(this.reconnectAttempts > 0 ? 'reconnecting' : 'connecting');

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    const ws = new WebSocket(wsUrl);
    this.ws = ws;

    ws.onopen = () => {
      this.reconnectAttempts = 0;
      this.onStatusCb('connected');
      if (this.roomCode) {
        ws.send(
          JSON.stringify({
            type: 'subscribe',
            roomCode: this.roomCode,
            participantId: this.participantId ?? undefined,
          } satisfies WsClientMessage)
        );
      }
      if (this.pingTimer) clearInterval(this.pingTimer);
      this.pingTimer = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN && this.roomCode) {
          ws.send(JSON.stringify({ type: 'ping', roomCode: this.roomCode }));
        }
      }, 20000);
    };

    ws.onmessage = (event) => {
      try {
        const parsed = JSON.parse(event.data) as WsServerMessage;
        this.onMessageCb(parsed);
      } catch {
        // Ignore malformed packets
      }
    };

    ws.onclose = () => {
      if (this.pingTimer) {
        clearInterval(this.pingTimer);
        this.pingTimer = null;
      }
      if (this.shouldReconnect && this.roomCode) {
        this.reconnectAttempts += 1;
        this.onStatusCb('reconnecting');
        const delay = Math.min(5000, 600 * this.reconnectAttempts);
        this.reconnectTimer = setTimeout(() => this.openSocket(), delay);
      } else {
        this.onStatusCb('disconnected');
      }
    };

    ws.onerror = () => {
      // onclose handles reconnect backoff
    };
  }
}
