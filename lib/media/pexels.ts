import https from "node:https";
import fs from "node:fs";
import path from "node:path";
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
  return new Promise((resolve, reject) => {
    const req = https.request(url, { method: "GET" }, (res) => {
      if (!res.statusCode || res.statusCode >= 400) {
        return reject(new Error(`Failed to download media: ${res.statusCode}`));
      }
      const contentType = res.headers["content-type"] || "";
      if (contentType.includes("text/html") || contentType.includes("application/json")) {
        return reject(new Error(`Download failed: received content-type ${contentType} instead of media binary`));
      }

      const fileStream = fs.createWriteStream(destPath);
      res.pipe(fileStream);
      fileStream.on("finish", () => {
        fileStream.close();
        try {
          const stats = fs.statSync(destPath);
          if (stats.size < 100) {
            fs.rmSync(destPath, { force: true });
            return reject(new Error("Downloaded media file is too small or empty"));
          }
        } catch (err) {
          return reject(err);
        }
        resolve(destPath);
      });
      fileStream.on("error", (err) => {
        try { fs.rmSync(destPath, { force: true }); } catch {}
        reject(err);
      });
    });
    req.on("error", (err) => {
      try { fs.rmSync(destPath, { force: true }); } catch {}
      reject(err);
    });
    req.end();
  });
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
  const { preferPortrait = true, usedIds, minScore = 25 } = options;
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
