"use client";

import { useState } from "react";
import type { AgentAnswer, AgentInputRequest } from "@fal-ai/client";
import { Check, HelpCircle, Loader2, ShieldCheck, X } from "lucide-react";

interface InputRequestCardProps {
  request: AgentInputRequest;
  disabled?: boolean;
  onSubmit: (inputRequestId: string, answer: AgentAnswer, summaryLabel: string) => Promise<void>;
}

export function InputRequestCard({
  request,
  disabled,
  onSubmit,
}: InputRequestCardProps) {
  const [selected, setSelected] = useState<Record<string, string[]>>({});
  const [freeText, setFreeText] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const isPending = request.status === "pending";

  if (!isPending) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-2 text-xs text-zinc-400">
        {request.status === "answered" ? (
          <Check className="h-3.5 w-3.5 text-emerald-400" />
        ) : (
          <X className="h-3.5 w-3.5 text-zinc-500" />
        )}
        <span className="truncate">{request.prompt}</span>
        <span className="ml-auto shrink-0 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
          {request.status}
        </span>
      </div>
    );
  }

  if (request.kind === "approval") {
    const handleApproval = async (decision: "approve" | "reject") => {
      setSubmitting(true);
      try {
        await onSubmit(
          request.id,
          { kind: "approval", decision },
          decision === "approve" ? "Approved plan" : "Rejected plan"
        );
      } finally {
        setSubmitting(false);
      }
    };

    return (
      <div className="rounded-2xl border border-amber-400/25 bg-amber-500/[0.06] p-4">
        <div className="flex items-start gap-2.5">
          <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-400/15 text-amber-300">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-medium uppercase tracking-wider text-amber-300/90">
              Approval Required
            </div>
            <p className="mt-1 text-sm text-zinc-100">{request.prompt}</p>
            <div className="mt-3.5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={submitting || disabled}
                onClick={() => handleApproval("approve")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-100 px-3.5 py-2 text-xs font-medium text-zinc-950 transition hover:bg-white disabled:opacity-50"
              >
                {submitting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Check className="h-3.5 w-3.5" />
                )}
                Approve &amp; generate
              </button>
              <button
                type="button"
                disabled={submitting || disabled}
                onClick={() => handleApproval("reject")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.12] bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-zinc-200 transition hover:bg-white/[0.09] disabled:opacity-50"
              >
                <X className="h-3.5 w-3.5" />
                Cancel plan
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Clarification question card
  const toggleOption = (qId: string, optId: string, multiple: boolean) => {
    setSelected((prev) => {
      const current = prev[qId] ?? [];
      if (multiple) {
        return {
          ...prev,
          [qId]: current.includes(optId)
            ? current.filter((id) => id !== optId)
            : [...current, optId],
        };
      }
      return { ...prev, [qId]: [optId] };
    });
  };

  const handleSubmitQuestions = async () => {
    setSubmitting(true);
    try {
      const answers = request.questions.map((q) => ({
        question_id: q.id,
        selected_option_ids: selected[q.id] ?? [],
        ...(freeText[q.id]?.trim() ? { text: freeText[q.id].trim() } : {}),
      }));

      const summaryParts: string[] = [];
      for (const q of request.questions) {
        const pickedLabels = (selected[q.id] ?? [])
          .map((id) => q.options.find((o) => o.id === id)?.label)
          .filter(Boolean) as string[];
        if (pickedLabels.length) summaryParts.push(pickedLabels.join(", "));
        if (freeText[q.id]?.trim()) summaryParts.push(freeText[q.id].trim());
      }

      await onSubmit(
        request.id,
        { kind: "answers", answers },
        summaryParts.join(" · ") || "Submitted answer"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const canSubmit = request.questions.some(
    (q) => (selected[q.id]?.length ?? 0) > 0 || Boolean(freeText[q.id]?.trim())
  );

  return (
    <div className="rounded-2xl border border-sky-400/20 bg-sky-500/[0.05] p-4">
      <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-wider text-sky-300">
        <HelpCircle className="h-3.5 w-3.5" />
        <span>Agent needs clarification</span>
      </div>
      {request.prompt && (
        <p className="mt-1 text-sm font-medium text-zinc-100">{request.prompt}</p>
      )}

      <div className="mt-3.5 space-y-4">
        {request.questions.map((q) => {
          const picked = selected[q.id] ?? [];
          return (
            <div key={q.id} className="space-y-2">
              <div className="text-xs font-medium text-zinc-200">
                {q.text}
                {q.multiple && (
                  <span className="ml-1.5 text-[10px] font-normal text-zinc-400">
                    (Select all that apply)
                  </span>
                )}
              </div>

              {q.options.length > 0 && (
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {q.options.map((opt) => {
                    const active = picked.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => toggleOption(q.id, opt.id, q.multiple)}
                        className={`flex flex-col items-start rounded-xl border px-3 py-2 text-left transition ${
                          active
                            ? "border-sky-400/60 bg-sky-400/15 text-white"
                            : "border-white/[0.08] bg-white/[0.03] text-zinc-200 hover:border-white/[0.18] hover:bg-white/[0.06]"
                        }`}
                      >
                        <span className="text-xs font-medium">{opt.label}</span>
                        {opt.description && (
                          <span className="mt-0.5 text-[11px] text-zinc-400">
                            {opt.description}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {q.allow_text && (
                <input
                  type="text"
                  value={freeText[q.id] ?? ""}
                  onChange={(e) =>
                    setFreeText((prev) => ({ ...prev, [q.id]: e.target.value }))
                  }
                  placeholder="Or describe your own preference..."
                  className="w-full rounded-xl border border-white/[0.09] bg-black/30 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-sky-400/60 focus:outline-none"
                />
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex justify-end">
        <button
          type="button"
          disabled={!canSubmit || submitting || disabled}
          onClick={handleSubmitQuestions}
          className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-100 px-3.5 py-2 text-xs font-medium text-zinc-950 transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-45"
        >
          {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          Continue
        </button>
      </div>
    </div>
  );
}
