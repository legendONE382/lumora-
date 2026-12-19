import https from "node:https";
import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { MediaAttribution } from "@/types";

const PEXELS_API_KEY = process.env.PEXELS_API_KEY || process.env.PEXELES_API_KEY || "";
const PEXELS_BASE_URL = "https://api.pexels.com";

if (!PEXELS_API_KEY) {
  console.warn("[pexels] PEXELS_API_KEY is not configured");
}

function request(path: string): Promise<any> {
  return new Promise((resolve, reject) => {
    const url = new URL(path, PEXELS_BASE_URL);
    const req = https.request(url, { method: "GET", headers: { Authorization: PEXELS_API_KEY } }, (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (chunk) => chunks.push(chunk));
      res.on("end", () => {
        const body = Buffer.concat(chunks);
        if (!res.statusCode || res.statusCode >= 400) {
          return reject(new Error(`Pexels error ${res.statusCode}: ${body.toString()}`));
        }
        try {
          resolve(JSON.parse(body.toString()));
        } catch (error) {
          reject(error);
        }
      });
    });
    req.setTimeout(20000, () => req.destroy(new Error("Pexels request timed out after 20s")));
    req.on("error", reject);
    req.end();
  });
}

export interface PexelsPhoto {
  id: number;
  width: number;
  height: number;
  url: string;
  photographer: string;
  photographer_url: string;
  src: {
    original: string;
    large2x: string;
    large: string;
    medium: string;
    small: string;
    portrait: string;
    landscape: string;
    tiny: string;
  };
  alt: string;
}

export interface PexelsVideo {
  id: number;
  width: number;
  height: number;
  url: string;
  image: string;
  duration: number;
  user: {
    id: number;
    name: string;
    url: string;
  };
  video_files: Array<{
    id: number;
    quality: string;
    file_type: string;
    width: number;
    height: number;
    link: string;
  }>;
}

export interface PexelsSearchResponse {
  photos: PexelsPhoto[];
  videos: PexelsVideo[];
  total_results: number;
  page: number;
  per_page: number;
}

export interface MediaSelection {
  photo: PexelsPhoto | null;
  video: PexelsVideo | null;
  query: string;
  score: number;
  rejectionReason?: string;
}

export async function searchPexelsPhotos(query: string, perPage = 15): Promise<PexelsPhoto[]> {
  if (!PEXELS_API_KEY) throw new Error("Pexels API key missing");
  const encodedQuery = encodeURIComponent(query);
  const data = await request(`/v1/search?query=${encodedQuery}&per_page=${perPage}&orientation=portrait`);
  return data.photos || [];
}

export async function searchPexelsVideos(query: string, perPage = 15): Promise<PexelsVideo[]> {
  if (!PEXELS_API_KEY) throw new Error("Pexels API key missing");
  const encodedQuery = encodeURIComponent(query);
  const data = await request(`/videos/search?query=${encodedQuery}&per_page=${perPage}&orientation=portrait`);
  return data.videos || [];
}

export async function downloadPexelsFile(url: string, destPath: string): Promise<string> {
  fs.mkdirSync(path.dirname(destPath), { recursive: true });

  const controller = new AbortController();
  const timeoutMs = Number(process.env.PEXELS_DOWNLOAD_TIMEOUT_MS || 45000);
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const tempPath = `${destPath}.part-${process.pid}-${Date.now()}`;

  try {
    const response = await fetch(url, {
      redirect: "follow",
      signal: controller.signal,
      headers: { "User-Agent": "Lumora/1.0", Accept: "video/*,image/*,*/*" },
    });

    if (!response.ok) {
      throw new Error(`Failed to download media: ${response.status} ${response.statusText}`.trim());
    }

    const contentType = response.headers.get("content-type") || "";
    if (contentType.includes("text/html") || contentType.includes("application/json")) {
      throw new Error(`Download failed: received content-type ${contentType} instead of media binary`);
    }
    if (!response.body) {
      throw new Error("Download failed: empty response body");
    }

    await pipeline(Readable.fromWeb(response.body as any), fs.createWriteStream(tempPath));

    const stats = fs.statSync(tempPath);
    if (stats.size < 100) {
      throw new Error("Downloaded media file is too small or empty");
    }
    // Rename only after a complete download so a failed retry cannot corrupt
    // media that a previous attempt already saved.
    fs.renameSync(tempPath, destPath);
    return destPath;
  } catch (error) {
    try { fs.rmSync(tempPath, { force: true }); } catch {}
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error(`Media download timed out after ${Math.round(timeoutMs / 1000)}s`);
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

function terms(text: string): string[] {
  return text.toLowerCase().split(/[\s,]+/).filter(Boolean);
}

function scorePhotoForScene(photo: PexelsPhoto, query: string, preferPortrait: boolean): number {
  const queryTerms = terms(query);
  const altTerms = terms(photo.alt || "");
  const exactMatches = queryTerms.filter((term) => altTerms.includes(term)).length;
  const isPortrait = photo.height > photo.width;
  const isLandscape = photo.width > photo.height;
  const minDim = Math.min(photo.width, photo.height);
  const resolutionBonus = minDim >= 1080 ? 10 : minDim >= 720 ? 5 : 0;
  const aspectBonus = preferPortrait && isPortrait ? 10 : isPortrait ? 5 : isLandscape ? -5 : 0;
  return exactMatches * 25 + resolutionBonus + aspectBonus;
}

function scoreVideoForScene(video: PexelsVideo, query: string, preferPortrait: boolean): number {
  const queryTerms = terms(query);
  const isPortrait = video.height > video.width;
  const isLandscape = video.width > video.height;
  const durationBonus = video.duration >= 3 && video.duration <= 15 ? 10 : video.duration >= 15 && video.duration <= 30 ? 5 : 0;
  const aspectBonus = preferPortrait && isPortrait ? 10 : isPortrait ? 5 : isLandscape ? -5 : 0;
  // Pexels already returned this video as matching the search query, so give it a
  // base relevance score so motion footage competes fairly with still photos.
  return 15 + durationBonus + aspectBonus;
}

export function selectBestPhoto(photos: PexelsPhoto[], query: string, options: { preferPortrait?: boolean; usedIds?: Set<number>; minScore?: number } = {}): PexelsPhoto | null {
  // Pexels has already ranked results for the query. Requiring an exact word
  // match in `alt` rejected most valid portrait photos, so the threshold only
  // filters out low-resolution/landscape candidates.
  const { preferPortrait = true, usedIds, minScore = 15 } = options;
  const candidates = photos.filter((photo) => !usedIds?.has(photo.id));
  if (!candidates.length) return null;
  const ranked = candidates
    .map((photo) => ({ photo, score: scorePhotoForScene(photo, query, preferPortrait) }))
    .filter((item) => item.score >= minScore)
    .sort((a, b) => b.score - a.score);
  return ranked.length ? ranked[0].photo : null;
}

export function selectBestVideo(videos: PexelsVideo[], query: string, options: { preferPortrait?: boolean; usedIds?: Set<number>; minScore?: number } = {}): PexelsVideo | null {
  const { preferPortrait = true, usedIds, minScore = 10 } = options;
  const candidates = videos.filter((video) => !usedIds?.has(video.id));
  if (!candidates.length) return null;
  const ranked = candidates
    .map((video) => ({ video, score: scoreVideoForScene(video, query, preferPortrait) }))
    .filter((item) => item.score >= minScore)
    .sort((a, b) => b.score - a.score);
  return ranked.length ? ranked[0].video : null;
}

export function photoAttribution(photo: PexelsPhoto): MediaAttribution {
  return {
    type: "photo",
    url: photo.url,
    originalUrl: photo.src.original,
    photographer: photo.photographer,
    source: "Pexels",
    license: "Pexels License",
    localPath: undefined,
  };
}

export function videoAttribution(video: PexelsVideo): MediaAttribution {
  return {
    type: "video",
    url: video.url,
    originalUrl: video.image,
    photographer: video.user.name,
    source: "Pexels",
    license: "Pexels License",
    localPath: undefined,
  };
}
