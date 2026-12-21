import { NextResponse } from "next/server";
import { formatServerError, getFalClient } from "@/lib/fal-server";

export const dynamic = "force-dynamic";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const cancelled = await getFalClient().agent.responses.cancel(id);
    return NextResponse.json(cancelled);
  } catch (err) {
    const formatted = formatServerError(err);
    return NextResponse.json(
      { error: formatted.message, code: formatted.code },
      { status: formatted.status }
    );
  }
}
