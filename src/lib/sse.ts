import type { StreamEnvelope } from "./types";

const encoder = new TextEncoder();

export function encodeSseEvent(payload: StreamEnvelope): Uint8Array {
  return encoder.encode(`data: ${JSON.stringify(payload)}\n\n`);
}

export function sseResponseHeaders(): HeadersInit {
  return {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  };
}

/**
 * Reads an SSE stream returning JSON-encoded StreamEnvelope payloads.
 */
export async function consumeSseStream(
  response: Response,
  onEvent: (event: StreamEnvelope) => void,
  signal?: AbortSignal
): Promise<void> {
  if (!response.body) {
    throw new Error("Response body was empty.");
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      if (signal?.aborted) break;
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      let boundary = buffer.indexOf("\n\n");
      while (boundary !== -1) {
        const rawEvent = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);

        const dataLines = rawEvent
          .split(/\r?\n/)
          .filter((line) => line.startsWith("data:"))
          .map((line) => line.slice(5).trimStart());

        if (dataLines.length > 0) {
          const jsonText = dataLines.join("\n");
          try {
            const parsed = JSON.parse(jsonText) as StreamEnvelope;
            onEvent(parsed);
          } catch {
            // Skip malformed keep-alive or partial chunk
          }
        }
        boundary = buffer.indexOf("\n\n");
      }
    }
  } finally {
    reader.releaseLock();
  }
}
