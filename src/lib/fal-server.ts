import { createFalClient, type FalClient, type AgentRequest, AgentRequestError, ApiError } from "@fal-ai/client";
import type { GenerationControls } from "./types";

export function isFalConfigured(): boolean {
  return Boolean(process.env.FAL_KEY && process.env.FAL_KEY.trim().length > 0);
}

let cachedClient: FalClient | null = null;
let cachedKey: string | undefined;

/**
 * Returns a server-only fal client configured from process.env.FAL_KEY.
 * Re-initializes cleanly if FAL_KEY changes during dev restarts.
 */
export function getFalClient(): FalClient {
  const key = process.env.FAL_KEY?.trim();
  if (!key) {
    throw new MissingFalKeyError();
  }
  if (!cachedClient || cachedKey !== key) {
    cachedClient = createFalClient({
      credentials: key,
      retry: { maxRetries: 3 },
    });
    cachedKey = key;
  }
  return cachedClient;
}

export class MissingFalKeyError extends Error {
  readonly status = 503;
  readonly code = "MISSING_FAL_KEY";
  constructor() {
    super(
      "FAL_KEY is not configured on the server. Add a fal API key with the AGENT permission preset to .env.local and restart the dev server."
    );
    this.name = "MissingFalKeyError";
  }
}

export function buildFalRequestOverrides(
  controls?: Partial<GenerationControls>
): NonNullable<AgentRequest["fal"]> {
  const falOptions: NonNullable<AgentRequest["fal"]> = {};
  if (controls?.onAmbiguityAsk !== false) {
    falOptions.on_ambiguity = "ask";
  }

  const overrides: NonNullable<NonNullable<AgentRequest["fal"]>["generation_settings_overrides"]> = {};
  const prefs: NonNullable<typeof overrides.preferences> = {};
  if (controls?.aspectRatio) prefs.aspect_ratio = controls.aspectRatio;
  if (controls?.resolution) prefs.resolution = controls.resolution;
  if (typeof controls?.duration === "number" && controls.duration > 0) {
    prefs.duration = controls.duration;
  }
  if (Object.keys(prefs).length > 0) {
    overrides.preferences = prefs;
  }

  const preferredModels: NonNullable<typeof overrides.preferredModels> = {};
  if (controls?.imageModel) {
    preferredModels["text-to-image"] = controls.imageModel;
  }
  if (controls?.videoModel) {
    preferredModels["text-to-video"] = controls.videoModel;
    preferredModels["image-to-video"] = controls.videoModel;
  }
  if (Object.keys(preferredModels).length > 0) {
    overrides.preferredModels = preferredModels;
  }

  if (typeof controls?.reviewBeforeGenerating === "boolean") {
    overrides.reviewBeforeGenerating = controls.reviewBeforeGenerating;
  }

  if (Object.keys(overrides).length > 0) {
    falOptions.generation_settings_overrides = overrides;
  }

  return falOptions;
}

export function formatServerError(err: unknown): {
  message: string;
  status: number;
  code?: string;
} {
  if (err instanceof MissingFalKeyError) {
    return { message: err.message, status: err.status, code: err.code };
  }
  if (err instanceof AgentRequestError) {
    const status = err.status ?? 502;
    if (status === 401 || status === 403) {
      const detail = err.message || "";
      const isLocked = /account is locked|exhausted balance|user is locked/i.test(detail);
      if (isLocked) {
        return {
          message:
            "fal returned 403: Account is locked (balance is $0.00). Add a small credit at fal.ai/dashboard/billing to run live generations, or unset FAL_KEY to use Interactive Preview mode.",
          status,
          code: "ACCOUNT_LOCKED",
        };
      }
      return {
        message: detail
          ? `fal rejected the request (${status}): ${detail}. Use a key with the AGENT preset permissions (or Full access on the dashboard).`
          : "fal rejected the request (401/403). Make sure your FAL_KEY uses the AGENT permission preset and has access to the requested feature/model.",
        status,
        code: "AGENT_AUTH_ERROR",
      };
    }
    return {
      message: err.message || "Agent request failed.",
      status,
      code: "AGENT_REQUEST_ERROR",
    };
  }
  if (err instanceof ApiError) {
    return {
      message: err.message || "fal API error.",
      status: err.status || 502,
      code: "FAL_API_ERROR",
    };
  }
  if (err instanceof Error) {
    return { message: err.message, status: 500 };
  }
  return { message: "Unexpected server error.", status: 500 };
}
