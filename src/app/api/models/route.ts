import { NextResponse } from "next/server";
import { formatServerError, getFalClient, isFalConfigured } from "@/lib/fal-server";
import type { ModelCatalog, ModelOption } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isFalConfigured()) {
    const empty: ModelCatalog = {
      source: "unconfigured",
      agentModels: [],
      imageModels: [],
      videoModels: [],
    };
    return NextResponse.json(empty);
  }

  try {
    const agent = getFalClient().agent;

    const [agentModelsRes, imageModelsRes, videoModelsRes] = await Promise.allSettled([
      agent.models.listAgentModels(),
      agent.models.list({ categories: ["text-to-image"], page: 1, limit: 24 }),
      agent.models.list({ categories: ["text-to-video", "image-to-video"], page: 1, limit: 24 }),
    ]);

    const agentModels: ModelOption[] =
      agentModelsRes.status === "fulfilled"
        ? agentModelsRes.value.map((m) => ({
            id: m.id,
            label: m.label,
            tag: m.tag,
          }))
        : [];

    const imageModels: ModelOption[] =
      imageModelsRes.status === "fulfilled"
        ? imageModelsRes.value.items.map((m) => ({
            id: m.modelId,
            label: m.title || m.modelId,
            description: m.shortDescription,
            category: m.category,
          }))
        : [];

    const videoModels: ModelOption[] =
      videoModelsRes.status === "fulfilled"
        ? videoModelsRes.value.items.map((m) => ({
            id: m.modelId,
            label: m.title || m.modelId,
            description: m.shortDescription,
            category: m.category,
          }))
        : [];

    const agentModelsRes_err =
      agentModelsRes.status === "rejected" ? agentModelsRes.reason : null;
    const allFailed =
      agentModelsRes.status === "rejected" &&
      imageModelsRes.status === "rejected" &&
      videoModelsRes.status === "rejected";

    if (allFailed && agentModelsRes_err) {
      const formatted = formatServerError(agentModelsRes_err);
      return NextResponse.json(
        { error: formatted.message, code: formatted.code, source: "error", agentModels: [], imageModels: [], videoModels: [] },
        { status: formatted.status }
      );
    }

    const catalog: ModelCatalog = {
      source: "live",
      agentModels,
      imageModels,
      videoModels,
    };

    return NextResponse.json(catalog);
  } catch (err) {
    const formatted = formatServerError(err);
    return NextResponse.json({ error: formatted.message }, { status: formatted.status });
  }
}
