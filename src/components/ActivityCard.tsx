"use client";

import { useState } from "react";
import type {
  AgentActivity,
  AgentBlock,
  AgentOperation,
  AgentPlanBlock,
} from "@fal-ai/client";
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  Loader2,
  Sparkles,
  Wrench,
  ListChecks,
  Clock,
} from "lucide-react";

interface ActivityCardProps {
  phase: "queued" | "running" | "waiting_for_input" | "cancelling" | "finished";
  activities: AgentActivity[];
  operations: AgentOperation[];
  planBlocks: AgentBlock[];
}

function isPlanBlock(block: AgentBlock): block is AgentPlanBlock {
  return (
    block.kind === "plan" &&
    typeof block.data === "object" &&
    block.data !== null &&
    Array.isArray((block.data as { steps?: unknown }).steps)
  );
}

export function ActivityCard({
  phase,
  activities,
  operations,
  planBlocks,
}: ActivityCardProps) {
  const isBusy = phase === "queued" || phase === "running" || phase === "cancelling";
  const [expanded, setExpanded] = useState(false);

  const visiblePlans = planBlocks.filter(isPlanBlock);
  const hasDetails = activities.length > 0;

  if (!isBusy && operations.length === 0 && activities.length === 0 && visiblePlans.length === 0) {
    return null;
  }

  return (
    <div className="space-y-2.5">
      {/* Live operations (generation jobs, multi-step progress) */}
      {operations.map((op) => {
        const isRunning = op.status === "queued" || op.status === "in_progress";
        const pct =
          op.progress?.total && op.progress.total > 0
            ? Math.min(100, Math.round((op.progress.completed / op.progress.total) * 100))
            : null;

        return (
          <div
            key={op.id}
            className="rounded-xl border border-white/[0.08] bg-[var(--bg-surface)] px-3.5 py-2.5"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                {isRunning ? (
                  <div className="relative flex h-4 w-4 shrink-0 items-center justify-center">
                    <span className="animate-pulse-ring absolute h-4 w-4 rounded-full bg-amber-400/35" />
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-400" />
                  </div>
                ) : op.status === "completed" ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                ) : (
                  <CircleAlert className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                )}
                <span className="truncate text-xs font-medium text-zinc-100">
                  {op.name}
                </span>
              </div>
              <span className="shrink-0 font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                {op.status.replace("_", " ")}
              </span>
            </div>

            {op.progress?.message && (
              <p className="mt-1 pl-6 text-xs text-zinc-400">{op.progress.message}</p>
            )}

            {isRunning && (
              <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-white/[0.06]">
                <div
                  className={`h-full rounded-full bg-gradient-to-r from-amber-500 to-orange-400 transition-all duration-500 ${
                    pct === null ? "w-1/2 animate-pulse" : ""
                  }`}
                  style={pct !== null ? { width: `${Math.max(12, pct)}%` } : undefined}
                />
              </div>
            )}

            {op.error && (
              <p className="mt-1.5 pl-6 text-xs text-rose-300">{op.error.message}</p>
            )}
          </div>
        );
      })}

      {/* Plan blocks returned by the agent */}
      {visiblePlans.map((plan) => (
        <div
          key={plan.id}
          className="rounded-xl border border-white/[0.08] bg-[var(--bg-surface)] px-3.5 py-3"
        >
          <div className="mb-2 flex items-center gap-2 text-xs font-medium text-zinc-200">
            <ListChecks className="h-3.5 w-3.5 text-amber-400" />
            <span>{plan.data.title || "Creative plan"}</span>
          </div>
          <ol className="space-y-1.5">
            {plan.data.steps.map((step, idx) => (
              <li
                key={step.id}
                className="flex items-start gap-2.5 text-xs text-zinc-300"
              >
                <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-white/[0.07] font-mono text-[10px] text-zinc-300">
                  {idx + 1}
                </span>
                <div className="min-w-0">
                  <div className="font-medium text-zinc-200">{step.label}</div>
                  {step.detail && (
                    <div className="text-[11px] text-zinc-400">{step.detail}</div>
                  )}
                  {step.endpoint_id && (
                    <div className="mt-0.5 font-mono text-[10px] text-zinc-500">
                      {step.endpoint_id}
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </div>
      ))}

      {/* Expandable tool / reasoning trace */}
      {(hasDetails || (isBusy && operations.length === 0)) && (
        <div>
          <button
            type="button"
            onClick={() => hasDetails && setExpanded((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] transition-colors ${
              hasDetails
                ? "text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200"
                : "cursor-default text-zinc-400"
            }`}
          >
            {isBusy ? (
              <Loader2 className="h-3 w-3 animate-spin text-amber-400" />
            ) : (
              <Sparkles className="h-3 w-3 text-zinc-500" />
            )}
            <span>
              {isBusy
                ? phase === "queued"
                  ? "Queued on fal Agent..."
                  : phase === "cancelling"
                    ? "Cancelling run..."
                    : "Agent is working..."
                : `${activities.length} ${activities.length === 1 ? "step" : "steps"} completed`}
            </span>
            {hasDetails &&
              (expanded ? (
                <ChevronDown className="h-3 w-3 text-zinc-500" />
              ) : (
                <ChevronRight className="h-3 w-3 text-zinc-500" />
              ))}
          </button>

          {expanded && hasDetails && (
            <div className="mt-1.5 space-y-1.5 rounded-xl border border-white/[0.07] bg-black/25 p-2.5">
              {activities.map((act) => (
                <div
                  key={act.id}
                  className="flex items-start gap-2 rounded-lg px-2 py-1.5 text-[11px]"
                >
                  {act.kind === "tool" ? (
                    <Wrench className="mt-0.5 h-3 w-3 shrink-0 text-sky-400" />
                  ) : (
                    <Sparkles className="mt-0.5 h-3 w-3 shrink-0 text-amber-400" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-zinc-200">{act.label}</span>
                      {typeof act.duration_ms === "number" && (
                        <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[10px] text-zinc-500">
                          <Clock className="h-2.5 w-2.5" />
                          {(act.duration_ms / 1000).toFixed(1)}s
                        </span>
                      )}
                    </div>
                    {act.kind === "reasoning" && act.content && (
                      <p className="mt-0.5 whitespace-pre-wrap text-zinc-400">
                        {act.content}
                      </p>
                    )}
                    {act.kind === "tool" && act.name && (
                      <p className="mt-0.5 font-mono text-[10px] text-zinc-500">
                        {act.name}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
