import { formatServerError, getFalClient } from "@/lib/fal-server";
import { encodeSseEvent, sseResponseHeaders } from "@/lib/sse";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (payload: Parameters<typeof encodeSseEvent>[0]) => {
        try {
          controller.enqueue(encodeSseEvent(payload));
        } catch {
          // Client disconnected
        }
      };

      try {
        const agent = getFalClient().agent;
        let latest = await agent.responses.retrieve(id, { signal: req.signal });
        send({ type: "snapshot", response: latest });

        if (
          latest.fal.phase === "finished" ||
          latest.fal.phase === "waiting_for_input"
        ) {
          send({ type: "done", response: latest });
          controller.close();
          return;
        }

        for await (const snapshot of agent.responses.stream(id, {
          signal: req.signal,
          maxReconnects: 5,
        })) {
          latest = snapshot;
          send({ type: "snapshot", response: snapshot });
        }

        send({ type: "done", response: latest });
      } catch (err) {
        if (!req.signal.aborted) {
          const formatted = formatServerError(err);
          send({
            type: "error",
            message: formatted.message,
            status: formatted.status,
            code: formatted.code,
          });
        }
      } finally {
        try {
          controller.close();
        } catch {
          // Already closed
        }
      }
    },
  });

  return new Response(stream, { headers: sseResponseHeaders() });
}
