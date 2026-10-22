import { existsSync, mkdirSync } from "node:fs";
import { extname, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { diskStorage } from "multer";

export const TASK_UPLOADS_DIR = resolve(process.cwd(), "uploads", "tasks");

export function ensureUploadsDirExists(): void {
  if (!existsSync(TASK_UPLOADS_DIR)) {
    mkdirSync(TASK_UPLOADS_DIR, { recursive: true });
  }
}

// Initial verification
ensureUploadsDirExists();

export const taskAttachmentStorage = diskStorage({
  destination: (_req, _file, callback) => {
    ensureUploadsDirExists();
    callback(null, TASK_UPLOADS_DIR);
  },
  filename: (_req, file, callback) => {
    const ext = extname(file.originalname);
    const uniqueName = `${Date.now()}-${randomUUID()}${ext}`;
    callback(null, uniqueName);
  },
});
