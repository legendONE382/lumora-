import fs from "node:fs";
import os from "node:os";
import path from "node:path";

function resolveDataDir(): string {
  if (process.env.LUMORA_DATA_DIR) {
    return path.resolve(process.env.LUMORA_DATA_DIR);
  }

  const localDir = path.join(process.cwd(), "tmp");
  try {
    fs.mkdirSync(localDir, { recursive: true });
    fs.accessSync(localDir, fs.constants.W_OK);
    return localDir;
  } catch {
    // Some hosted runtimes ship a read-only application directory but keep
    // /tmp writable. Falling back there keeps generation working.
    const fallbackDir = path.join(os.tmpdir(), "lumora");
    try {
      fs.mkdirSync(fallbackDir, { recursive: true });
    } catch {
      // Surface the original failure later when the store or render writes.
    }
    return fallbackDir;
  }
}

export const DATA_DIR = resolveDataDir();
