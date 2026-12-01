import { describe, test, expect } from "./testHarness";
import { AIWebSocketClient } from "../services/aiWebSocketClient";
import type { ConnectionState, PredictionEvent } from "../services/aiWebSocketClient";

interface MockWSInstance {
  url: string;
  readyState: number;
  sent: string[];
  onopen: (() => void) | null;
  onmessage: ((ev: { data: string }) => void) | null;
  onerror: (() => void) | null;
  onclose: (() => void) | null;
  send(data: string): void;
  close(): void;
}

describe("AIWebSocketClient", () => {
  test("manages lifecycle states, serializes frames, and parses prediction events", () => {
    const originalWS = globalThis.WebSocket;
    let latestInstance: MockWSInstance | null = null;

    class MockWebSocket {
      static readonly CONNECTING = 0;
      static readonly OPEN = 1;
      static readonly CLOSING = 2;
      static readonly CLOSED = 3;

      url: string;
      readyState = 0;
      sent: string[] = [];
      onopen: (() => void) | null = null;
      onmessage: ((ev: { data: string }) => void) | null = null;
      onerror: (() => void) | null = null;
      onclose: (() => void) | null = null;

      constructor(url: string) {
        this.url = url;
        latestInstance = this;
      }

      send(data: string): void {
        this.sent.push(data);
      }

      close(): void {
        this.readyState = 3;
      }
    }

    (globalThis as unknown as { WebSocket: unknown }).WebSocket = MockWebSocket;

    try {
      const client = new AIWebSocketClient("127.0.0.1");
      const states: ConnectionState[] = [];
      const events: PredictionEvent[] = [];

      client.onStateChange((s) => states.push(s));
      client.onPrediction((e) => events.push(e));

      client.connect();
      expect(states[0]).toBe("connecting");
      expect(latestInstance).not.toBeNull();

      if (latestInstance) {
        const ws = latestInstance as MockWSInstance;
        expect(ws.url).toBe("ws://127.0.0.1:8000/ws/live");
        ws.readyState = 1;
        ws.onopen?.();
        expect(states[1]).toBe("connected");

        client.sendFrame("base64-frame-data");
        expect(ws.sent[0]).toBe(JSON.stringify({ frame: "base64-frame-data" }));

        ws.onmessage?.({ data: JSON.stringify({ pred_word: "hello", confidence: 0.94 }) });
        // Malformed payload should be ignored gracefully without throwing
        ws.onmessage?.({ data: "{bad-json" });

        expect(events.length).toBe(1);
        expect(events[0]?.pred_word).toBe("hello");
        expect(events[0]?.confidence).toBe(0.94);
      }

      client.disconnect();
      expect(states[states.length - 1]).toBe("disconnected");
    } finally {
      (globalThis as unknown as { WebSocket: unknown }).WebSocket = originalWS;
    }
  });
});
