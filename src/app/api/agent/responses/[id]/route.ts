import { NextResponse } from "next/server";
import { formatServerError, getFalClient } from "@/lib/fal-server";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const response = await getFalClient().agent.responses.retrieve(id);
    return NextResponse.json(response);
  } catch (err) {
    const formatted = formatServerError(err);
    return NextResponse.json(
      { error: formatted.message, code: formatted.code },
      { status: formatted.status }
    );
  }
}
