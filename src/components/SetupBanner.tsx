"use client";

import { useState } from "react";
import { Check, Copy, KeyRound, Play } from "lucide-react";

interface SetupBannerProps {
  demoMode: boolean;
  onToggleDemo: (enabled: boolean) => void;
}

export function SetupBanner({ demoMode, onToggleDemo }: SetupBannerProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyEnv = async () => {
    try {
      await navigator.clipboard.writeText("FAL_KEY=your_agent_key_here");
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="mx-auto mt-3 w-full max-w-3xl px-4">
      <div className="flex flex-col gap-2.5 rounded-2xl border border-amber-400/20 bg-amber-500/[0.06] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5">
          <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <div className="text-xs leading-relaxed text-zinc-200">
            <span className="font-medium text-amber-200">
              {demoMode ? "Interactive Preview active" : "FAL_KEY not configured"}
            </span>
            <span className="text-zinc-400">
              {" "}
              — Add a fal API key with the{" "}
              <code className="rounded bg-black/35 px-1 py-0.5 font-mono text-[10px] text-amber-200">
                AGENT
              </code>{" "}
              preset to{" "}
              <code className="rounded bg-black/35 px-1 py-0.5 font-mono text-[10px] text-zinc-200">
                .env.local
              </code>{" "}
              for live image &amp; video generations.
            </span>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={handleCopyEnv}
            className="inline-flex items-center gap-1 rounded-lg border border-white/[0.1] bg-black/30 px-2.5 py-1.5 text-[11px] text-zinc-200 hover:bg-black/50"
          >
            {copied ? (
              <Check className="h-3 w-3 text-emerald-400" />
            ) : (
              <Copy className="h-3 w-3" />
            )}
            {copied ? "Copied" : "Copy .env"}
          </button>
          <button
            type="button"
            onClick={() => onToggleDemo(!demoMode)}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition ${
              demoMode
                ? "border border-amber-400/40 bg-amber-400/20 text-amber-200"
                : "bg-zinc-100 text-zinc-950 hover:bg-white"
            }`}
          >
            <Play className="h-3 w-3" />
            {demoMode ? "Preview On" : "Try Preview"}
          </button>
        </div>
      </div>
    </div>
  );
}
