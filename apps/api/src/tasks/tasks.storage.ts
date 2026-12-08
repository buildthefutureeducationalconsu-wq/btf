import { existsSync, mkdirSync } from "node:fs";
import { basename, extname, join, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { diskStorage } from "multer";
import { v2 as cloudinary } from "cloudinary";

// Standardize uploads directory across running from repo root or apps/api
export const TASK_UPLOADS_DIR = existsSync(resolve(process.cwd(), "apps", "api"))
  ? resolve(process.cwd(), "apps", "api", "uploads", "tasks")
  : resolve(process.cwd(), "uploads", "tasks");

export function ensureUploadsDirExists(): void {
  if (!existsSync(TASK_UPLOADS_DIR)) {
    mkdirSync(TASK_UPLOADS_DIR, { recursive: true });
  }
  const rootUploads = resolve(process.cwd(), "uploads", "tasks");
  if (!existsSync(rootUploads)) {
    try {
      mkdirSync(rootUploads, { recursive: true });
    } catch {
      // Ignore if cannot create in parent
    }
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

/**
 * Searches multiple potential local locations for an uploaded file
 * to guarantee resilience across working directory differences.
 */
export function findLocalAttachmentFile(filename: string): string | null {
  const safeFilename = basename(filename);
  const candidates = [
    join(TASK_UPLOADS_DIR, safeFilename),
    resolve(process.cwd(), "apps", "api", "uploads", "tasks", safeFilename),
    resolve(process.cwd(), "uploads", "tasks", safeFilename),
    resolve(__dirname, "..", "..", "uploads", "tasks", safeFilename),
    resolve(__dirname, "..", "..", "..", "uploads", "tasks", safeFilename),
    resolve(__dirname, "..", "..", "apps", "api", "uploads", "tasks", safeFilename),
  ];

  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

/*
 * Cloudinary storage.
 *
 * Attachments are uploaded as private ("authenticated") raw files, so the
 * stored asset can only be fetched through a URL signed with the API secret.
 * The API checks task access, signs the URL server-side and streams the file;
 * the signed URL is never sent to the browser.
 *
 * TaskAttachment.storagePath holds one of:
 *   - "cloudinary:<resource_type>/<delivery_type>/<public_id>"  (current format)
 *   - "https://res.cloudinary.com/..."  (legacy public URL from earlier builds)
 *   - a bare local filename in TASK_UPLOADS_DIR
 */

const CLOUDINARY_REF_PREFIX = "cloudinary:";
const CLOUDINARY_FOLDER = "btf/tasks";

type CloudinaryAsset = {
  publicId: string;
  resourceType: "image" | "video" | "raw";
  deliveryType: string;
};

export function isRemoteStoragePath(storagePath: string): boolean {
  return (
    storagePath.startsWith(CLOUDINARY_REF_PREFIX) ||
    storagePath.startsWith("http://") ||
    storagePath.startsWith("https://")
  );
}

/**
 * Checks whether Cloudinary credentials have been configured with valid keys.
 */
export function isCloudinaryConfigured(): boolean {
  const url = process.env.CLOUDINARY_URL?.trim();
  if (url && !url.includes("<your_api_key>") && !url.includes("<your_api_secret>")) {
    return true;
  }
  const key = process.env.CLOUDINARY_API_KEY?.trim();
  const secret = process.env.CLOUDINARY_API_SECRET?.trim();
  return Boolean(
    key &&
    secret &&
    !key.includes("<") &&
    !secret.includes("<") &&
    key !== "your_api_key" &&
    secret !== "your_api_secret"
  );
}

/**
 * Configures Cloudinary SDK singleton.
 */
export function configureCloudinary(): void {
  const url = process.env.CLOUDINARY_URL?.trim();
  if (url && !url.includes("<your_api_key>")) {
    cloudinary.config({ cloudinary_url: url, secure: true });
  } else {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME || "nudzvukh",
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
      secure: true,
    });
  }
}

/**
 * Uploads a local file to Cloudinary as a private raw asset and returns the
 * storage reference to save in TaskAttachment.storagePath.
 */
export async function uploadToCloudinary(
  filePath: string,
  originalFilename: string,
): Promise<{ storagePath: string }> {
  configureCloudinary();
  // Raw public IDs must carry the extension so the file keeps its type on download.
  const ext = extname(originalFilename).toLowerCase();

  const response = await cloudinary.uploader.upload(filePath, {
    folder: CLOUDINARY_FOLDER,
    public_id: `${randomUUID()}${ext}`,
    resource_type: "raw",
    type: "authenticated",
    overwrite: false,
  });

  return {
    storagePath: `${CLOUDINARY_REF_PREFIX}raw/authenticated/${response.public_id}`,
  };
}

function parseCloudinaryStoragePath(storagePath: string): CloudinaryAsset | null {
  if (storagePath.startsWith(CLOUDINARY_REF_PREFIX)) {
    const match = storagePath
      .slice(CLOUDINARY_REF_PREFIX.length)
      .match(/^(image|video|raw)\/([a-z_]+)\/(.+)$/);
    if (!match) return null;
    return {
      resourceType: match[1] as CloudinaryAsset["resourceType"],
      deliveryType: match[2],
      publicId: match[3],
    };
  }

  // Legacy URL: https://res.cloudinary.com/<cloud>/<resource_type>/<type>/[v123/]<public_id>[.ext]
  const match = storagePath.match(
    /^https?:\/\/[^/]+\/[^/]+\/(image|video|raw)\/([a-z_]+)\/(?:v\d+\/)?(.+)$/,
  );
  if (!match) return null;
  const resourceType = match[1] as CloudinaryAsset["resourceType"];
  let publicId = decodeURIComponent(match[3]);
  if (resourceType !== "raw") {
    // Image and video public IDs are stored without the extension.
    publicId = publicId.replace(/\.[a-zA-Z0-9]+$/, "");
  }
  return { resourceType, deliveryType: match[2], publicId };
}

/**
 * Returns a URL the API server can fetch the attachment from. Private assets
 * get a signed URL; this must stay server-side.
 */
export function getRemoteAttachmentUrl(storagePath: string): string {
  if (!storagePath.startsWith(CLOUDINARY_REF_PREFIX)) {
    return storagePath; // legacy public URL
  }
  const asset = parseCloudinaryStoragePath(storagePath);
  if (!asset) {
    throw new Error(`Unrecognised Cloudinary storage path: ${storagePath}`);
  }
  configureCloudinary();
  return cloudinary.url(asset.publicId, {
    resource_type: asset.resourceType,
    type: asset.deliveryType,
    sign_url: true,
    secure: true,
  });
}

/**
 * Deletes a Cloudinary asset. Throws if Cloudinary reports anything other than
 * a successful or already-missing deletion.
 */
export async function deleteFromCloudinary(storagePath: string): Promise<void> {
  if (!isCloudinaryConfigured()) return;
  const asset = parseCloudinaryStoragePath(storagePath);
  if (!asset) {
    throw new Error(`Unrecognised Cloudinary storage path: ${storagePath}`);
  }
  configureCloudinary();

  const result: { result?: string } = await cloudinary.uploader.destroy(asset.publicId, {
    resource_type: asset.resourceType,
    type: asset.deliveryType,
    invalidate: true,
  });
  if (result?.result !== "ok" && result?.result !== "not found") {
    throw new Error(`Cloudinary destroy returned "${result?.result ?? "unknown"}" for ${asset.publicId}`);
  }
}
