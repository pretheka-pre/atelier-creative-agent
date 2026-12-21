"use client";

import { useState } from "react";
import {
  MessageSquare,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
  PanelLeftClose,
} from "lucide-react";
import type { ConversationThread, ServerStatus } from "@/lib/types";

interface SidebarProps {
  threads: ConversationThread[];
  activeThreadId: string | null;
  status: ServerStatus | null;
  demoMode: boolean;
  onSelectThread: (id: string) => void;
  onNewThread: () => void;
  onDeleteThread: (id: string) => void;
  onCloseMobile?: () => void;
  onCollapseDesktop?: () => void;
}

export function Sidebar({
  threads,
  activeThreadId,
  status,
  demoMode,
  onSelectThread,
  onNewThread,
  onDeleteThread,
  onCloseMobile,
  onCollapseDesktop,
}: SidebarProps) {
  const [query, setQuery] = useState("");

  const filtered = query.trim()
    ? threads.filter((t) => t.title.toLowerCase().includes(query.toLowerCase()))
    : threads;

  return (
    <aside className="flex h-full w-68 shrink-0 flex-col border-r border-white/[0.07] bg-[var(--bg-sidebar)]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-amber-400 to-orange-500 text-zinc-950 shadow-sm">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <div className="text-sm font-semibold tracking-tight text-zinc-100">
              Atelier
            </div>
            <div className="text-[10px] font-medium tracking-wide text-zinc-500">
              Creative Agent Studio
            </div>
          </div>
        </div>
        {onCollapseDesktop && (
          <button
            type="button"
            onClick={onCollapseDesktop}
            className="hidden rounded-lg p-1.5 text-zinc-500 transition hover:bg-white/[0.06] hover:text-zinc-200 md:inline-flex"
            aria-label="Collapse sidebar"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        )}
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-white md:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* New Chat Button */}
      <div className="px-3 pb-2.5">
        <button
          type="button"
          onClick={onNewThread}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-zinc-100 px-3 py-2 text-xs font-medium text-zinc-950 transition hover:bg-white"
        >
          <Plus className="h-3.5 w-3.5" />
          New creative thread
        </button>
      </div>

      {/* Search */}
      <div className="px-3 pb-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search threads..."
            className="w-full rounded-lg border border-white/[0.07] bg-white/[0.03] py-1.5 pl-8 pr-3 text-xs text-zinc-200 placeholder:text-zinc-500 focus:border-white/[0.18] focus:outline-none"
          />
        </div>
      </div>

      {/* History List */}
      <div className="flex-1 overflow-y-auto px-2 pb-3">
        <div className="px-2 pb-1.5 text-[10px] font-medium uppercase tracking-wider text-zinc-500">
          Conversations
        </div>

        {filtered.length === 0 ? (
          <div className="px-2 py-6 text-center text-xs text-zinc-500">
            {query ? "No matching threads." : "Your creative sessions will appear here."}
          </div>
        ) : (
          <div className="space-y-0.5">
            {filtered.map((thread) => {
              const active = thread.id === activeThreadId;
              const artifactCount = thread.turns.reduce(
                (acc, turn) => acc + (turn.response?.artifacts?.length ?? 0),
                0
              );

              return (
                <div
                  key={thread.id}
                  className={`group flex items-center gap-2 rounded-xl px-2.5 py-2 transition ${
                    active
                      ? "bg-white/[0.09] text-white"
                      : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectThread(thread.id)}
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                  >
                    <MessageSquare
                      className={`h-3.5 w-3.5 shrink-0 ${
                        thread.activeResponseId
                          ? "animate-pulse text-amber-400"
                          : active
                            ? "text-amber-400"
                            : "text-zinc-500"
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-medium">{thread.title}</div>
                      <div className="flex items-center gap-1.5 text-[10px] text-zinc-500">
                        {thread.isDemo && (
                          <span className="text-amber-400/80">Preview</span>
                        )}
                        {artifactCount > 0 && (
                          <span>
                            {artifactCount} {artifactCount === 1 ? "asset" : "assets"}
                          </span>
                        )}
                        {thread.activeResponseId && (
                          <span className="text-amber-300">Running...</span>
                        )}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteThread(thread.id);
                    }}
                    className="rounded-md p-1 text-zinc-500 opacity-0 transition hover:bg-white/[0.08] hover:text-rose-300 group-hover:opacity-100"
                    aria-label={`Delete ${thread.title}`}
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer Status */}
      <div className="border-t border-white/[0.07] px-3.5 py-3">
        <div className="flex items-center gap-2">
          <span
            className={`h-2 w-2 rounded-full ${
              status?.configured
                ? "bg-emerald-400"
                : demoMode
                  ? "bg-amber-400"
                  : "bg-zinc-500"
            }`}
          />
          <span className="truncate text-[11px] font-medium text-zinc-300">
            {status?.configured
              ? "fal Agent SDK · Live"
              : demoMode
                ? "Interactive Preview Mode"
                : "FAL_KEY not set"}
          </span>
        </div>
        <div className="mt-1 truncate font-mono text-[10px] text-zinc-500">
          {status?.sdkPackage ?? "@fal-ai/client@1.11.0-alpha.4"}
        </div>
      </div>
    </aside>
  );
}
