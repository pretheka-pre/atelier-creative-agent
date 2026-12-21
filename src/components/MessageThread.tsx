"use client";

import type {
  AgentAnswer,
  AgentArtifact,
  AgentBlock,
  AgentOperation,
} from "@fal-ai/client";
import {
  CircleAlert,
  Film,
  Image as ImageIcon,
  Palette,
  RefreshCw,
  Sparkles,
  Wand2,
} from "lucide-react";
import type { ThreadTurn } from "@/lib/types";
import { ActivityCard } from "./ActivityCard";
import { InputRequestCard } from "./InputRequestCard";
import { MediaCard } from "./MediaCard";

interface StarterPrompt {
  title: string;
  subtitle: string;
  prompt: string;
  icon: "image" | "video" | "palette" | "wand";
}

const STARTER_PROMPTS: StarterPrompt[] = [
  {
    title: "Studio product hero",
    subtitle: "Editorial bottle photography with dramatic rim lighting",
    prompt:
      "Create an editorial studio product photograph of a frosted amber glass perfume bottle resting on wet dark slate, soft rim lighting, minimalist composition.",
    icon: "image",
  },
  {
    title: "Cinematic 5s video shot",
    subtitle: "Slow dolly move through a neon rainy Tokyo alley",
    prompt:
      "Generate a 5-second cinematic video of a quiet rainy Tokyo alley at dusk, glowing reflections on wet pavement, gentle camera push-in, film grain.",
    icon: "video",
  },
  {
    title: "Brand launch campaign",
    subtitle: "Ask me questions first to nail the art direction",
    prompt: "Help me design a visual campaign for a new matcha café launch.",
    icon: "palette",
  },
  {
    title: "Restyle & animate",
    subtitle: "Attach a photo to edit it or bring it to life",
    prompt:
      "Give me three strong art directions for turning a rough product sketch into a polished launch visual.",
    icon: "wand",
  },
];

interface MessageThreadProps {
  turns: ThreadTurn[];
  onStarterClick: (prompt: string) => void;
  onAnswerInput: (
    responseId: string,
    inputRequestId: string,
    answer: AgentAnswer,
    summaryLabel: string,
    isDemo: boolean
  ) => Promise<void>;
  onUseArtifactAsReference: (artifact: AgentArtifact, url: string) => void;
  onOpenLightbox: (artifact: AgentArtifact, url: string) => void;
  onRetryPrompt?: (text: string) => void;
  onEnablePreviewAndRetry?: (text: string) => void;
  falConfigured?: boolean;
  answeringDisabled?: boolean;
}

export function MessageThread({
  turns,
  onStarterClick,
  onAnswerInput,
  onUseArtifactAsReference,
  onOpenLightbox,
  onRetryPrompt,
  onEnablePreviewAndRetry,
  falConfigured,
  answeringDisabled,
}: MessageThreadProps) {
  if (turns.length === 0) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-4 py-10">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400/20 to-orange-500/20 ring-1 ring-amber-400/30">
            <Sparkles className="h-6 w-6 text-amber-300" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-100 sm:text-3xl">
            What are we creating today?
          </h1>
          <p className="mx-auto mt-2 max-w-lg text-sm text-zinc-400">
            Describe an image, video, or campaign. Attach reference media, answer
            clarifying questions inline, and iterate in one thread.
          </p>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2">
          {STARTER_PROMPTS.map((item) => {
            const Icon =
              item.icon === "video"
                ? Film
                : item.icon === "palette"
                  ? Palette
                  : item.icon === "wand"
                    ? Wand2
                    : ImageIcon;

            return (
              <button
                key={item.title}
                type="button"
                onClick={() => onStarterClick(item.prompt)}
                className="group rounded-2xl border border-white/[0.08] bg-[var(--bg-surface)] p-4 text-left transition hover:border-amber-400/35 hover:bg-[var(--bg-surface-hover)]"
              >
                <div className="flex items-center gap-2 text-xs font-medium text-zinc-100">
                  <Icon className="h-3.5 w-3.5 text-amber-400 transition group-hover:scale-110" />
                  <span>{item.title}</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                  {item.subtitle}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-6">
      {turns.map((turn, idx) => {
        if (turn.role === "user") {
          return (
            <div key={turn.id} className="flex flex-col items-end gap-2">
              {turn.attachments && turn.attachments.length > 0 && (
                <div className="flex flex-wrap justify-end gap-2">
                  {turn.attachments.map((att) => (
                    <div
                      key={att.id}
                      className="overflow-hidden rounded-xl border border-white/[0.1] bg-[var(--bg-surface)]"
                    >
                      {att.kind === "video" && (att.previewUrl || att.url) ? (
                        <video
                          src={att.previewUrl || att.url}
                          className="h-24 w-36 object-cover"
                          muted
                          playsInline
                        />
                      ) : att.previewUrl || att.url ? (
                        <img
                          src={att.previewUrl || att.url}
                          alt={att.name}
                          className="h-24 w-24 object-cover"
                        />
                      ) : (
                        <div className="px-3 py-2 text-[11px] text-zinc-300">
                          {att.name}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {turn.text && (
                <div className="max-w-[85%] rounded-2xl rounded-br-md bg-zinc-100 px-4 py-2.5 text-sm leading-relaxed text-zinc-950">
                  {turn.text}
                </div>
              )}
            </div>
          );
        }

        // Assistant turn
        const resp = turn.response;
        const operations: AgentOperation[] =
          resp?.output.filter(
            (item): item is AgentOperation => item.type === "fal.operation"
          ) ?? [];
        const planBlocks: AgentBlock[] =
          resp?.output
            .filter((item) => item.type === "message")
            .flatMap((msg) =>
              msg.content.filter((part): part is AgentBlock => part.type === "fal.block")
            ) ?? [];
        const artifacts = resp?.artifacts ?? [];
        const pendingRequests =
          resp?.output.filter((item) => item.type === "fal.input_request") ?? [];
        const cost = resp?.usage?.cost;
        const costValue = cost?.settled ?? cost?.estimated;

        const prevUserText =
          idx > 0 && turns[idx - 1]?.role === "user" ? turns[idx - 1].text : undefined;

        return (
          <div key={turn.id} className="flex items-start gap-3">
            <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400/20 to-orange-500/20 ring-1 ring-amber-400/30">
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            </div>

            <div className="min-w-0 flex-1 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-zinc-200">Atelier Agent</span>
                {turn.isDemo && (
                  <span className="rounded-md bg-amber-400/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-300">
                    Simulated Preview
                  </span>
                )}
                {!turn.isDemo && typeof costValue === "number" && costValue > 0 && (
                  <span className="font-mono text-[10px] text-zinc-500">
                    ${costValue.toFixed(3)}
                  </span>
                )}
              </div>

              {resp && (
                <ActivityCard
                  phase={resp.fal.phase}
                  activities={resp.fal.activities ?? []}
                  operations={operations}
                  planBlocks={planBlocks}
                />
              )}

              {!resp && !turn.error && (
                <div className="flex items-center gap-2 text-xs text-zinc-400">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-amber-400" />
                  <span>Connecting to fal Agent...</span>
                </div>
              )}

              {resp?.output_text && (
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-200">
                  {resp.output_text}
                </p>
              )}

              {pendingRequests.length > 0 && resp && (
                <div className="space-y-2.5">
                  {pendingRequests.map((req) => (
                    <InputRequestCard
                      key={req.id}
                      request={req}
                      disabled={answeringDisabled}
                      onSubmit={(inputRequestId, answer, summary) =>
                        onAnswerInput(
                          resp.id,
                          inputRequestId,
                          answer,
                          summary,
                          Boolean(turn.isDemo)
                        )
                      }
                    />
                  ))}
                </div>
              )}

              {artifacts.length > 0 && (
                <div
                  className={`grid gap-3 ${
                    artifacts.length === 1 ? "grid-cols-1 max-w-xl" : "sm:grid-cols-2"
                  }`}
                >
                  {artifacts.map((artifact) => (
                    <MediaCard
                      key={artifact.id}
                      artifact={artifact}
                      onUseAsReference={onUseArtifactAsReference}
                      onOpenLightbox={onOpenLightbox}
                    />
                  ))}
                </div>
              )}

              {(turn.error || resp?.error) && (
                <div className="flex items-start justify-between gap-3 rounded-xl border border-rose-500/25 bg-rose-500/[0.08] px-3.5 py-2.5 text-xs text-rose-200">
                  <div className="flex items-start gap-2">
                    <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-300" />
                    <span>{turn.error || resp?.error?.message}</span>
                  </div>
                  {prevUserText && onRetryPrompt && (
                    <div className="flex shrink-0 items-center gap-1.5">
                      {!falConfigured &&
                        onEnablePreviewAndRetry &&
                        (turn.error || "").includes("FAL_KEY") && (
                          <button
                            type="button"
                            onClick={() => onEnablePreviewAndRetry(prevUserText)}
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-zinc-100 px-2.5 py-1 text-[11px] font-medium text-zinc-950 hover:bg-white"
                          >
                            <Sparkles className="h-3 w-3" />
                            Try Preview
                          </button>
                        )}
                      <button
                        type="button"
                        onClick={() => onRetryPrompt(prevUserText)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-rose-400/25 bg-rose-500/15 px-2 py-1 text-[11px] font-medium text-rose-100 hover:bg-rose-500/25"
                      >
                        <RefreshCw className="h-3 w-3" />
                        Retry
                      </button>
                    </div>
                  )}
                </div>
              )}

              {resp?.status === "cancelled" && !turn.error && (
                <div className="text-[11px] text-zinc-500">Generation cancelled.</div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
