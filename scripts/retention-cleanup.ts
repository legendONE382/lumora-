import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

// Retention cleanup worker for Lumora.
// Deletes completed videos 24 hours after completion and marks projects expired.
// Safe to retry; handles missing files gracefully.

const DATA_DIR = process.env.LUMORA_DATA_DIR || path.join(process.cwd(), "tmp");
const RETENTION_HOURS = 24;
const DRY_RUN = process.env.DRY_RUN === "true";

function log(message: string): void {
  console.log(`[retention] ${new Date().toISOString()} ${message}`);
}

function getExpiredProjects(): Array<{ id: string; videoPath?: string; storageKey?: string; projectDir: string }> {
  const results: Array<{ id: string; videoPath?: string; storageKey?: string; projectDir: string }> = [];
  const now = Date.now();
  const cutoff = now - RETENTION_HOURS * 60 * 60 * 1000;

  try {
    const entries = fs.readdirSync(DATA_DIR, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const projectDir = path.join(DATA_DIR, entry.name);
      const reportPath = path.join(projectDir, "quality-report.json");
      if (!fs.existsSync(reportPath)) continue;

      try {
        const report = JSON.parse(fs.readFileSync(reportPath, "utf-8"));
        if (!report.passed) continue;
        if (!report.createdAt) continue;
        const completedMs = new Date(report.createdAt).getTime();
        if (completedMs > cutoff) continue;

        const finalMp4 = path.join(projectDir, "final.mp4");
        const videoPath = fs.existsSync(finalMp4) ? finalMp4 : undefined;
        results.push({ id: entry.name, videoPath, projectDir });
      } catch {
        // skip unreadable reports
      }
    }
  } catch (error) {
    log(`failed to scan data dir: ${error instanceof Error ? error.message : String(error)}`);
  }

  return results;
}

function deleteProjectMedia(project: { videoPath?: string; projectDir: string }): void {
  const toDelete: string[] = [];
  if (project.videoPath && fs.existsSync(project.videoPath)) toDelete.push(project.videoPath);

  // Delete intermediate render files
  const clipsDir = path.join(project.projectDir, "clips");
  if (fs.existsSync(clipsDir)) toDelete.push(clipsDir);

  // Delete narration wavs
  for (const f of fs.readdirSync(project.projectDir)) {
    if (f.endsWith(".wav") || f.endsWith(".mp4") || f.endsWith(".m4a")) {
      toDelete.push(path.join(project.projectDir, f));
    }
  }

  for (const target of toDelete) {
    try {
      if (DRY_RUN) {
        log(`dry-run: would delete ${target}`);
      } else {
        if (fs.existsSync(target)) {
          const stat = fs.statSync(target);
          if (stat.isDirectory()) {
            fs.rmSync(target, { recursive: true, force: true });
          } else {
            fs.rmSync(target, { force: true });
          }
          log(`deleted ${target}`);
        }
      }
    } catch (error) {
      log(`failed to delete ${target}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}

function main(): void {
  log(`starting retention cleanup (retention=${RETENTION_HOURS}h, dryRun=${DRY_RUN})`);
  const expired = getExpiredProjects();
  log(`found ${expired.length} expired project(s)`);

  for (const project of expired) {
    deleteProjectMedia(project);
    log(`processed project ${project.id}`);
  }

  log(`retention cleanup complete`);
}

main();
