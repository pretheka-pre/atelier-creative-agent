"use client";

import { useRef, useState } from "react";
import {
  ArrowUp,
  Film,
  Image as ImageIcon,
  Link2,
  Loader2,
  Paperclip,
  SlidersHorizontal,
  Square,
  X,
} from "lucide-react";
import type {
  AttachmentItem,
  GenerationControls,
  ModelCatalog,
} from "@/lib/types";
import { inferMediaKindFromUrl } from "@/lib/types";

interface ComposerProps {
  text: string;
  onTextChange: (value: string) => void;
  attachments: AttachmentItem[];
  onAddAttachments: (items: AttachmentItem[]) => void;
  onRemoveAttachment: (id: string) => void;
  controls: GenerationControls;
  onControlsChange: (next: GenerationControls) => void;
  models: ModelCatalog;
  isBusy: boolean;
  falConfigured: boolean;
  demoMode: boolean;
  onSend: () => void;
  onStop: () => void;
  onUploadError: (message: string) => void;
}

const ASPECT_RATIOS: Array<GenerationControls["aspectRatio"]> = [
  "1:1",
  "16:9",
  "9:16",
  "4:3",
  "3:4",
];

const RESOLUTIONS: Array<GenerationControls["resolution"]> = [
  "720p",
  "1080p",
  "2K",
  "4K",
];

export function Composer({
  text,
  onTextChange,
  attachments,
  onAddAttachments,
  onRemoveAttachment,
  controls,
  onControlsChange,
  models,
  isBusy,
  falConfigured,
  demoMode,
  onSend,
  onStop,
  onUploadError,
}: ComposerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [urlOpen, setUrlOpen] = useState(false);
  const [urlInput, setUrlInput] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);

  const canSend =
    !isBusy && !uploading && (text.trim().length > 0 || attachments.length > 0);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;

    // In preview mode without FAL_KEY, keep local blob preview so the UX can be tried
    if (!falConfigured && demoMode) {
      const localItems: AttachmentItem[] = Array.from(files).map((file) => ({
        id: `local_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        kind: file.type.startsWith("video/")
          ? "video"
          : file.type.startsWith("image/")
            ? "image"
            : "file",
        source: "upload",
        name: file.name,
        mimeType: file.type,
        previewUrl: URL.createObjectURL(file),
      }));
      onAddAttachments(localItems);
      return;
    }

    setUploading(true);
    try {
      const uploaded: AttachmentItem[] = [];
      for (const file of Array.from(files)) {
        const formData = new FormData();
        formData.append("file", file);
        const res = await fetch("/api/upload", { method: "POST", body: formData });
        const data = (await res.json()) as {
          url?: string;
          name?: string;
          mimeType?: string;
          kind?: "image" | "video" | "file";
          error?: string;
        };
        if (!res.ok || !data.url) {
          throw new Error(data.error || `Failed to upload ${file.name}.`);
        }
        uploaded.push({
          id: `up_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          kind: data.kind ?? "image",
          source: "upload",
          name: data.name ?? file.name,
          url: data.url,
          previewUrl: data.url,
          mimeType: data.mimeType,
        });
      }
      onAddAttachments(uploaded);
    } catch (err) {
      onUploadError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const handleAttachUrl = () => {
    const clean = urlInput.trim();
    if (!clean) return;
    try {
      const parsed = new URL(clean);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        onUploadError("Please enter an http:// or https:// media URL.");
        return;
      }
    } catch {
      onUploadError("Please enter a valid image or video URL.");
      return;
    }

    const kind = inferMediaKindFromUrl(clean);
    const filename = clean.split("/").pop()?.split("?")[0] || "Linked media";

    onAddAttachments([
      {
        id: `url_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        kind,
        source: "url",
        name: filename.slice(0, 40),
        url: clean,
        previewUrl: clean,
      },
    ]);
    setUrlInput("");
    setUrlOpen(false);
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-4 pt-2">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void handleFiles(e.dataTransfer.files);
        }}
        className={`relative rounded-2xl border bg-[var(--bg-surface)] shadow-xl shadow-black/30 transition ${
          dragging
            ? "border-amber-400/70 bg-amber-500/[0.06]"
            : "border-white/[0.1] focus-within:border-white/[0.22]"
        }`}
      >
        {/* Attachment Chips */}
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-2 px-3.5 pt-3">
            {attachments.map((att) => (
              <div
                key={att.id}
                className="flex items-center gap-2 rounded-xl border border-white/[0.1] bg-black/35 py-1 pl-1.5 pr-2 text-xs text-zinc-200"
              >
                {att.kind === "video" ? (
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/15 text-amber-300">
                    <Film className="h-3.5 w-3.5" />
                  </div>
                ) : att.previewUrl ? (
                  <img
                    src={att.previewUrl}
                    alt={att.name}
                    className="h-7 w-7 rounded-lg object-cover"
                  />
                ) : (
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/[0.08] text-zinc-300">
                    <ImageIcon className="h-3.5 w-3.5" />
                  </div>
                )}
                <div className="max-w-[140px]">
                  <div className="truncate text-[11px] font-medium">{att.name}</div>
                  <div className="text-[9px] uppercase tracking-wider text-zinc-500">
                    {att.source === "artifact" ? "Artifact" : att.kind}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveAttachment(att.id)}
                  className="ml-0.5 rounded p-0.5 text-zinc-500 hover:bg-white/[0.1] hover:text-white"
                  aria-label={`Remove ${att.name}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Textarea */}
        <textarea
          value={text}
          onChange={(e) => onTextChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              if (canSend) onSend();
            }
          }}
          rows={2}
          placeholder={
            attachments.length > 0
              ? "Describe how to edit, restyle, or animate your attached media..."
              : "Describe an image or video to create, or paste a creative brief..."
          }
          className="max-h-44 min-h-[56px] w-full resize-none bg-transparent px-4 pt-3.5 pb-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
        />

        {/* URL Attach Popover */}
        {urlOpen && (
          <div className="mx-3 mb-2 flex items-center gap-2 rounded-xl border border-white/[0.1] bg-black/45 p-2">
            <Link2 className="ml-1 h-3.5 w-3.5 shrink-0 text-zinc-400" />
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAttachUrl();
                }
              }}
              placeholder="https://example.com/photo.jpg or clip.mp4"
              autoFocus
              className="flex-1 bg-transparent text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleAttachUrl}
              className="rounded-lg bg-zinc-100 px-2.5 py-1 text-[11px] font-medium text-zinc-950 hover:bg-white"
            >
              Attach
            </button>
            <button
              type="button"
              onClick={() => setUrlOpen(false)}
              className="rounded-lg p-1 text-zinc-500 hover:text-zinc-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Settings Popover */}
        {settingsOpen && (
          <div className="mx-3 mb-2.5 space-y-3 rounded-xl border border-white/[0.1] bg-black/45 p-3.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-zinc-200">Generation Controls</span>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="text-zinc-500 hover:text-zinc-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                  Aspect Ratio
                </label>
                <div className="flex flex-wrap gap-1">
                  {ASPECT_RATIOS.map((ratio) => (
                    <button
                      key={ratio}
                      type="button"
                      onClick={() => onControlsChange({ ...controls, aspectRatio: ratio })}
                      className={`rounded-lg px-2 py-1 font-mono text-[11px] transition ${
                        controls.aspectRatio === ratio
                          ? "bg-amber-400/20 text-amber-300 ring-1 ring-amber-400/40"
                          : "bg-white/[0.04] text-zinc-400 hover:bg-white/[0.08] hover:text-zinc-200"
                      }`}
                    >
                      {ratio}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                  Resolution
                </label>
                <div className="flex flex-wrap gap-1">
                  {RESOLUTIONS.map((res) => (
                    <button
                      key={res}
                      type="button"
                      onClick={() => onControlsChange({ ...controls, resolution: res })}
                      className={`rounded-lg px-2 py-1 font-mono text-[11px] transition ${
                        controls.resolution === res
                          ? "bg-amber-400/20 text-amber-300 ring-1 ring-amber-400/40"
                          : "bg-white/[0.04] text-zinc-400 hover:bg-white/[0.08] hover:text-zinc-200"
                      }`}
                    >
                      {res}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Live model selectors from agent.models */}
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                  Agent Model
                </label>
                <select
                  value={controls.agentModel ?? ""}
                  onChange={(e) =>
                    onControlsChange({
                      ...controls,
                      agentModel: e.target.value || null,
                    })
                  }
                  className="w-full rounded-lg border border-white/[0.09] bg-[var(--bg-surface)] px-2 py-1.5 text-[11px] text-zinc-200 focus:border-amber-400/50 focus:outline-none"
                >
                  <option value="">Auto (recommended)</option>
                  {models.agentModels.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                  Image Model
                </label>
                <select
                  value={controls.imageModel ?? ""}
                  onChange={(e) =>
                    onControlsChange({
                      ...controls,
                      imageModel: e.target.value || null,
                    })
                  }
                  className="w-full rounded-lg border border-white/[0.09] bg-[var(--bg-surface)] px-2 py-1.5 text-[11px] text-zinc-200 focus:border-amber-400/50 focus:outline-none"
                >
                  <option value="">Auto select</option>
                  {models.imageModels.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                  Video Model
                </label>
                <select
                  value={controls.videoModel ?? ""}
                  onChange={(e) =>
                    onControlsChange({
                      ...controls,
                      videoModel: e.target.value || null,
                    })
                  }
                  className="w-full rounded-lg border border-white/[0.09] bg-[var(--bg-surface)] px-2 py-1.5 text-[11px] text-zinc-200 focus:border-amber-400/50 focus:outline-none"
                >
                  <option value="">Auto select</option>
                  {models.videoModels.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 border-t border-white/[0.06] pt-2.5">
              <label className="inline-flex cursor-pointer items-center gap-2 text-[11px] text-zinc-300">
                <input
                  type="checkbox"
                  checked={controls.reviewBeforeGenerating}
                  onChange={(e) =>
                    onControlsChange({
                      ...controls,
                      reviewBeforeGenerating: e.target.checked,
                    })
                  }
                  className="h-3.5 w-3.5 rounded border-white/20 accent-amber-400"
                />
                Approve before generating
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 text-[11px] text-zinc-300">
                <input
                  type="checkbox"
                  checked={controls.onAmbiguityAsk}
                  onChange={(e) =>
                    onControlsChange({
                      ...controls,
                      onAmbiguityAsk: e.target.checked,
                    })
                  }
                  className="h-3.5 w-3.5 rounded border-white/20 accent-amber-400"
                />
                Ask when brief is ambiguous
              </label>
            </div>
          </div>
        )}

        {/* Toolbar */}
        <div className="flex items-center justify-between gap-2 px-3 pb-2.5 pt-1">
          <div className="flex items-center gap-1">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,video/*"
              multiple
              className="hidden"
              onChange={(e) => {
                void handleFiles(e.target.files);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-100 disabled:opacity-50"
              title="Upload image or video"
            >
              {uploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-400" />
              ) : (
                <Paperclip className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">Upload</span>
            </button>
            <button
              type="button"
              onClick={() => setUrlOpen((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs transition ${
                urlOpen
                  ? "bg-white/[0.08] text-white"
                  : "text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100"
              }`}
              title="Attach media URL"
            >
              <Link2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">URL</span>
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs transition ${
                settingsOpen
                  ? "bg-white/[0.08] text-white"
                  : "text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100"
              }`}
              title="Aspect ratio, resolution & models"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span className="font-mono text-[10px] text-zinc-400">
                {controls.aspectRatio} · {controls.resolution}
              </span>
            </button>
          </div>

          {isBusy ? (
            <button
              type="button"
              onClick={onStop}
              className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-rose-500/20 px-3 text-xs font-medium text-rose-200 ring-1 ring-rose-500/35 transition hover:bg-rose-500/30"
              title="Cancel active generation"
            >
              <Square className="h-3 w-3 fill-current" />
              Stop
            </button>
          ) : (
            <button
              type="button"
              disabled={!canSend}
              onClick={onSend}
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-zinc-100 text-zinc-950 transition hover:bg-white disabled:cursor-not-allowed disabled:bg-white/[0.08] disabled:text-zinc-500"
              aria-label="Send prompt"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <div className="mt-2 flex items-center justify-between px-1 text-[10px] text-zinc-500">
        <span>Drop images or videos directly to edit or animate them</span>
        <span>Enter to send · Shift+Enter for newline</span>
      </div>
    </div>
  );
}
