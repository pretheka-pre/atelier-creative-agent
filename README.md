# Atelier — AI Creative Agent

A conversational AI creative studio built on the **fal Agent SDK** (`@fal-ai/client@1.11.0-alpha.4`). Users describe what they want to create or edit in natural language, attach reference images, videos, or URLs, answer the agent's clarifying questions and approval gates inline, watch live step progress, and receive images and videos right in the thread.

---

## Version 1 — What Ships Live

1. **Streaming Agent Chat Thread (SSE)** — natural-language creative requests stream complete `AgentResponseView` snapshots from the fal Agent SDK via Server-Sent Events, with live status updates, expandable reasoning/tool activity traces, and plan/operation progress cards.
2. **Inline Questions & Approvals (`pending_inputs`)** — when the agent pauses for clarification or plan approval (`reviewBeforeGenerating` or `on_ambiguity: "ask"`), the thread renders interactive choice cards, custom text answers, and Approve/Reject controls wired directly to `agent.responses.answer()`.
3. **Rich Image & Video Result Cards** — generated images display in responsive cards with hover actions (expand lightbox, download, copy URL, **Use as Reference**); generated videos play inline in an HTML5 video player with download and reuse controls. Audio/3D artifacts degrade gracefully instead of breaking.
4. **Reference Media Uploads & URLs** — drag-and-drop or file picker uploads local images and videos server-side via `fal.storage.upload()`, plus a URL attach popover for referencing public media without re-uploading. Generated artifacts attach back via native `fal.input_artifact`.
5. **Conversation History & Crash-Safe Recovery** — sidebar for starting, searching, switching, and deleting threads, with `localStorage` persistence of thread history and active `responseId`. Reloading mid-generation automatically reconnects to `/api/agent/responses/[id]/stream`, and the Stop button triggers genuine server-side `agent.responses.cancel()`.
6. **Generation Controls & Live Model Picker** — compact composer popover for aspect ratio, resolution, `reviewBeforeGenerating`, `on_ambiguity`, and live agent/image/video model selectors loaded from `agent.models.listAgentModels()` and `agent.models.list()`.
7. **Transparent Interactive Preview Mode** — when `FAL_KEY` is not yet configured, the app clearly says so and lets reviewers toggle an explicit **Interactive Preview** mode (using the exact same SSE snapshot format and UI cards) before adding fal credits.

## Version 2 — What Comes Next (Priority Order)

1. **User accounts & cloud-synced workspace (Auth + Postgres)** — lets creators keep their conversations, uploads, and generated gallery across devices instead of one browser's `localStorage`.
2. **Saved skills & one-click creative recipes** — lets users save a proven multi-step brief (e.g., *"Product shoot → lifestyle frame → 5s reel"*) as a reusable template via the SDK's `agent.skills` namespace.
3. **OpenUI dynamic forms for creative briefs & approvals** — upgrades basic question cards into adaptive multi-field forms (visual aspect ratio cards, mood pickers, side-by-side model trade-offs) so vague prompts converge faster.
4. **Audio & 3D artifact previews** — adds waveform players and an interactive 3D GLB viewer so creators can build complete multimedia campaigns in one thread.
5. **Unified asset library & collections** — gives repeat users a searchable, tagged gallery across all conversations to organize and reuse brand assets.
6. **Pre-run cost estimates & budget guardrails** — shows estimated USD spend before approving multi-step video runs so users never face surprise credit usage.
7. **Shareable read-only campaign links & comments** — lets creators share a finished thread with teammates or clients for feedback using `agent.conversations.sharing`.

---

## Setup & Local Run

### Prerequisites
- Node.js **18+** (tested on Node `22.18.0`)
- A **fal API key** created with the **`AGENT` permission preset** and a small amount of credit ([fal dashboard](https://fal.ai/dashboard/keys))

### Environment Variables

| Variable | Required | Description |
| --- | --- | --- |
| `FAL_KEY` | For live generation | Server-only fal API key with the `AGENT` permission preset. Never exposed to the browser. |

> **Note on the alpha SDK version:** `@fal-ai/client` is pinned strictly to `1.11.0-alpha.4` because newer `1.11.0-alpha.5` / `1.11.0-alpha.6` / `1.11.0` builds on npm do not expose the `agent` namespace (`src/agent/*`). Pinning the exact version guarantees deterministic builds.

### Steps

```bash
# 1. Install dependencies
npm install

# 2. Configure your environment variable
cp .env.example .env.local
# Edit .env.local and set FAL_KEY=your_fal_agent_api_key_here

# 3. Run the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

To run a production build locally:

```bash
npm run build
npm run start
```

---

## Architecture Overview

```text
src/
├── app/
│   ├── api/
│   │   ├── status/route.ts                     # Safe { configured, sdkPackage } probe
│   │   ├── models/route.ts                     # Live agent/image/video model catalog
│   │   ├── upload/route.ts                     # Server-side fal.storage.upload proxy
│   │   └── agent/
│   │       ├── stream/route.ts                 # responses.create → responses.stream (SSE)
│   │       ├── demo/route.ts                   # Explicit preview mode (same SSE contract)
│   │       └── responses/[id]/
│   │           ├── route.ts                    # responses.retrieve
│   │           ├── stream/route.ts             # Reconnect/recover active task stream
│   │           ├── answer/route.ts             # responses.answer (questions & approvals)
│   │           └── cancel/route.ts             # responses.cancel (server-side stop)
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx
├── components/
│   ├── StudioApp.tsx                           # Thread state, SSE loop, recovery, lightbox
│   ├── Sidebar.tsx                             # Conversation history, search, status indicator
│   ├── MessageThread.tsx                       # Starter briefs, turns, media & input cards
│   ├── Composer.tsx                            # Prompt input, drag/drop, URL & model controls
│   ├── ActivityCard.tsx                        # Live operations, plans & expandable trace
│   ├── InputRequestCard.tsx                    # Clarification questions & approval gates
│   ├── MediaCard.tsx                           # Image card, video player & lightbox modal
│   └── SetupBanner.tsx                         # Missing FAL_KEY banner + preview toggle
└── lib/
    ├── fal-server.ts                           # Server-only fal client & error mapping
    ├── sse.ts                                  # Shared SSE encoder and stream parser
    ├── storage.ts                              # localStorage persistence (swappable in V2)
    └── types.ts                                # Shared types & AgentInputContent mapping
```

### Key Engineering Decisions

- **Decoupled `create` → `stream` for recovery:** `/api/agent/stream` calls `agent.responses.create()` first and immediately emits an `accepted` SSE event carrying `response.id` and `conversation_id`, then attaches `agent.responses.stream(response.id)`. If a user refreshes mid-video render, the app reconnects to `/api/agent/responses/[id]/stream` instead of losing the job or double-charging.
- **Snapshot-based streaming (no text concatenation bugs):** Each SSE event delivers a full `AgentResponseView` snapshot, so the UI replaces state atomically rather than appending partial deltas.
- **Server-side secret isolation:** `FAL_KEY` only ever lives in `src/lib/fal-server.ts` and API Route Handlers. Uploads flow through `/api/upload` using `fal.storage.upload(file)`.
- **Explicit server-side cancellation:** Closing an SSE stream does not stop remote compute on fal; clicking **Stop** calls `POST /api/agent/responses/[id]/cancel` to cancel execution cleanly.

See [WRITEUP.md](./WRITEUP.md) for the one-page product write-up.
