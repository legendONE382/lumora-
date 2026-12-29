"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, Volume2, VolumeX } from "lucide-react";

interface ExampleVideoProps {
  src: string;
  title?: string;
  caption?: string;
  className?: string;
  showMeta?: boolean;
}

export default function ExampleVideo({
  src,
  title = "Example output",
  caption,
  className = "",
  showMeta = true,
}: ExampleVideoProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    video.muted = true;
    const attempt = video.play();
    if (attempt && typeof attempt.catch === "function") {
      attempt.catch(() => setPlaying(false));
    }

    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onTime = () => {
      if (video.duration && Number.isFinite(video.duration)) {
        setProgress((video.currentTime / video.duration) * 100);
      }
    };

    video.addEventListener("play", onPlay);
    video.addEventListener("pause", onPause);
    video.addEventListener("timeupdate", onTime);

    return () => {
      video.removeEventListener("play", onPlay);
      video.removeEventListener("pause", onPause);
      video.removeEventListener("timeupdate", onTime);
    };
  }, []);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      void video.play().catch(() => setPlaying(false));
    } else {
      video.pause();
    }
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setMuted(video.muted);
  };

  return (
    <div className={`flex w-full flex-col items-center ${className}`}>
      <div className="relative w-full overflow-hidden rounded-[2rem] border border-white/10 bg-black">
        <div className="relative aspect-[9/16] w-full">
          <video
            ref={videoRef}
            src={src}
            className="h-full w-full object-cover"
            playsInline
            loop
            muted={muted}
            preload="metadata"
            aria-label={title}
          />

          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/45 to-transparent p-4">
            <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-white/70">
              Lumora / Sample cut
            </span>
            <span className="rounded-full border border-white/20 bg-black/30 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.14em] text-white/80 backdrop-blur">
              9:16
            </span>
          </div>

          <button
            type="button"
            onClick={togglePlay}
            aria-label={playing ? "Pause example video" : "Play example video"}
            className={`absolute inset-0 flex items-center justify-center bg-black/10 transition-opacity ${
              playing ? "opacity-0 hover:opacity-100" : "opacity-100"
            }`}
          >
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-lime text-ink shadow-[0_10px_40px_rgba(0,0,0,0.35)] transition-transform hover:scale-105">
              {playing ? (
                <Pause className="h-6 w-6" />
              ) : (
                <Play className="ml-1 h-6 w-6" />
              )}
            </span>
          </button>

          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent px-4 pb-4 pt-10">
            <div className="mb-3 h-0.5 w-full overflow-hidden rounded-full bg-white/20">
              <div
                className="h-full rounded-full bg-lime transition-[width] duration-150"
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-white/50">
                Voice · captions · music
              </span>
              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted ? "Unmute example video" : "Mute example video"}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-black/40 text-white backdrop-blur transition hover:bg-black/70"
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </div>
      </div>

      {showMeta && (
        <div className="mt-5 flex w-full items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-ink">{title}</p>
            {caption && (
              <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.14em] text-muted">
                {caption}
              </p>
            )}
          </div>
          <span className="rounded-full border border-ink/15 px-3 py-1 font-mono text-[9px] uppercase tracking-[0.14em] text-muted">
            Sample
          </span>
        </div>
      )}
    </div>
  );
}
