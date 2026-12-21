"use client";

import { useState } from "react";
import type { AgentArtifact } from "@fal-ai/client";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Maximize2,
  Paperclip,
  Volume2,
  Box,
  X,
} from "lucide-react";
import { getArtifactMime, getArtifactUrl } from "@/lib/types";

interface MediaCardProps {
  artifact: AgentArtifact;
  onUseAsReference: (artifact: AgentArtifact, url: string) => void;
  onOpenLightbox: (artifact: AgentArtifact, url: string) => void;
}

export function MediaCard({
  artifact,
  onUseAsReference,
  onOpenLightbox,
}: MediaCardProps) {
  const [copied, setCopied] = useState(false);
  const url = getArtifactUrl(artifact);
  const mime = getArtifactMime(artifact);

  if (!url) return null;

  const isVideo =
    artifact.media_type === "video" ||
    Boolean(mime?.startsWith("video/")) ||
    /\.(mp4|webm|mov)(\?|$)/i.test(url);

  const isAudio =
    artifact.media_type === "audio" || Boolean(mime?.startsWith("audio/"));

  const is3d = artifact.media_type === "3d";

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  if (isVideo) {
    return (
      <div className="group overflow-hidden rounded-2xl border border-white/[0.09] bg-[var(--bg-surface)]">
        <div className="relative bg-black">
          <video
            src={url}
            controls
            playsInline
            loop
            className="max-h-[420px] w-full object-contain"
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] px-3 py-2">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-zinc-300">
            <Film className="h-3.5 w-3.5 text-amber-400" />
            <span>Generated Video</span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onUseAsReference(artifact, url)}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-zinc-300 transition hover:bg-white/[0.07] hover:text-white"
              title="Attach this video to your next prompt"
            >
              <Paperclip className="h-3 w-3" />
              Use
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-zinc-300 transition hover:bg-white/[0.07] hover:text-white"
              title="Copy URL"
            >
              {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
            </button>
            <a
              href={url}
              download
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-zinc-300 transition hover:bg-white/[0.07] hover:text-white"
              title="Download video"
            >
              <Download className="h-3 w-3" />
            </a>
          </div>
        </div>
      </div>
    );
  }

  if (isAudio) {
    return (
      <div className="rounded-2xl border border-white/[0.09] bg-[var(--bg-surface)] p-3.5">
        <div className="mb-2 flex items-center gap-2 text-xs font-medium text-zinc-200">
          <Volume2 className="h-3.5 w-3.5 text-amber-400" />
          <span>Audio Artifact</span>
        </div>
        <audio src={url} controls className="w-full" />
      </div>
    );
  }

  if (is3d) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/[0.09] bg-[var(--bg-surface)] p-3.5">
        <div className="flex items-center gap-2.5 text-xs text-zinc-200">
          <Box className="h-4 w-4 text-amber-400" />
          <span>3D Model Artifact</span>
        </div>
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.07] px-2.5 py-1.5 text-xs text-zinc-100 hover:bg-white/[0.12]"
        >
          <ExternalLink className="h-3 w-3" />
          Open
        </a>
      </div>
    );
  }

  // Default: Image card
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-white/[0.09] bg-[var(--bg-surface)]">
      <button
        type="button"
        onClick={() => onOpenLightbox(artifact, url)}
        className="block w-full cursor-zoom-in overflow-hidden bg-black/40 text-left"
      >
        <img
          src={url}
          alt="Generated visual artifact"
          className="aspect-[16/10] w-full object-cover transition duration-300 group-hover:scale-[1.015]"
        />
      </button>

      {/* Hover action bar */}
      <div className="flex items-center justify-between gap-2 border-t border-white/[0.06] px-3 py-2">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-zinc-300">
          <ImageIcon className="h-3.5 w-3.5 text-amber-400" />
          <span>Image</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onUseAsReference(artifact, url)}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-zinc-300 transition hover:bg-white/[0.08] hover:text-white"
            title="Reuse this artifact as a reference in your next prompt"
          >
            <Paperclip className="h-3 w-3" />
            Reference
          </button>
          <button
            type="button"
            onClick={() => onOpenLightbox(artifact, url)}
            className="inline-flex items-center rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/[0.08] hover:text-white"
            title="Expand"
          >
            <Maximize2 className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/[0.08] hover:text-white"
            title="Copy URL"
          >
            {copied ? (
              <Check className="h-3 w-3 text-emerald-400" />
            ) : (
              <Copy className="h-3 w-3" />
            )}
          </button>
          <a
            href={url}
            download="atelier-generation"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/[0.08] hover:text-white"
            title="Download"
          >
            <Download className="h-3 w-3" />
          </a>
        </div>
      </div>
    </div>
  );
}

interface LightboxProps {
  artifact: AgentArtifact;
  url: string;
  onClose: () => void;
  onUseAsReference: (artifact: AgentArtifact, url: string) => void;
}

export function MediaLightbox({
  artifact,
  url,
  onClose,
  onUseAsReference,
}: LightboxProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="relative flex max-h-[92vh] max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/[0.12] bg-[var(--bg-sidebar)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-white/[0.08] px-4 py-3">
          <div className="flex items-center gap-2 text-xs text-zinc-300">
            <ImageIcon className="h-4 w-4 text-amber-400" />
            <span className="font-mono text-[11px] text-zinc-400">{artifact.id}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onUseAsReference(artifact, url);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 px-3 py-1.5 text-xs font-medium text-zinc-950 hover:bg-white"
            >
              <Paperclip className="h-3.5 w-3.5" />
              Use as reference
            </button>
            <a
              href={url}
              download="atelier-generation"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.04] px-3 py-1.5 text-xs text-zinc-200 hover:bg-white/[0.09]"
            >
              <Download className="h-3.5 w-3.5" />
              Download
            </a>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/[0.08] hover:text-white"
              aria-label="Close preview"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="flex items-center justify-center overflow-auto bg-black p-3">
          <img
            src={url}
            alt="Full preview"
            className="max-h-[78vh] w-auto rounded-lg object-contain"
          />
        </div>
      </div>
    </div>
  );
}
