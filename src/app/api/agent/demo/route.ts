import type { AgentArtifact, AgentResponseView } from "@fal-ai/client";
import { encodeSseEvent, sseResponseHeaders } from "@/lib/sse";

export const dynamic = "force-dynamic";

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function makeSvgStudioCard(title: string, subtitle: string, palette: [string, string, string]): string {
  const [a, b, c] = palette;
  const safeTitle = title.replace(/[<>&"]/g, "");
  const safeSub = subtitle.replace(/[<>&"]/g, "");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${a}"/>
        <stop offset="55%" stop-color="${b}"/>
        <stop offset="100%" stop-color="${c}"/>
      </linearGradient>
      <radialGradient id="glow" cx="62%" cy="38%" r="48%">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="0.34"/>
        <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="1280" height="720" fill="url(#bg)"/>
    <rect width="1280" height="720" fill="url(#glow)"/>
    <circle cx="800" cy="290" r="190" fill="none" stroke="#ffffff" stroke-opacity="0.18" stroke-width="1.5"/>
    <circle cx="800" cy="290" r="128" fill="#ffffff" fill-opacity="0.09"/>
    <rect x="64" y="540" width="1152" height="1" fill="#ffffff" fill-opacity="0.18"/>
    <text x="64" y="96" font-family="ui-sans-serif, system-ui, sans-serif" font-size="18" letter-spacing="4" fill="#ffffff" fill-opacity="0.72">INTERACTIVE PREVIEW · SIMULATED OUTPUT</text>
    <text x="64" y="608" font-family="ui-sans-serif, system-ui, sans-serif" font-size="44" font-weight="600" fill="#ffffff">${safeTitle}</text>
    <text x="64" y="652" font-family="ui-sans-serif, system-ui, sans-serif" font-size="22" fill="#ffffff" fill-opacity="0.78">${safeSub}</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function makeSnapshot(partial: {
  id: string;
  conversationId: string;
  seq: number;
  status: AgentResponseView["status"];
  phase: AgentResponseView["fal"]["phase"];
  outputText: string;
  artifacts?: AgentArtifact[];
  pendingInputs?: AgentResponseView["pending_inputs"];
  operations?: AgentResponseView["output"];
  activities?: NonNullable<AgentResponseView["fal"]["activities"]>;
  estimatedCost?: number;
}): AgentResponseView {
  const artifacts = partial.artifacts ?? [];
  const pendingInputs = partial.pendingInputs ?? [];
  const output: AgentResponseView["output"] = [
    ...(partial.operations ?? []),
    ...(partial.outputText
      ? [
          {
            id: `msg_${partial.id}`,
            type: "message" as const,
            role: "assistant" as const,
            status: partial.status === "completed" ? ("completed" as const) : ("in_progress" as const),
            content: [{ type: "output_text" as const, text: partial.outputText, annotations: [] }],
          },
        ]
      : []),
    ...artifacts,
    ...pendingInputs,
  ];

  return {
    id: partial.id,
    status: partial.status,
    output,
    error: null,
    usage: {
      input_tokens: 412,
      output_tokens: 186,
      cost: {
        currency: "USD",
        estimated: partial.estimatedCost ?? 0.04,
        settled: partial.status === "completed" ? (partial.estimatedCost ?? 0.04) : null,
      },
    },
    fal: {
      conversation_id: partial.conversationId,
      phase: partial.phase,
      sequence_number: partial.seq,
      pending_input_ids: pendingInputs.map((p) => p.id),
      final_artifact_ids: artifacts.map((a) => a.id),
      activities: partial.activities ?? [],
    },
    output_text: partial.outputText,
    artifacts,
    final_artifacts: artifacts,
    pending_inputs: pendingInputs,
  };
}

interface DemoRequestBody {
  text?: string;
  conversationId?: string | null;
  phase?: "initial" | "answered";
  answerSummary?: string;
  reviewBeforeGenerating?: boolean;
  onAmbiguityAsk?: boolean;
}

/**
 * Transparent Interactive Preview endpoint.
 * Used ONLY when the user explicitly clicks "Run Interactive Preview" without FAL_KEY.
 * Emits the exact same AgentResponseView SSE envelope as /api/agent/stream.
 */
export async function POST(req: Request) {
  let body: DemoRequestBody = {};
  try {
    body = (await req.json()) as DemoRequestBody;
  } catch {
    body = {};
  }

  const prompt = (body.text ?? "").trim();
  const displaySubject = prompt ? `"${prompt.slice(0, 80)}"` : "your attached media";
  const cardTitle = prompt ? prompt.slice(0, 36) : "Referenced Variation";
  const responseId = `demo_resp_${Date.now()}`;
  const conversationId = body.conversationId || `demo_conv_${Date.now()}`;
  const isResumed = body.phase === "answered";

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (payload: Parameters<typeof encodeSseEvent>[0]) => {
        try {
          controller.enqueue(encodeSseEvent(payload));
        } catch {
          // disconnected
        }
      };

      const startTime = Date.now();
      const accepted = makeSnapshot({
        id: responseId,
        conversationId,
        seq: 1,
        status: "queued",
        phase: "queued",
        outputText: "",
      });

      send({ type: "accepted", responseId, conversationId, response: accepted });
      await sleep(320);

      // Step 1: reasoning activity
      send({
        type: "snapshot",
        response: makeSnapshot({
          id: responseId,
          conversationId,
          seq: 2,
          status: "in_progress",
          phase: "running",
          outputText: isResumed
            ? "Got it! Applying your creative direction and generating the final visual..."
            : "Understanding your brief and planning the creative direction...",
          activities: [
            {
              id: `act_reason_${responseId}`,
              turn_id: `turn_${responseId}`,
              kind: "reasoning",
              label: "Interpreting creative brief",
              content: isResumed
                ? `Incorporating user decision (${body.answerSummary || "confirmed"}) and preparing final render.`
                : `Analyzing subject, lighting, mood, and aspect ratio for: ${displaySubject}`,
              status: "completed",
              started_at: startTime,
              ended_at: Date.now(),
              duration_ms: 320,
            },
          ],
        }),
      });
      await sleep(550);

      // If not resumed and the user enabled ambiguity questions or approval gate, demonstrate an authentic pending_input pause!
      if (!isResumed && body.reviewBeforeGenerating) {
        const approvalSnap = makeSnapshot({
          id: responseId,
          conversationId,
          seq: 3,
          status: "in_progress",
          phase: "waiting_for_input",
          outputText:
            "I drafted a generation plan based on your brief. Approve to proceed with rendering, or reject to adjust the prompt.",
          pendingInputs: [
            {
              id: `inreq_approval_${responseId}`,
              type: "fal.input_request",
              kind: "approval",
              status: "pending",
              prompt: `Approve generation for ${displaySubject}? (Interactive Preview · $0.00 real spend)`,
              target: { item_id: `plan_${responseId}`, revision: 1 },
              accepted_answers: ["approve", "reject"],
            },
          ],
          operations: [
            {
              id: `op_plan_${responseId}`,
              type: "fal.operation",
              kind: "plan",
              name: "Review generation plan",
              status: "queued",
              artifact_ids: [],
              error: null,
              progress: { completed: 0, total: 1, message: "Waiting for your approval" },
            },
          ],
          estimatedCost: 0,
        });
        send({ type: "snapshot", response: approvalSnap });
        send({ type: "done", response: approvalSnap });
        controller.close();
        return;
      }

      if (!isResumed && body.onAmbiguityAsk && prompt.length < 48) {
        const clarifySnap = makeSnapshot({
          id: responseId,
          conversationId,
          seq: 3,
          status: "in_progress",
          phase: "waiting_for_input",
          outputText: "Before I render, pick a visual direction so the result hits the right mood.",
          pendingInputs: [
            {
              id: `inreq_clarify_${responseId}`,
              type: "fal.input_request",
              kind: "clarification",
              status: "pending",
              prompt: "Quick creative check before generating",
              questions: [
                {
                  id: "q_style",
                  text: "Which lighting & art direction should I use?",
                  multiple: false,
                  allow_text: true,
                  options: [
                    { id: "opt_studio", label: "Clean Editorial Studio", description: "Softbox lighting, crisp shadows, minimal backdrop" },
                    { id: "opt_cinema", label: "Moody Cinematic", description: "Dramatic rim light, rich contrast, anamorphic depth" },
                    { id: "opt_sunlit", label: "Warm Natural Daylight", description: "Golden-hour softness, organic textures" },
                  ],
                },
              ],
            },
          ],
          estimatedCost: 0,
        });
        send({ type: "snapshot", response: clarifySnap });
        send({ type: "done", response: clarifySnap });
        controller.close();
        return;
      }

      // Step 2: Live operation progress
      send({
        type: "snapshot",
        response: makeSnapshot({
          id: responseId,
          conversationId,
          seq: 4,
          status: "in_progress",
          phase: "running",
          outputText: "Generating high-resolution concept frame...",
          operations: [
            {
              id: `op_gen_${responseId}`,
              type: "fal.operation",
              kind: "generation",
              name: "Render visual asset (preview)",
              status: "in_progress",
              artifact_ids: [],
              error: null,
              progress: { completed: 1, total: 2, message: "Synthesizing composition & lighting..." },
            },
          ],
          activities: [
            {
              id: `act_tool_${responseId}`,
              turn_id: `turn_${responseId}`,
              kind: "tool",
              node: "image_gen",
              name: "generate_image",
              label: "Running image generation",
              arguments: { prompt: prompt.slice(0, 140), style: body.answerSummary || "editorial" },
              status: "running",
              started_at: startTime + 300,
            },
          ],
        }),
      });
      await sleep(850);

      // Step 3: Complete with two preview artifact cards
      const art1: AgentArtifact = {
        id: `art_${responseId}_1`,
        type: "fal.artifact",
        kind: "media",
        media_type: "image",
        revision: 1,
        produced_by: `op_gen_${responseId}`,
        files: [
          {
            role: "primary",
            url: makeSvgStudioCard(
              cardTitle,
              `Option A · ${body.answerSummary || "Editorial Studio Lighting"} · Add FAL_KEY for live fal generations`,
              ["#0f172a", "#312e81", "#c2410c"]
            ),
            mime_type: "image/svg+xml",
          },
        ],
        metadata: { mode: "interactive_preview", variant: "A" },
      };

      const art2: AgentArtifact = {
        id: `art_${responseId}_2`,
        type: "fal.artifact",
        kind: "media",
        media_type: "image",
        revision: 1,
        produced_by: `op_gen_${responseId}`,
        files: [
          {
            role: "primary",
            url: makeSvgStudioCard(
              cardTitle,
              `Option B · Alternate warm contrast · Click Reference to iterate`,
              ["#111827", "#065f46", "#d97706"]
            ),
            mime_type: "image/svg+xml",
          },
        ],
        metadata: { mode: "interactive_preview", variant: "B" },
      };

      const finalSnap = makeSnapshot({
        id: responseId,
        conversationId,
        seq: 5,
        status: "completed",
        phase: "finished",
        outputText:
          "Here are two preview concept frames demonstrating the thread, live progress, and artifact loop. Add a FAL_KEY (with the AGENT permission preset) in .env.local to switch seamlessly to real fal Agent image and video generation.",
        artifacts: [art1, art2],
        operations: [
          {
            id: `op_gen_${responseId}`,
            type: "fal.operation",
            kind: "generation",
            name: "Render visual asset (preview)",
            status: "completed",
            artifact_ids: [art1.id, art2.id],
            error: null,
            progress: { completed: 2, total: 2, message: "Completed 2 preview frames" },
          },
        ],
        activities: [
          {
            id: `act_tool_${responseId}`,
            turn_id: `turn_${responseId}`,
            kind: "tool",
            node: "image_gen",
            name: "generate_image",
            label: "Ran image generation",
            arguments: { prompt: prompt.slice(0, 140), style: body.answerSummary || "editorial" },
            status: "completed",
            started_at: startTime + 300,
            ended_at: Date.now(),
            duration_ms: 850,
          },
        ],
        estimatedCost: 0,
      });

      send({ type: "snapshot", response: finalSnap });
      send({ type: "done", response: finalSnap });
      controller.close();
    },
  });

  return new Response(stream, { headers: sseResponseHeaders() });
}
