# Atelier — One-Page Product Engineering Write-Up

## 1. User Problems I Focused On

When a creator opens a generative AI tool to produce an image or video, four frustrations break the flow:

1. **Blank-canvas paralysis & prompt guesswork.** Users often know the *outcome* they want ("a calm launch visual for a matcha café") without knowing which model, aspect ratio, or prompt syntax to use.
2. **Opaque waiting and surprise spend.** Video and multi-step runs take time and cost credits. Spinning loaders with no feedback—or generating the wrong thing before asking—erode trust quickly.
3. **Broken iteration loops.** Getting from a first draft to a refined result should feel like pointing at an image and saying *"keep this, change the lighting,"* not downloading, re-uploading, and restarting in another tab.
4. **Fragile long-running tasks.** Refreshing a browser tab or losing Wi-Fi during a 45-second video render should never lose the generation or duplicate the job.

I designed **Atelier** around a calm, dark studio canvas where media takes center stage and the agent feels like a collaborative creative director.

---

## 2. Version 1 vs. Version 2 Scope

### Shipped in Version 1
- **Streaming chat thread with live activity & operations:** Decoupled `agent.responses.create` → `agent.responses.stream` over SSE displays full `AgentResponseView` snapshots, live progress bars, plan blocks, and an expandable reasoning/tool trace.
- **Inline clarifications & approval gates:** Supports both `clarification` (single/multi-select options + free text) and `approval` (`approve` / `reject`) requests via `agent.responses.answer()`. Users stay in the thread and retain control before expensive runs.
- **Media cards, inline video player & one-click reuse:** Images open in a lightbox with download/copy actions; videos play inline. Every generated artifact has a **Reference** button that attaches it back into the composer as a native `fal.input_artifact`.
- **Uploads & URL references:** Drag-and-drop or file picker uploads images and videos server-side through `/api/upload` (`fal.storage.upload()`), alongside an attach-by-URL popover.
- **History, crash-safe recovery & true cancellation:** Threads and active `responseId` persist in `localStorage`. Reloading mid-run reconnects to `/api/agent/responses/[id]/stream`, and **Stop** sends a server-side `agent.responses.cancel()`.
- **Compact controls & live model catalog:** Aspect ratio, resolution, `reviewBeforeGenerating`, `on_ambiguity`, and model selectors populated live from `agent.models`.
- **Honest Preview Mode:** When `FAL_KEY` is missing, reviewers see a clear setup banner and can opt into a simulated preview using the exact same SSE snapshot contract.

### Deferred to Version 2 (in priority order)
1. **User accounts & cloud-synced workspace** — so creators keep threads and assets across devices rather than one browser's `localStorage`.
2. **Saved skills / reusable creative recipes** — turns repeatable multi-step briefs into one-click templates (`agent.skills`).
3. **OpenUI dynamic forms** — replaces simple question cards with richer adaptive briefs (visual ratio selectors, moodboards, model comparisons).
4. **Audio & 3D artifact viewers** — adds waveform and interactive GLB previews for full multimedia campaigns.
5. **Unified asset library & collections** — searchable cross-thread gallery with tags and folders for brand assets.
6. **Pre-run cost estimation & budget guardrails** — shows projected credit spend before approving expensive video jobs.
7. **Shareable read-only thread links & comments** — enables stakeholder review using `agent.conversations.sharing`.

Why cut these? Within a 1–2 day budget, a rock-solid end-to-end loop (prompt → clarify/approve → progress → media → reference → iterate → recover) creates far more user value than half-finished auth, billing dashboards, or 3D viewers.

---

## 3. Technical Notes & What I Learned

- **Always verify alpha SDK artifacts, not just docs.** During setup, installing the latest `@fal-ai/client` (`1.11.0-alpha.6` and `1.11.0`) surprisingly *lacked* the `agent` namespace entirely. Inspecting the npm tarballs revealed that `src/agent/*` lives specifically in `@fal-ai/client@1.11.0-alpha.4`—the exact version referenced in fal's quickstart. Pinning it with `--save-exact` prevented silent breakage and taught me to treat alpha packages defensively.
- **Snapshot streaming simplifies UI correctness.** Unlike token-delta streams that require fragile merging, the fal Agent SDK emits complete atomic `AgentResponseView` snapshots. Replacing state per snapshot eliminated duplicate messages, stale pending inputs, and out-of-order updates.
- **Stream abort ≠ server cancel.** Aborting `fetch()` only disconnects the browser. Wiring the Stop button to `agent.responses.cancel(id)` while decoupling `responses.create()` from `responses.stream()` ensures users neither waste credits nor lose in-flight tasks on reload.
- **Local-first metadata + fal-owned state is a great V1 tradeoff.** Storing thread summaries and `activeResponseId` in `localStorage` keeps deployment zero-database (instant Vercel deploy), while fal remains the canonical source of truth for conversation state, artifacts, and CDN media. Swapping `src/lib/storage.ts` to Postgres in V2 requires zero UI rewrites.
