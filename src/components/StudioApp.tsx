"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AgentAnswer, AgentArtifact, AgentResponseView } from "@fal-ai/client";
import { Menu, PanelLeftOpen, Sparkles, X } from "lucide-react";
import { consumeSseStream } from "@/lib/sse";
import {
  loadActiveThreadId,
  loadControls,
  loadThreads,
  saveActiveThreadId,
  saveControls,
  saveThreads,
} from "@/lib/storage";
import {
  DEFAULT_CONTROLS,
  type AttachmentItem,
  type ConversationThread,
  type GenerationControls,
  type ModelCatalog,
  type ServerStatus,
  type StreamEnvelope,
  type ThreadTurn,
} from "@/lib/types";
import { Composer } from "./Composer";
import { MediaLightbox } from "./MediaCard";
import { MessageThread } from "./MessageThread";
import { SetupBanner } from "./SetupBanner";
import { Sidebar } from "./Sidebar";

const EMPTY_MODELS: ModelCatalog = {
  source: "unconfigured",
  agentModels: [],
  imageModels: [],
  videoModels: [],
};

function makeTitleFromPrompt(text: string, attachments: AttachmentItem[]): string {
  const clean = text.trim().replace(/\s+/g, " ");
  if (clean) return clean.length > 42 ? `${clean.slice(0, 42)}…` : clean;
  if (attachments.length > 0) return `Edit ${attachments[0].name}`;
  return "New creative thread";
}

export function StudioApp() {
  const [hydrated, setHydrated] = useState(false);
  const [threads, setThreads] = useState<ConversationThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [controls, setControls] = useState<GenerationControls>(DEFAULT_CONTROLS);
  const [status, setStatus] = useState<ServerStatus | null>(null);
  const [models, setModels] = useState<ModelCatalog>(EMPTY_MODELS);
  const [demoMode, setDemoMode] = useState(false);

  const [draftText, setDraftText] = useState("");
  const [draftAttachments, setDraftAttachments] = useState<AttachmentItem[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [activeStreamResponseId, setActiveStreamResponseId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [lightbox, setLightbox] = useState<{ artifact: AgentArtifact; url: string } | null>(
    null
  );

  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const recoveredIdsRef = useRef<Set<string>>(new Set());

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 4500);
  }, []);

  // Hydrate persisted state on client mount
  useEffect(() => {
    const savedThreads = loadThreads();
    const savedActive = loadActiveThreadId();
    const savedControls = loadControls();

    setThreads(savedThreads);
    setActiveThreadId(
      savedActive && savedThreads.some((t) => t.id === savedActive)
        ? savedActive
        : savedThreads[0]?.id ?? null
    );
    setControls(savedControls);
    setHydrated(true);
  }, []);

  // Fetch server status and live model catalog
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/status");
        if (!res.ok) return;
        const data = (await res.json()) as ServerStatus;
        if (!cancelled) {
          setStatus(data);
          if (data.configured) {
            setDemoMode(false);
            const mRes = await fetch("/api/models");
            if (mRes.ok) {
              const catalog = (await mRes.json()) as ModelCatalog;
              if (!cancelled) setModels(catalog);
            } else {
              const errData = (await mRes.json().catch(() => ({}))) as { error?: string };
              if (!cancelled && errData.error) {
                showToast(errData.error);
              }
            }
          }
        }
      } catch {
        // Server status probe failed silently
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Persist changes to localStorage
  useEffect(() => {
    if (!hydrated) return;
    saveThreads(threads);
  }, [threads, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    saveActiveThreadId(activeThreadId);
  }, [activeThreadId, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    saveControls(controls);
  }, [controls, hydrated]);

  const activeThread = threads.find((t) => t.id === activeThreadId) ?? null;

  // Auto-scroll on new turn / response updates
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [activeThread?.turns.length, isStreaming]);

  const updateThread = useCallback(
    (threadId: string, updater: (thread: ConversationThread) => ConversationThread) => {
      setThreads((prev) => prev.map((t) => (t.id === threadId ? updater(t) : t)));
    },
    []
  );

  const attachSnapshotToTurn = useCallback(
    (threadId: string, turnId: string, response: AgentResponseView, clearActive: boolean) => {
      updateThread(threadId, (thread) => ({
        ...thread,
        updatedAt: new Date().toISOString(),
        falConversationId:
          response.fal.conversation_id && !thread.isDemo
            ? response.fal.conversation_id
            : thread.falConversationId,
        activeResponseId: clearActive ? null : response.id,
        turns: thread.turns.map((turn) =>
          turn.id === turnId
            ? { ...turn, responseId: response.id, response, error: null }
            : turn
        ),
      }));
    },
    [updateThread]
  );

  const handleStreamEvent = useCallback(
    (threadId: string, turnId: string, event: StreamEnvelope) => {
      if (event.type === "accepted") {
        setActiveStreamResponseId(event.responseId);
        attachSnapshotToTurn(threadId, turnId, event.response, false);
      } else if (event.type === "snapshot") {
        setActiveStreamResponseId(event.response.id);
        const stillRunning =
          event.response.fal.phase === "queued" ||
          event.response.fal.phase === "running" ||
          event.response.fal.phase === "cancelling";
        attachSnapshotToTurn(threadId, turnId, event.response, !stillRunning);
      } else if (event.type === "done") {
        const waiting = event.response.fal.phase === "waiting_for_input";
        attachSnapshotToTurn(threadId, turnId, event.response, !waiting);
        setActiveStreamResponseId(null);
      } else if (event.type === "error") {
        updateThread(threadId, (thread) => ({
          ...thread,
          activeResponseId: null,
          updatedAt: new Date().toISOString(),
          turns: thread.turns.map((turn) =>
            turn.id === turnId ? { ...turn, error: event.message } : turn
          ),
        }));
        setActiveStreamResponseId(null);
      }
    },
    [attachSnapshotToTurn, updateThread]
  );

  // Resume an in-progress real fal Agent response by ID
  const resumeResponseStream = useCallback(
    async (threadId: string, turnId: string, responseId: string) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setIsStreaming(true);
      setActiveStreamResponseId(responseId);

      try {
        const res = await fetch(`/api/agent/responses/${responseId}/stream`, {
          method: "GET",
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error("Could not reconnect to active response.");
        }
        await consumeSseStream(
          res,
          (event) => handleStreamEvent(threadId, turnId, event),
          controller.signal
        );
      } catch (err) {
        if (!controller.signal.aborted) {
          showToast(
            err instanceof Error ? err.message : "Lost connection while resuming task."
          );
        }
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
          setIsStreaming(false);
          setActiveStreamResponseId(null);
        }
      }
    },
    [handleStreamEvent, showToast]
  );

  // Crash-safe task recovery after browser reload
  useEffect(() => {
    if (!hydrated || !status?.configured || !activeThread) return;
    if (activeThread.isDemo || !activeThread.activeResponseId) return;
    const rid = activeThread.activeResponseId;
    if (recoveredIdsRef.current.has(rid)) return;
    const targetTurn = activeThread.turns.find(
      (t) => t.role === "assistant" && t.responseId === rid
    );
    if (!targetTurn) return;
    recoveredIdsRef.current.add(rid);
    void resumeResponseStream(activeThread.id, targetTurn.id, rid);
  }, [hydrated, status?.configured, activeThread, resumeResponseStream]);

  const sendPrompt = useCallback(
    async (overrideText?: string, forceDemo?: boolean) => {
      const promptText = (overrideText ?? draftText).trim();
      const attachments = overrideText ? [] : [...draftAttachments];
      if (!promptText && attachments.length === 0) return;

      const useDemo = forceDemo ?? (!status?.configured && demoMode);

      // Clear draft right away for snappy UX
      if (!overrideText) {
        setDraftText("");
        setDraftAttachments([]);
      }

      const now = new Date().toISOString();
      const userTurnId = `u_${Date.now()}`;
      const assistantTurnId = `a_${Date.now() + 1}`;

      const userTurn: ThreadTurn = {
        id: userTurnId,
        role: "user",
        createdAt: now,
        text: promptText,
        attachments,
      };
      const assistantTurn: ThreadTurn = {
        id: assistantTurnId,
        role: "assistant",
        createdAt: now,
        isDemo: useDemo,
      };

      let targetThreadId = activeThread?.id ?? null;
      let conversationIdToSend = activeThread?.falConversationId ?? null;

      if (!targetThreadId || (activeThread && activeThread.isDemo !== useDemo)) {
        targetThreadId = `t_${Date.now()}`;
        conversationIdToSend = null;
        const newThread: ConversationThread = {
          id: targetThreadId,
          falConversationId: null,
          title: makeTitleFromPrompt(promptText, attachments),
          createdAt: now,
          updatedAt: now,
          turns: [userTurn, assistantTurn],
          activeResponseId: null,
          isDemo: useDemo,
        };
        setThreads((prev) => [newThread, ...prev]);
        setActiveThreadId(targetThreadId);
      } else {
        updateThread(targetThreadId, (thread) => ({
          ...thread,
          title:
            thread.turns.length === 0
              ? makeTitleFromPrompt(promptText, attachments)
              : thread.title,
          updatedAt: now,
          turns: [...thread.turns, userTurn, assistantTurn],
        }));
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setIsStreaming(true);

      const endpoint = useDemo ? "/api/agent/demo" : "/api/agent/stream";

      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            useDemo
              ? {
                  text: promptText,
                  conversationId: conversationIdToSend,
                  phase: "initial",
                  reviewBeforeGenerating: controls.reviewBeforeGenerating,
                  onAmbiguityAsk: controls.onAmbiguityAsk,
                }
              : {
                  text: promptText,
                  attachments,
                  conversationId: conversationIdToSend,
                  controls,
                }
          ),
          signal: controller.signal,
        });

        if (!res.ok) {
          const errData = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(errData.error || `Request failed (${res.status}).`);
        }

        await consumeSseStream(
          res,
          (event) => handleStreamEvent(targetThreadId!, assistantTurnId, event),
          controller.signal
        );
      } catch (err) {
        if (!controller.signal.aborted) {
          const message =
            err instanceof Error ? err.message : "Failed to reach the agent server.";
          updateThread(targetThreadId, (thread) => ({
            ...thread,
            activeResponseId: null,
            turns: thread.turns.map((turn) =>
              turn.id === assistantTurnId ? { ...turn, error: message } : turn
            ),
          }));
        }
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
          setIsStreaming(false);
          setActiveStreamResponseId(null);
        }
      }
    },
    [
      draftText,
      draftAttachments,
      status?.configured,
      demoMode,
      activeThread,
      controls,
      updateThread,
      handleStreamEvent,
    ]
  );

  const handleStop = useCallback(async () => {
    const rid = activeStreamResponseId ?? activeThread?.activeResponseId;
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);

    if (rid && !activeThread?.isDemo) {
      try {
        await fetch(`/api/agent/responses/${rid}/cancel`, { method: "POST" });
      } catch {
        // Server cancel best-effort
      }
    }

    if (activeThread) {
      updateThread(activeThread.id, (thread) => ({
        ...thread,
        activeResponseId: null,
      }));
    }
    setActiveStreamResponseId(null);
    showToast("Stopped current generation.");
  }, [activeStreamResponseId, activeThread, updateThread, showToast]);

  const handleAnswerInput = useCallback(
    async (
      responseId: string,
      inputRequestId: string,
      answer: AgentAnswer,
      summaryLabel: string,
      isDemoTurn: boolean
    ) => {
      if (!activeThread) return;
      const targetTurn = activeThread.turns.find(
        (t) => t.role === "assistant" && t.responseId === responseId
      );
      if (!targetTurn) return;

      if (isDemoTurn) {
        if (answer.kind === "approval" && answer.decision === "reject") {
          updateThread(activeThread.id, (thread) => ({
            ...thread,
            activeResponseId: null,
            turns: thread.turns.map((t) =>
              t.id === targetTurn.id && t.response
                ? {
                    ...t,
                    response: {
                      ...t.response,
                      status: "cancelled",
                      fal: { ...t.response.fal, phase: "finished" },
                      output: t.response.output.map((item) =>
                        item.type === "fal.input_request" && item.id === inputRequestId
                          ? { ...item, status: "rejected" as const }
                          : item
                      ),
                    },
                  }
                : t
            ),
          }));
          return;
        }

        // Continue simulated preview seamlessly
        abortRef.current?.abort();
        const controller = new AbortController();
        abortRef.current = controller;
        setIsStreaming(true);

        const prevPrompt =
          activeThread.turns
            .slice(0, activeThread.turns.indexOf(targetTurn))
            .reverse()
            .find((t) => t.role === "user")?.text ?? "";

        try {
          const res = await fetch("/api/agent/demo", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              text: prevPrompt,
              conversationId: activeThread.falConversationId,
              phase: "answered",
              answerSummary: summaryLabel,
            }),
            signal: controller.signal,
          });
          await consumeSseStream(
            res,
            (event) => handleStreamEvent(activeThread.id, targetTurn.id, event),
            controller.signal
          );
        } finally {
          if (abortRef.current === controller) {
            abortRef.current = null;
            setIsStreaming(false);
          }
        }
        return;
      }

      // Live fal Agent SDK answer + resume stream
      try {
        const res = await fetch(`/api/agent/responses/${responseId}/answer`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ input_request_id: inputRequestId, answer }),
        });
        const updated = (await res.json()) as AgentResponseView & { error?: string };
        if (!res.ok) {
          throw new Error(updated.error || "Failed to submit your answer.");
        }
        attachSnapshotToTurn(
          activeThread.id,
          targetTurn.id,
          updated,
          updated.fal.phase === "finished"
        );
        if (updated.fal.phase !== "finished" && updated.fal.phase !== "waiting_for_input") {
          void resumeResponseStream(activeThread.id, targetTurn.id, responseId);
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : "Could not submit answer.");
      }
    },
    [activeThread, attachSnapshotToTurn, handleStreamEvent, resumeResponseStream, showToast, updateThread]
  );

  const handleUseArtifactAsReference = useCallback(
    (artifact: AgentArtifact, url: string) => {
      const id = `ref_${artifact.id}`;
      setDraftAttachments((prev) => {
        if (prev.some((item) => item.artifactId === artifact.id)) return prev;
        return [
          ...prev,
          {
            id,
            kind: "artifact",
            source: "artifact",
            name:
              artifact.media_type === "video"
                ? "Generated video"
                : "Generated frame",
            artifactId: artifact.id,
            url,
            previewUrl: url,
          },
        ];
      });
      showToast("Attached to your next prompt as a reference.");
    },
    [showToast]
  );

  const handleNewThread = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setActiveStreamResponseId(null);
    setActiveThreadId(null);
    setDraftText("");
    setDraftAttachments([]);
    setMobileDrawerOpen(false);
  };

  const handleSelectThread = (id: string) => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setActiveStreamResponseId(null);
    setActiveThreadId(id);
    setMobileDrawerOpen(false);
  };

  const handleDeleteThread = (id: string) => {
    setThreads((prev) => {
      const next = prev.filter((t) => t.id !== id);
      if (activeThreadId === id) {
        setActiveThreadId(next[0]?.id ?? null);
      }
      return next;
    });
  };

  const handleStarterClick = (prompt: string) => {
    if (!status?.configured && !demoMode) {
      setDraftText(prompt);
      showToast("Add FAL_KEY to .env.local or click Try Preview to run this prompt.");
      return;
    }
    void sendPrompt(prompt);
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Sidebar */}
      {sidebarOpen && (
        <div className="hidden md:block">
          <Sidebar
            threads={threads}
            activeThreadId={activeThreadId}
            status={status}
            demoMode={demoMode}
            onSelectThread={handleSelectThread}
            onNewThread={handleNewThread}
            onDeleteThread={handleDeleteThread}
            onCollapseDesktop={() => setSidebarOpen(false)}
          />
        </div>
      )}

      {/* Mobile Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div
            className="absolute inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div className="relative z-10 h-full">
            <Sidebar
              threads={threads}
              activeThreadId={activeThreadId}
              status={status}
              demoMode={demoMode}
              onSelectThread={handleSelectThread}
              onNewThread={handleNewThread}
              onDeleteThread={handleDeleteThread}
              onCloseMobile={() => setMobileDrawerOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Main Column */}
      <main className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="flex h-13 shrink-0 items-center justify-between border-b border-white/[0.06] px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-white md:hidden"
              aria-label="Open conversations"
            >
              <Menu className="h-4 w-4" />
            </button>
            {!sidebarOpen && (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="hidden rounded-lg p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-white md:inline-flex"
                aria-label="Expand sidebar"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
            )}
            <span className="truncate text-sm font-medium text-zinc-200">
              {activeThread?.title ?? "Atelier Studio"}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {status?.configured ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/20 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Live SDK
              </span>
            ) : demoMode ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/25 bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-200">
                <Sparkles className="h-3 w-3" />
                Interactive Preview
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-white/[0.04] px-2.5 py-1 text-[11px] text-zinc-400">
                Setup needed
              </span>
            )}
          </div>
        </header>

        {/* Honest Setup Banner when FAL_KEY isn't configured */}
        {status && !status.configured && (
          <SetupBanner
            demoMode={demoMode}
            onToggleDemo={(enabled) => {
              setDemoMode(enabled);
              showToast(
                enabled
                  ? "Interactive Preview enabled — outputs are simulated until FAL_KEY is added."
                  : "Returned to Live SDK mode."
              );
            }}
          />
        )}

        {/* Thread Scroll Container */}
        <div ref={scrollRef} className="flex flex-1 flex-col overflow-y-auto">
          <MessageThread
            turns={activeThread?.turns ?? []}
            onStarterClick={handleStarterClick}
            onAnswerInput={handleAnswerInput}
            onUseArtifactAsReference={handleUseArtifactAsReference}
            onOpenLightbox={(artifact, url) => setLightbox({ artifact, url })}
            onRetryPrompt={(prompt) => void sendPrompt(prompt)}
            onEnablePreviewAndRetry={(prompt) => {
              setDemoMode(true);
              void sendPrompt(prompt, true);
            }}
            falConfigured={Boolean(status?.configured)}
            answeringDisabled={isStreaming}
          />
        </div>

        {/* Sticky Composer */}
        <Composer
          text={draftText}
          onTextChange={setDraftText}
          attachments={draftAttachments}
          onAddAttachments={(items) =>
            setDraftAttachments((prev) => [...prev, ...items])
          }
          onRemoveAttachment={(id) =>
            setDraftAttachments((prev) => prev.filter((item) => item.id !== id))
          }
          controls={controls}
          onControlsChange={setControls}
          models={models}
          isBusy={isStreaming}
          falConfigured={Boolean(status?.configured)}
          demoMode={demoMode}
          onSend={() => void sendPrompt()}
          onStop={() => void handleStop()}
          onUploadError={showToast}
        />
      </main>

      {/* Lightbox */}
      {lightbox && (
        <MediaLightbox
          artifact={lightbox.artifact}
          url={lightbox.url}
          onClose={() => setLightbox(null)}
          onUseAsReference={handleUseArtifactAsReference}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-24 right-5 z-50 flex max-w-sm items-center gap-2.5 rounded-xl border border-white/[0.14] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs text-zinc-100 shadow-2xl">
          <span className="flex-1">{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-zinc-500 hover:text-white"
            aria-label="Dismiss notification"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
