"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Pause, Play, RefreshCw, Volume2, VolumeX } from "lucide-react";

interface VideoPlayerProps {
  videoUrl: string;
  title: string;
  onRevise?: () => void;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds)) return "0:00";
  const minutes = Math.floor(seconds / 60);
  const rest = Math.floor(seconds % 60);
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}

export default function VideoPlayer({ videoUrl, title, onRevise }: VideoPlayerProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [duration, setDuration] = useState(0);
  const [loading, setLoading] = useState(true);
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleTimeUpdate = () => {
      setElapsed(video.currentTime);
      if (video.duration && Number.isFinite(video.duration)) {
        setProgress((video.currentTime / video.duration) * 100);
      }
    };
    const handleEnded = () => setIsPlaying(false);
    const handleCanPlay = () => {
      setLoading(false);
      setError(null);
    };
    const handleMetadata = () => {
      setLoading(false);
      if (Number.isFinite(video.duration)) setDuration(video.duration);
    };
    const handleError = () => {
      setLoading(false);
      setError("This video could not be loaded. It may still be rendering.");
    };

    video.addEventListener("timeupdate", handleTimeUpdate);
    video.addEventListener("ended", handleEnded);
    video.addEventListener("canplay", handleCanPlay);
    video.addEventListener("loadedmetadata", handleMetadata);
    video.addEventListener("error", handleError);

    return () => {
      video.removeEventListener("timeupdate", handleTimeUpdate);
      video.removeEventListener("ended", handleEnded);
      video.removeEventListener("canplay", handleCanPlay);
      video.removeEventListener("loadedmetadata", handleMetadata);
      video.removeEventListener("error", handleError);
    };
  }, [videoUrl]);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (isPlaying) {
      video.pause();
    } else {
      void video.play().catch(() => setError("Playback was blocked by the browser."));
    }
    setIsPlaying(!isPlaying);
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setMuted(video.muted);
  };

  const handleDownload = () => {
    const a = document.createElement("a");
    a.href = videoUrl;
    a.download = `${title.replace(/\s+/g, "_")}.mp4`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="w-full min-w-0">
      <div className="mx-auto w-full max-w-[390px]">
        <div className="rounded-[2.4rem] border border-ink/20 bg-ink p-2.5 shadow-[0_30px_90px_-40px_rgba(23,22,17,0.65)]">
          <div className="flex items-center justify-between px-2 pb-2.5 pt-1">
            <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-canvas/45">
              Final cut / 9:16
            </span>
            <span className="rounded-full border border-canvas/15 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.14em] text-canvas/60">
              1080p
            </span>
          </div>

          <div className="relative aspect-[9/16] overflow-hidden rounded-[1.9rem] bg-black">
            <video
              ref={videoRef}
              src={videoUrl}
              className="h-full w-full object-cover"
              playsInline
              preload="metadata"
              onClick={togglePlay}
            />

            {loading && !error && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/60">
                <div className="h-9 w-9 animate-spin rounded-full border-2 border-white/20 border-t-lime" />
              </div>
            )}

            {error ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/85 px-6 text-center">
                <p className="text-sm font-medium text-flame">Video unavailable</p>
                <p className="text-xs leading-5 text-white/50">{error}</p>
              </div>
            ) : (
              <button
                type="button"
                onClick={togglePlay}
                aria-label={isPlaying ? "Pause video" : "Play video"}
                className={`absolute inset-0 flex items-center justify-center bg-black/10 transition-opacity ${
                  isPlaying ? "opacity-0 hover:opacity-100" : "opacity-100"
                }`}
              >
                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-lime text-ink shadow-[0_10px_40px_rgba(0,0,0,0.4)] transition-transform hover:scale-105">
                  {isPlaying ? <Pause className="h-6 w-6" /> : <Play className="ml-1 h-6 w-6" />}
                </span>
              </button>
            )}

            {!error && (
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent px-4 pb-4 pt-12">
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={progress}
                  onChange={(event) => {
                    const video = videoRef.current;
                    if (!video || !video.duration) return;
                    const next = Number(event.target.value);
                    video.currentTime = (next / 100) * video.duration;
                    setProgress(next);
                  }}
                  aria-label="Video progress"
                  className="h-1 w-full cursor-pointer appearance-none rounded-full bg-white/20 accent-lime"
                />
                <div className="mt-3 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={togglePlay}
                      aria-label={isPlaying ? "Pause video" : "Play video"}
                      className="text-white/80 transition hover:text-white"
                    >
                      {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={toggleMute}
                      aria-label={muted ? "Unmute video" : "Mute video"}
                      className="text-white/80 transition hover:text-white"
                    >
                      {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                    </button>
                    <span className="font-mono text-[9px] tracking-[0.12em] text-white/55">
                      {formatTime(elapsed)} / {formatTime(duration)}
                    </span>
                  </div>
                  <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-white/40">
                    Lumora
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between gap-3">
          <h3 className="min-w-0 flex-1 truncate font-display text-xl font-semibold tracking-[-0.04em] text-ink">
            {title}
          </h3>
          <div className="flex shrink-0 gap-2">
            <button onClick={handleDownload} className="btn-ghost !px-4 !py-2.5">
              <Download className="h-4 w-4" />
              <span className="hidden sm:inline">Download</span>
            </button>
            {onRevise && (
              <button onClick={onRevise} className="btn-primary !px-4 !py-2.5">
                <RefreshCw className="h-4 w-4" />
                <span className="hidden sm:inline">Revise</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
