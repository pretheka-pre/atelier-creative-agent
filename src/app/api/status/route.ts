import { NextResponse } from "next/server";
import { isFalConfigured } from "@/lib/fal-server";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    configured: isFalConfigured(),
    sdkPackage: "@fal-ai/client@1.11.0-alpha.4",
  });
}
