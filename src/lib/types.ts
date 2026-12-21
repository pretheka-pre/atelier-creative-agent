import type {
  AgentArtifact,
  AgentGenerationPreferences,
  AgentInputContent,
  AgentResponseView,
} from "@fal-ai/client";

export type MediaKind = "image" | "video" | "audio" | "3d" | "file";

export interface AttachmentItem {
  id: string;
  kind: "image" | "video" | "file" | "artifact";
  source: "upload" | "url" | "artifact";
  name: string;
  url?: string;
  mimeType?: string;
  artifactId?: string;
  previewUrl?: string;
}

export interface GenerationControls {
  agentModel: string | null;
  imageModel: string | null;
  videoModel: string | null;
  aspectRatio: NonNullable<AgentGenerationPreferences["aspect_ratio"]>;
  resolution: NonNullable<AgentGenerationPreferences["resolution"]>;
  duration: number;
  reviewBeforeGenerating: boolean;
  onAmbiguityAsk: boolean;
}

export const DEFAULT_CONTROLS: GenerationControls = {
  agentModel: null,
  imageModel: null,
  videoModel: null,
  aspectRatio: "16:9",
  resolution: "1080p",
  duration: 5,
  reviewBeforeGenerating: false,
  onAmbiguityAsk: true,
};

export interface ModelOption {
  id: string;
  label: string;
  description?: string;
  tag?: "recommended" | "experimental";
  category?: string;
}

export interface ModelCatalog {
  source: "live" | "unconfigured";
  agentModels: ModelOption[];
  imageModels: ModelOption[];
  videoModels: ModelOption[];
}

export interface ThreadTurn {
  id: string;
  role: "user" | "assistant";
  createdAt: string;
  /** Present on user turns */
  text?: string;
  attachments?: AttachmentItem[];
  /** Present on assistant turns */
  responseId?: string;
  response?: AgentResponseView;
  error?: string | null;
  isDemo?: boolean;
}

export interface ConversationThread {
  id: string;
  /** Real fal conversation ID once returned by the Agent SDK */
  falConversationId: string | null;
  title: string;
  createdAt: string;
  updatedAt: string;
  turns: ThreadTurn[];
  /** If non-null, a response is still running/pending and should recover on reload */
  activeResponseId: string | null;
  isDemo: boolean;
}

export interface ServerStatus {
  configured: boolean;
  sdkPackage: string;
}

export type StreamEnvelope =
  | { type: "accepted"; responseId: string; conversationId: string; response: AgentResponseView }
  | { type: "snapshot"; response: AgentResponseView }
  | { type: "done"; response: AgentResponseView }
  | { type: "error"; message: string; status?: number; code?: string };

export function attachmentsToInputContent(
  text: string,
  attachments: AttachmentItem[]
): AgentInputContent[] {
  const content: AgentInputContent[] = [];
  const trimmed = text.trim();
  if (trimmed) {
    content.push({ type: "input_text", text: trimmed });
  }
  for (const att of attachments) {
    if (att.kind === "artifact" && att.artifactId) {
      content.push({
        type: "fal.input_artifact",
        artifact_id: att.artifactId,
        revision: 1,
      });
    } else if (att.kind === "image" && att.url) {
      content.push({
        type: "input_image",
        image_url: att.url,
      });
    } else if (att.url) {
      content.push({
        type: "input_file",
        file_url: att.url,
        ...(att.mimeType ? { mime_type: att.mimeType } : {}),
      });
    }
  }
  return content;
}

export function getArtifactUrl(artifact: AgentArtifact): string | null {
  if (!artifact.files || artifact.files.length === 0) return null;
  const preferred =
    artifact.files.find((f) => f.role === "primary" || f.role === "output") ??
    artifact.files[0];
  return preferred?.url ?? null;
}

export function getArtifactMime(artifact: AgentArtifact): string | undefined {
  return artifact.files?.[0]?.mime_type;
}

export function isActiveResponse(response?: AgentResponseView | null): boolean {
  if (!response) return false;
  return response.status === "queued" || response.status === "in_progress";
}

export function inferMediaKindFromUrl(url: string): "image" | "video" | "file" {
  const clean = url.split("?")[0].toLowerCase();
  if (/\.(mp4|webm|mov|m4v|ogv)$/.test(clean)) return "video";
  if (/\.(png|jpe?g|webp|gif|avif|bmp|svg)$/.test(clean)) return "image";
  return "image";
}
