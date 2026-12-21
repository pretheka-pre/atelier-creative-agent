import type { AgentAnswer } from "@fal-ai/client";
import { NextResponse } from "next/server";
import { formatServerError, getFalClient } from "@/lib/fal-server";

export const dynamic = "force-dynamic";

interface AnswerBody {
  input_request_id: string;
  answer: AgentAnswer;
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await req.json()) as AnswerBody;

    if (!body?.input_request_id || !body?.answer) {
      return NextResponse.json(
        { error: "Expected input_request_id and answer payload." },
        { status: 400 }
      );
    }

    const updated = await getFalClient().agent.responses.answer(id, {
      input_request_id: body.input_request_id,
      answer: body.answer,
    });

    return NextResponse.json(updated);
  } catch (err) {
    const formatted = formatServerError(err);
    return NextResponse.json(
      { error: formatted.message, code: formatted.code },
      { status: formatted.status }
    );
  }
}
