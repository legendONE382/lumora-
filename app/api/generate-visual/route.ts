import { NextResponse } from "next/server";
import { searchPexelsPhotos, searchPexelsVideos, selectBestPhoto, selectBestVideo, downloadPexelsFile, PexelsPhoto, PexelsVideo, photoAttribution, videoAttribution } from "@/lib/media/pexels";
import { getServerProject, saveServerProject, DATA_DIR } from "@/lib/projects/server-store";
import path from "node:path";
import fs from "node:fs";
import { Scene } from "@/types";
import { getUserIdFromRequest } from "@/lib/auth/session";
import { isPlayableMedia } from "@/lib/video/ffmpeg";

const QUERY_CACHE_TTL_MS = 10 * 60 * 1000;
const QUERY_CACHE = new Map<string, { photos: PexelsPhoto[]; videos: PexelsVideo[]; expiresAt: number }>();

async function cachedPexelsSearch(query: string): Promise<{ photos: PexelsPhoto[]; videos: PexelsVideo[] }> {
  const trimmed = query.trim();
  if (!trimmed) return { photos: [], videos: [] };
  const cached = QUERY_CACHE.get(trimmed);
  if (cached && cached.expiresAt > Date.now()) {
    return cached;
  }

  const [photos, videos] = await Promise.all([
    searchPexelsPhotos(trimmed, 10).catch((error) => {
      console.warn(`[generate-visual] Pexels photo search failed for "${trimmed}":`, error instanceof Error ? error.message : error);
      return [] as PexelsPhoto[];
    }),
    searchPexelsVideos(trimmed, 10).catch((error) => {
      console.warn(`[generate-visual] Pexels video search failed for "${trimmed}":`, error instanceof Error ? error.message : error);
      return [] as PexelsVideo[];
    }),
  ]);

  // Do not pin an empty/failed search for the full TTL; a transient Pexels
  // error should not make every scene fall back to motion graphics for 10 min.
  const ttl = photos.length || videos.length ? QUERY_CACHE_TTL_MS : 60_000;
  const result = { photos, videos, expiresAt: Date.now() + ttl };
  QUERY_CACHE.set(trimmed, result);
  return result;
}

function buildSceneQueries(scene: Scene): string[] {
  const queries: string[] = [];
  const seen = new Set<string>();

  const add = (q: string | undefined) => {
    const trimmed = (q || "").trim();
    if (!trimmed) return;
    if (seen.has(trimmed.toLowerCase())) return;
    seen.add(trimmed.toLowerCase());
    queries.push(trimmed);
  };

  const sceneQueries = scene.mediaQueries?.length ? scene.mediaQueries : scene.searchQueries || [];
  sceneQueries.forEach((q) => add(q));
  add(scene.visualDescription);

  return queries.slice(0, 4);
}

async function resolveSceneMedia(queries: string[], usedIds: Set<number>): Promise<{ photo: PexelsPhoto | null; video: PexelsVideo | null; query: string; rejectionReason?: string }> {
  let bestPhoto: PexelsPhoto | null = null;
  let bestVideo: PexelsVideo | null = null;
  let bestPhotoScore = 0;
  let bestVideoScore = 0;
  let bestQuery = "";

  for (const query of queries) {
    const { photos, videos } = await cachedPexelsSearch(query);
    const photo = selectBestPhoto(photos, query, { preferPortrait: true, usedIds });
    const video = selectBestVideo(videos, query, { preferPortrait: true, usedIds });

    const photoScore = photo ? scorePhoto(photo, query) : 0;
    const videoScore = video ? scoreVideo(video, query) : 0;

    if (video && videoScore > bestVideoScore) {
      bestVideo = video;
      bestVideoScore = videoScore;
      if (!bestQuery) bestQuery = query;
    }
    if (photo && photoScore > bestPhotoScore) {
      bestPhoto = photo;
      bestPhotoScore = photoScore;
      if (!bestQuery) bestQuery = query;
    }
  }

  if (!bestPhoto && !bestVideo) {
    return { photo: null, video: null, query: bestQuery, rejectionReason: "no relevant media found for any scene query" };
  }

  if (bestVideo) usedIds.add(bestVideo.id);
  if (bestPhoto) usedIds.add(bestPhoto.id);
  return { photo: bestPhoto, video: bestVideo, query: bestQuery };
}

function scorePhoto(photo: PexelsPhoto, query: string): number {
  const queryTerms = query.toLowerCase().split(/[\s,]+/).filter(Boolean);
  const altTerms = (photo.alt || "").toLowerCase().split(/[\s,]+/).filter(Boolean);
  const exactMatches = queryTerms.filter((term) => altTerms.includes(term)).length;
  const isPortrait = photo.height > photo.width;
  const minDim = Math.min(photo.width, photo.height);
  const resolutionBonus = minDim >= 1080 ? 10 : minDim >= 720 ? 5 : 0;
  const aspectBonus = isPortrait ? 10 : 0;
  return exactMatches * 25 + resolutionBonus + aspectBonus;
}

function scoreVideo(video: PexelsVideo, query: string): number {
  const isPortrait = video.height > video.width;
  const durationBonus = video.duration >= 3 && video.duration <= 15 ? 10 : video.duration >= 15 && video.duration <= 30 ? 5 : 0;
  const aspectBonus = isPortrait ? 10 : 0;
  return 15 + durationBonus + aspectBonus;
}

export async function POST(request: Request) {
  try {
    const userId = await getUserIdFromRequest(request);
    if (!userId) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const body = await request.json();
    const { projectId, plan } = body;

    if (!projectId || !plan || !Array.isArray(plan.scenes) || plan.scenes.length === 0) {
      return NextResponse.json({ error: "projectId and a non-empty plan are required" }, { status: 400 });
    }
    if (plan.scenes.length > 30) {
      return NextResponse.json({ error: "plan cannot contain more than 30 scenes" }, { status: 400 });
    }

    const project = getServerProject(projectId, userId);
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const projectDir = path.join(DATA_DIR, projectId);
    fs.mkdirSync(projectDir, { recursive: true });

    const usedIds = new Set<number>();
    const scenes = await Promise.all(
      plan.scenes.map(async (scene: Scene, index: number) => {
        try {
          console.log(`[generate-visual] searching media for scene ${index + 1}/${plan.scenes.length}`);
          const queries = buildSceneQueries(scene);
          console.log(`[generate-visual] scene ${index + 1} queries:`, queries);

          const { photo, video, query, rejectionReason } = await resolveSceneMedia(queries, usedIds);
          const candidates: Array<{ media: PexelsPhoto | PexelsVideo; isVideo: boolean }> = [];
          if (video) candidates.push({ media: video, isVideo: true });
          if (photo) candidates.push({ media: photo, isVideo: false });

          if (candidates.length) {
            const sceneDir = path.join(projectDir, `scene-${index + 1}`);
            fs.mkdirSync(sceneDir, { recursive: true });

            for (const candidate of candidates) {
              try {
                let localPath = "";
                let attribution: any = null;

                if (candidate.isVideo) {
                  const v = candidate.media as PexelsVideo;
                  const rankedFiles = (v.video_files || [])
                    .filter((file) => !!file.link)
                    .map((file) => ({
                      ...file,
                      score: (file.height >= 1920 ? 15 : file.height >= 1080 ? 10 : 0) + (file.width >= 1080 ? 10 : 0) - Math.abs(file.width - 1080) - Math.abs(file.height - 1920),
                    }))
                    .sort((a, b) => b.score - a.score);

                  localPath = path.join(sceneDir, "scene.mp4");
                  let downloaded = false;
                  for (const file of rankedFiles.slice(0, 3)) {
                    try {
                      await downloadPexelsFile(file.link, localPath);
                      if (!(await isPlayableMedia(localPath))) {
                        fs.rmSync(localPath, { force: true });
                        throw new Error("Downloaded video could not be decoded");
                      }
                      downloaded = true;
                      console.log(`[generate-visual] downloaded video for scene ${index + 1}:`, file.link.substring(0, 60));
                      break;
                    } catch (downloadError) {
                      console.warn(`[generate-visual] video file failed for scene ${index + 1}, trying next:`, downloadError instanceof Error ? downloadError.message : downloadError);
                    }
                  }
                  if (!downloaded) throw new Error("Failed to download any Pexels video file");
                  attribution = videoAttribution(v);
                } else {
                  const p = candidate.media as PexelsPhoto;
                  const sources = [p.src.portrait, p.src.large, p.src.medium, p.src.original].filter(
                    (source): source is string => !!source
                  );
                  localPath = path.join(sceneDir, "scene.jpg");
                  let downloaded = false;
                  for (const source of sources) {
                    try {
                      await downloadPexelsFile(source, localPath);
                      if (!(await isPlayableMedia(localPath))) {
                        fs.rmSync(localPath, { force: true });
                        throw new Error("Downloaded photo could not be decoded");
                      }
                      downloaded = true;
                      console.log(`[generate-visual] downloaded photo for scene ${index + 1}:`, source.substring(0, 60));
                      break;
                    } catch (downloadError) {
                      console.warn(`[generate-visual] photo source failed for scene ${index + 1}, trying next:`, downloadError instanceof Error ? downloadError.message : downloadError);
                    }
                  }
                  if (!downloaded) throw new Error("Failed to download any Pexels photo source");
                  attribution = photoAttribution(p);
                }

                attribution.localPath = localPath;

                return {
                  ...scene,
                  imageUrl: candidate.isVideo ? "" : localPath,
                  videoUrl: candidate.isVideo ? localPath : "",
                  mediaQueries: queries,
                  selectedQuery: query,
                  attribution,
                  qualityWarnings: scene.qualityWarnings || [],
                };
              } catch (candidateError) {
                console.warn(
                  `[generate-visual] ${candidate.isVideo ? "video" : "photo"} candidate failed for scene ${index + 1}:`,
                  candidateError instanceof Error ? candidateError.message : candidateError
                );
              }
            }
          }

          console.warn(`[generate-visual] no media found for scene ${index + 1} after ${queries.length} queries: ${rejectionReason || "media download failed"}`);
          return {
            ...scene,
            imageUrl: "",
            videoUrl: "",
            mediaQueries: queries,
            selectedQuery: query,
            attribution: null,
            qualityWarnings: [...(scene.qualityWarnings || []), rejectionReason || "no relevant media found"],
          };
        } catch (err) {
          console.error(`[generate-visual] scene ${index} failed:`, err);
          return {
            ...scene,
            imageUrl: "",
            videoUrl: "",
            mediaQueries: [],
            attribution: null,
            qualityWarnings: [...(scene.qualityWarnings || []), `media search failed: ${err instanceof Error ? err.message : String(err)}`],
          };
        }
      })
    );

    project.plan.scenes = scenes;
    saveServerProject(project);

    return NextResponse.json({ scenes, count: scenes.length });
  } catch (error) {
    console.error("[generate-visual] fatal error:", error);
    const message = error instanceof Error ? error.message : "Visual generation failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}