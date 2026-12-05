import { NextResponse } from "next/server";
import { searchPexelsPhotos, searchPexelsVideos, selectBestPhoto, selectBestVideo, downloadPexelsFile, PexelsPhoto, PexelsVideo, photoAttribution, videoAttribution } from "@/lib/media/pexels";
import { getServerProject, saveServerProject, DATA_DIR } from "@/lib/projects/server-store";
import path from "node:path";
import fs from "node:fs";
import { Scene } from "@/types";

const QUERY_CACHE = new Map<string, { photos: PexelsPhoto[]; videos: PexelsVideo[] }>();

async function cachedPexelsSearch(query: string): Promise<{ photos: PexelsPhoto[]; videos: PexelsVideo[] }> {
  const trimmed = query.trim();
  if (!trimmed) return { photos: [], videos: [] };
  if (QUERY_CACHE.has(trimmed)) {
    return QUERY_CACHE.get(trimmed)!;
  }

  const [photos, videos] = await Promise.all([
    searchPexelsPhotos(trimmed, 10).catch(() => [] as PexelsPhoto[]),
    searchPexelsVideos(trimmed, 10).catch(() => [] as PexelsVideo[]),
  ]);

  const result = { photos, videos };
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

  (scene.mediaQueries || scene.searchQueries || []).forEach((q) => add(q));
  add(scene.visualDescription);
  add(scene.onScreenText);

  return queries.slice(0, 4);
}

async function resolveSceneMedia(queries: string[], usedIds: Set<number>): Promise<{ photo: PexelsPhoto | null; video: PexelsVideo | null; query: string; rejectionReason?: string }> {
  let best: { photo: PexelsPhoto | null; video: PexelsVideo | null; query: string; score: number; rejectionReason?: string } = { photo: null, video: null, query: "", score: 0 };

  for (const query of queries) {
    const { photos, videos } = await cachedPexelsSearch(query);
    const photo = selectBestPhoto(photos, query, { preferPortrait: true, usedIds });
    const video = selectBestVideo(videos, query, { preferPortrait: true, usedIds });

    const photoScore = photo ? scorePhoto(photo, query) : 0;
    const videoScore = video ? scoreVideo(video, query) : 0;

    if (videoScore > best.score && video) {
      best = { photo: null, video, query, score: videoScore };
    }
    if (photoScore > best.score && photo) {
      best = { photo, video: null, query, score: photoScore };
    }
  }

  if (!best.photo && !best.video) {
    return { photo: null, video: null, query: best.query, rejectionReason: "no relevant media found for any scene query" };
  }

  return { photo: best.photo, video: best.video, query: best.query };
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
  const queryTerms = query.toLowerCase().split(/[\s,]+/).filter(Boolean);
  const altTerms = (video.url || "").toLowerCase().split(/[\s,]+/).filter(Boolean);
  const exactMatches = queryTerms.filter((term) => altTerms.includes(term)).length;
  const isPortrait = video.height > video.width;
  const durationBonus = video.duration >= 3 && video.duration <= 15 ? 10 : video.duration >= 15 && video.duration <= 30 ? 5 : 0;
  const aspectBonus = isPortrait ? 10 : 0;
  return exactMatches * 25 + durationBonus + aspectBonus;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { projectId, plan } = body;

    if (!projectId || !plan) {
      return NextResponse.json({ error: "projectId and plan are required" }, { status: 400 });
    }

    const project = getServerProject(projectId);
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
          const selected = video || photo;

          if (selected) {
            const sceneDir = path.join(projectDir, `scene-${index + 1}`);
            fs.mkdirSync(sceneDir, { recursive: true });

            const isVideo = "video_files" in selected;
            let localPath = "";
            let attribution: any = null;

            if (isVideo) {
              const v = selected as PexelsVideo;
              usedIds.add(v.id);
              const bestFile = v.video_files.reduce((best, file) => {
                const score = (file.height >= 1920 ? 15 : file.height >= 1080 ? 10 : 0) + (file.width >= 1080 ? 10 : 0) - Math.abs(file.width - 1080) - Math.abs(file.height - 1920);
                return score > (best?.score || 0) ? { ...file, score } : best;
              }, null as any);

              if (bestFile) {
                localPath = path.join(sceneDir, "scene.mp4");
                await downloadPexelsFile(bestFile.link, localPath);
                console.log(`[generate-visual] downloaded video for scene ${index + 1}:`, bestFile.link.substring(0, 60));
              }
              attribution = videoAttribution(v);
            } else {
              const p = selected as PexelsPhoto;
              usedIds.add(p.id);
              const bestSrc = p.src.portrait || p.src.medium || p.src.large || p.src.original;
              localPath = path.join(sceneDir, "scene.jpg");
              await downloadPexelsFile(bestSrc, localPath);
              console.log(`[generate-visual] downloaded photo for scene ${index + 1}:`, bestSrc.substring(0, 60));
              attribution = photoAttribution(p);
            }

            attribution.localPath = localPath;

            return {
              ...scene,
              imageUrl: isVideo ? "" : localPath,
              videoUrl: isVideo ? localPath : "",
              mediaQueries: queries,
              selectedQuery: query,
              attribution,
              qualityWarnings: scene.qualityWarnings || [],
            };
          }

          console.warn(`[generate-visual] no media found for scene ${index + 1} after ${queries.length} queries: ${rejectionReason}`);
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
