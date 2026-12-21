import type { AgentRequest } from "@fal-ai/client";
import {
  buildFalRequestOverrides,
  formatServerError,
  getFalClient,
} from "@/lib/fal-server";
import { encodeSseEvent, sseResponseHeaders } from "@/lib/sse";
import {
  attachmentsToInputContent,
  type AttachmentItem,
  type GenerationControls,
} from "@/lib/types";

export const dynamic = "force-dynamic";

interface StreamBody {
  text?: string;
  attachments?: AttachmentItem[];
  conversationId?: string | null;
  controls?: Partial<GenerationControls>;
}

export async function POST(req: Request) {
  let body: StreamBody;
  try {
    body = (await req.json()) as StreamBody;
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON body." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const text = body.text?.trim() ?? "";
  const attachments = Array.isArray(body.attachments) ? body.attachments : [];

  if (!text && attachments.length === 0) {
    return new Response(
      JSON.stringify({ error: "Provide a prompt or at least one attachment." }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const content = attachmentsToInputContent(text, attachments);
  const input: AgentRequest["input"] =
    attachments.length === 0 && text ? text : [{ role: "user", content }];

  const falOptions = buildFalRequestOverrides(body.controls);

  const agentRequest: AgentRequest = {
    input,
    ...(body.controls?.agentModel ? { model: body.controls.agentModel } : {}),
    ...(Object.keys(falOptions).length > 0 ? { fal: falOptions } : {}),
    ...(body.conversationId ? { conversation: body.conversationId } : {}),
  };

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

        // Decoupled submit-then-stream so the client persists response.id immediately
        // and can safely recover after reloads/disconnects without duplicate runs.
        const accepted = await agent.responses.create(agentRequest, {
          signal: req.signal,
        });

        send({
          type: "accepted",
          responseId: accepted.id,
          conversationId: accepted.fal.conversation_id,
          response: accepted,
        });

        // If already terminal or waiting immediately on acceptance, emit done right away.
        if (
          accepted.fal.phase === "finished" ||
          accepted.fal.phase === "waiting_for_input"
        ) {
          send({ type: "done", response: accepted });
          controller.close();
          return;
        }

        let latest = accepted;
        for await (const snapshot of agent.responses.stream(accepted.id, {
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
