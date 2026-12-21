import type { ConversationThread, GenerationControls } from "./types";
import { DEFAULT_CONTROLS } from "./types";

const THREADS_KEY = "atelier.threads.v1";
const CONTROLS_KEY = "atelier.controls.v1";
const ACTIVE_THREAD_KEY = "atelier.activeThread.v1";

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

export function loadThreads(): ConversationThread[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(THREADS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ConversationThread[]) : [];
  } catch {
    return [];
  }
}

export function saveThreads(threads: ConversationThread[]): void {
  if (!isBrowser()) return;
  try {
    // Keep the most recent 40 threads to stay well within localStorage quota
    window.localStorage.setItem(THREADS_KEY, JSON.stringify(threads.slice(0, 40)));
  } catch {
    // Storage full or disabled; keep running in memory
  }
}

export function loadActiveThreadId(): string | null {
  if (!isBrowser()) return null;
  try {
    return window.localStorage.getItem(ACTIVE_THREAD_KEY);
  } catch {
    return null;
  }
}

export function saveActiveThreadId(id: string | null): void {
  if (!isBrowser()) return;
  try {
    if (id) {
      window.localStorage.setItem(ACTIVE_THREAD_KEY, id);
    } else {
      window.localStorage.removeItem(ACTIVE_THREAD_KEY);
    }
  } catch {
    // ignore
  }
}

export function loadControls(): GenerationControls {
  if (!isBrowser()) return DEFAULT_CONTROLS;
  try {
    const raw = window.localStorage.getItem(CONTROLS_KEY);
    if (!raw) return DEFAULT_CONTROLS;
    return { ...DEFAULT_CONTROLS, ...(JSON.parse(raw) as Partial<GenerationControls>) };
  } catch {
    return DEFAULT_CONTROLS;
  }
}

export function saveControls(controls: GenerationControls): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(CONTROLS_KEY, JSON.stringify(controls));
  } catch {
    // ignore
  }
}
