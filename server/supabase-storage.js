const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { getSupabaseAdminClient, isSupabaseAdminConfigured } = require("./supabase-client");

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
const LOCAL_STORAGE_ROOT = path.resolve(__dirname, "..", ".data", "private-storage");
const LOCAL_SIGNING_SECRET = crypto.randomBytes(32);

const STORAGE_BUCKETS = {
  resumes: process.env.SUPABASE_BUCKET_RESUMES || "careergo-resumes",
  certificates: process.env.SUPABASE_BUCKET_CERTIFICATES || "careergo-certificates",
  "learning-materials": process.env.SUPABASE_BUCKET_LEARNING_MATERIALS || "careergo-learning-materials",
  "course-thumbnails": process.env.SUPABASE_BUCKET_ASSETS || "careergo-assets",
  assets: process.env.SUPABASE_BUCKET_ASSETS || "careergo-assets"
};

const FILE_CATEGORIES = {
  resumes: {
    id: "resumes",
    label: "Resume",
    bucket: STORAGE_BUCKETS.resumes,
    folder: "resumes",
    maxBytes: 10 * 1024 * 1024,
    allowedMimeTypes: new Set([
      "application/pdf",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "text/plain"
    ]),
    allowedExtensions: new Set([".pdf", ".docx", ".txt"])
  },
  certificates: {
    id: "certificates",
    label: "Certificate",
    bucket: STORAGE_BUCKETS.certificates,
    folder: "certificates",
    maxBytes: 10 * 1024 * 1024,
    allowedMimeTypes: new Set([
      "application/pdf",
      "image/png",
      "image/jpeg",
      "image/webp"
    ]),
    allowedExtensions: new Set([".pdf", ".png", ".jpg", ".jpeg", ".webp"])
  },
  "learning-materials": {
    id: "learning-materials",
    label: "Learning Material",
    bucket: STORAGE_BUCKETS["learning-materials"],
    folder: "learning-materials",
    maxBytes: 15 * 1024 * 1024,
    allowedMimeTypes: new Set([
      "application/pdf",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "text/plain",
      "image/png",
      "image/jpeg",
      "image/webp"
    ]),
    allowedExtensions: new Set([".pdf", ".docx", ".txt", ".png", ".jpg", ".jpeg", ".webp"])
  },
  "course-thumbnails": {
    id: "course-thumbnails",
    label: "Course Thumbnail",
    bucket: STORAGE_BUCKETS["course-thumbnails"],
    folder: "assets/thumbnails",
    maxBytes: 5 * 1024 * 1024,
    allowedMimeTypes: new Set([
      "image/png",
      "image/jpeg",
      "image/webp"
    ]),
    allowedExtensions: new Set([".png", ".jpg", ".jpeg", ".webp"])
  },
  assets: {
    id: "assets",
    label: "Asset",
    bucket: STORAGE_BUCKETS.assets,
    folder: "assets",
    maxBytes: 5 * 1024 * 1024,
    allowedMimeTypes: new Set([
      "image/png",
      "image/jpeg",
      "image/webp"
    ]),
    allowedExtensions: new Set([".png", ".jpg", ".jpeg", ".webp"])
  }
};

const CATEGORY_ALIASES = {
  resume: "resumes",
  resumes: "resumes",
  certificate: "certificates",
  certificates: "certificates",
  "learning-material": "learning-materials",
  "learning-materials": "learning-materials",
  learning_material: "learning-materials",
  learning_materials: "learning-materials",
  "learning-pdf": "learning-materials",
  "learning-pdfs": "learning-materials",
  learning_pdf: "learning-materials",
  learning_pdfs: "learning-materials",
  material: "learning-materials",
  materials: "learning-materials",
  "course-thumbnail": "course-thumbnails",
  "course-thumbnails": "course-thumbnails",
  course_thumbnail: "course-thumbnails",
  course_thumbnails: "course-thumbnails",
  thumbnail: "course-thumbnails",
  thumbnails: "course-thumbnails",
  asset: "assets",
  assets: "assets"
};

const verifiedBuckets = new Set();
let lastStorageStatus = {
  configured: false,
  connected: false,
  mode: "uninitialized",
  buckets: [
    STORAGE_BUCKETS.resumes,
    STORAGE_BUCKETS.certificates,
    STORAGE_BUCKETS["learning-materials"],
    STORAGE_BUCKETS.assets
  ],
  reason: "Not yet initialized."
};

function getSignedUrlTtlSeconds(requested) {
  const configured = Number(process.env.SUPABASE_SIGNED_URL_TTL_SECONDS) || 300;
  const candidate = requested !== undefined && requested !== null ? Number(requested) : configured;
  if (!Number.isFinite(candidate)) return 300;
  return Math.max(60, Math.min(900, Math.floor(candidate)));
}

function isSupabaseStorageConfigured() {
  return isSupabaseAdminConfigured();
}

function normalizeCategory(rawCategory) {
  const key = String(rawCategory || "learning-materials").trim().toLowerCase();
  const resolved = CATEGORY_ALIASES[key];
  return resolved ? FILE_CATEGORIES[resolved] : null;
}

function sanitizeUidSegment(uid) {
  const clean = String(uid || "").trim();
  if (!/^[a-zA-Z0-9_-]{3,128}$/.test(clean)) {
    throw new Error("Invalid authenticated user identifier.");
  }
  return clean;
}

function sanitizeFilename(originalName) {
  const base = path.basename(String(originalName || "file"));
  const cleaned = base
    .replace(/[^\w.-]+/g, "_")
    .replace(/\.{2,}/g, ".")
    .replace(/^\.+/, "")
    .slice(0, 120);
  return cleaned || "document";
}

function matchesMagicBytes(buffer, mimeType) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) return false;
  if (mimeType === "application/pdf") {
    return buffer.length >= 5 && buffer.subarray(0, 5).toString("ascii") === "%PDF-";
  }
  if (mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") {
    return buffer.length >= 4 && buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04;
  }
  if (mimeType === "image/png") {
    const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    return buffer.length >= 8 && sig.every((b, idx) => buffer[idx] === b);
  }
  if (mimeType === "image/jpeg") {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === "image/webp") {
    return buffer.length >= 12
      && buffer.subarray(0, 4).toString("ascii") === "RIFF"
      && buffer.subarray(8, 12).toString("ascii") === "WEBP";
  }
  if (mimeType === "text/plain") {
    const sample = buffer.subarray(0, Math.min(buffer.length, 4096));
    return !sample.includes(0x00);
  }
  return false;
}

function validateUploadedFile({ file, categoryInput }) {
  const category = normalizeCategory(categoryInput);
  if (!category) {
    return {
      ok: false,
      status: 422,
      detail: "Unsupported file category. Allowed categories: resumes, certificates, learning-materials, course-thumbnails, assets."
    };
  }
  if (!file || !Buffer.isBuffer(file.buffer) || file.size <= 0) {
    return {
      ok: false,
      status: 422,
      detail: "Attach a non-empty file to upload."
    };
  }
  if (file.size > category.maxBytes) {
    const maxMb = Math.round(category.maxBytes / (1024 * 1024));
    return {
      ok: false,
      status: 413,
      detail: `${category.label} files must be no larger than ${maxMb} MB.`
    };
  }

  const sanitizedName = sanitizeFilename(file.originalname);
  const ext = path.extname(sanitizedName).toLowerCase();
  const mimeType = String(file.mimetype || "").toLowerCase().trim();

  if (!category.allowedMimeTypes.has(mimeType) || !category.allowedExtensions.has(ext)) {
    const allowedList = [...category.allowedExtensions].join(", ");
    return {
      ok: false,
      status: 415,
      detail: `Unsupported file type for ${category.label}. Allowed extensions: ${allowedList}.`
    };
  }

  if (!matchesMagicBytes(file.buffer, mimeType)) {
    return {
      ok: false,
      status: 415,
      detail: "File contents do not match the declared file type."
    };
  }

  return {
    ok: true,
    category,
    sanitizedName,
    ext,
    mimeType
  };
}

function buildUserStoragePath(uid, category, fileId, sanitizedName) {
  const safeUid = sanitizeUidSegment(uid);
  const safeId = String(fileId || "").replace(/[^a-zA-Z0-9_-]/g, "");
  if (!safeId) throw new Error("Invalid file identifier.");
  const safeFile = sanitizeFilename(sanitizedName);
  return `users/${safeUid}/${category.folder}/${safeId}-${safeFile}`;
}

function assertOwnedStoragePath(uid, storagePath) {
  const safeUid = sanitizeUidSegment(uid);
  if (typeof storagePath !== "string" || !storagePath.trim()) {
    throw new Error("Missing storage path.");
  }
  if (storagePath.includes("..") || storagePath.includes("\\") || storagePath.startsWith("/")) {
    throw new Error("Invalid storage path.");
  }
  const expectedPrefix = `users/${safeUid}/`;
  if (!storagePath.startsWith(expectedPrefix)) {
    throw new Error("Storage path does not belong to the authenticated user.");
  }
  return storagePath;
}

function resolveConfinedLocalPath(bucket, storagePath) {
  const safeBucket = String(bucket || "careergo-learning-materials").replace(/[^a-z0-9._-]/gi, "");
  const normalized = storagePath.replace(/^\/+/, "");
  const resolved = path.resolve(LOCAL_STORAGE_ROOT, safeBucket, normalized);
  if (!resolved.startsWith(LOCAL_STORAGE_ROOT + path.sep)) {
    throw new Error("Resolved storage path escapes local private storage root.");
  }
  return resolved;
}

function signLocalDownloadToken({ fileId, uid, expiresAtMs }) {
  const payload = `${fileId}|${uid}|${expiresAtMs}`;
  return crypto.createHmac("sha256", LOCAL_SIGNING_SECRET).update(payload).digest("hex");
}

function verifyLocalDownloadToken({ fileId, uid, expiresAtMs, signature }) {
  const exp = Number(expiresAtMs);
  if (!Number.isFinite(exp) || Date.now() > exp) return false;
  if (typeof signature !== "string" || !/^[a-f0-9]{64}$/i.test(signature)) return false;
  const expected = signLocalDownloadToken({ fileId, uid, expiresAtMs: exp });
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(signature, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

async function ensureSinglePrivateBucket(client, categoryConfig) {
  const bucket = categoryConfig.bucket;
  if (verifiedBuckets.has(bucket)) return true;

  const { data: existing, error: getError } = await client.storage.getBucket(bucket);
  const allowedMimeTypes = [...categoryConfig.allowedMimeTypes];
  if (getError) {
    const notFound = /not found/i.test(getError.message || "") || getError.statusCode === "404" || getError.status === 404;
    if (notFound) {
      const { error: createError } = await client.storage.createBucket(bucket, {
        public: false,
        fileSizeLimit: categoryConfig.maxBytes,
        allowedMimeTypes
      });
      if (createError) throw createError;
    } else {
      throw getError;
    }
  } else if (existing && existing.public === true) {
    await client.storage.updateBucket(bucket, {
      public: false,
      fileSizeLimit: categoryConfig.maxBytes,
      allowedMimeTypes
    });
  }
  verifiedBuckets.add(bucket);
  return true;
}

async function ensurePrivateBuckets() {
  const bucketNames = [
    FILE_CATEGORIES.resumes.bucket,
    FILE_CATEGORIES.certificates.bucket,
    FILE_CATEGORIES["learning-materials"].bucket,
    FILE_CATEGORIES.assets.bucket
  ];
  if (!isSupabaseStorageConfigured()) {
    lastStorageStatus = {
      configured: false,
      connected: false,
      mode: "local-fallback",
      buckets: bucketNames,
      reason: "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are not configured. Using private local-disk fallback until Supabase credentials are set."
    };
    return lastStorageStatus;
  }

  const client = getSupabaseAdminClient();
  try {
    for (const cat of [
      FILE_CATEGORIES.resumes,
      FILE_CATEGORIES.certificates,
      FILE_CATEGORIES["learning-materials"],
      FILE_CATEGORIES.assets
    ]) {
      await ensureSinglePrivateBucket(client, cat);
    }
    lastStorageStatus = {
      configured: true,
      connected: true,
      mode: "supabase",
      buckets: bucketNames,
      reason: `Connected to private Supabase Storage buckets (${bucketNames.join(", ")}).`
    };
    return lastStorageStatus;
  } catch (error) {
    lastStorageStatus = {
      configured: true,
      connected: false,
      mode: "supabase-error",
      buckets: bucketNames,
      reason: `Supabase Storage verification failed: ${error?.message || "unknown error"}`
    };
    throw error;
  }
}

function getSupabaseStorageStatus() {
  if (!isSupabaseStorageConfigured()) {
    return {
      configured: false,
      connected: false,
      mode: "local-fallback",
      buckets: lastStorageStatus.buckets,
      reason: "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are not configured. Using private local-disk fallback until Supabase credentials are set."
    };
  }
  return { ...lastStorageStatus };
}

async function uploadPrivateObject({ uid, category, fileId, sanitizedName, mimeType, buffer }) {
  const bucket = category.bucket;
  const storagePath = buildUserStoragePath(uid, category, fileId, sanitizedName);
  assertOwnedStoragePath(uid, storagePath);

  if (isSupabaseStorageConfigured()) {
    const client = getSupabaseAdminClient();
    await ensureSinglePrivateBucket(client, category);
    const { error } = await client.storage
      .from(bucket)
      .upload(storagePath, buffer, {
        contentType: mimeType,
        upsert: false,
        cacheControl: "3600"
      });
    if (error) {
      throw new Error(`Supabase Storage upload failed: ${error.message || "unknown error"}`);
    }
    return {
      bucket,
      storagePath,
      storageProvider: "supabase"
    };
  }

  const localPath = resolveConfinedLocalPath(bucket, storagePath);
  const dir = path.dirname(localPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  }
  fs.writeFileSync(localPath, buffer, { mode: 0o600 });
  return {
    bucket,
    storagePath,
    storageProvider: "local-fallback"
  };
}

async function createTemporarySignedUrl({ uid, fileId, bucket, storagePath, storageProvider, originalName, expiresInSeconds }) {
  assertOwnedStoragePath(uid, storagePath);
  const ttl = getSignedUrlTtlSeconds(expiresInSeconds);
  const expiresAt = new Date(Date.now() + ttl * 1000).toISOString();
  const targetBucket = bucket || STORAGE_BUCKETS["learning-materials"];

  if (storageProvider === "supabase" || (storageProvider !== "local-fallback" && isSupabaseStorageConfigured())) {
    if (!isSupabaseStorageConfigured()) {
      throw new Error("Supabase Storage credentials are not configured to sign this file.");
    }
    const client = getSupabaseAdminClient();
    const { data, error } = await client.storage
      .from(targetBucket)
      .createSignedUrl(storagePath, ttl, {
        download: originalName || true
      });
    if (error || !data?.signedUrl) {
      throw new Error(`Could not create signed download URL: ${error?.message || "unknown error"}`);
    }
    return {
      signedUrl: data.signedUrl,
      expiresInSeconds: ttl,
      expiresAt,
      storageProvider: "supabase"
    };
  }

  const expiresAtMs = Date.now() + ttl * 1000;
  const sig = signLocalDownloadToken({ fileId, uid, expiresAtMs });
  return {
    signedUrl: `/api/v1/files/${encodeURIComponent(fileId)}/signed?exp=${expiresAtMs}&sig=${sig}`,
    expiresInSeconds: ttl,
    expiresAt,
    storageProvider: "local-fallback"
  };
}

async function downloadPrivateObject({ uid, bucket, storagePath, storageProvider }) {
  assertOwnedStoragePath(uid, storagePath);
  const targetBucket = bucket || STORAGE_BUCKETS["learning-materials"];

  if (storageProvider === "supabase" || (storageProvider !== "local-fallback" && isSupabaseStorageConfigured())) {
    if (!isSupabaseStorageConfigured()) {
      throw new Error("Supabase Storage credentials are not configured to download this file.");
    }
    const client = getSupabaseAdminClient();
    const { data, error } = await client.storage.from(targetBucket).download(storagePath);
    if (error || !data) {
      throw new Error(`Could not download file from Supabase Storage: ${error?.message || "not found"}`);
    }
    const arrayBuffer = await data.arrayBuffer();
    return Buffer.from(arrayBuffer);
  }

  const localPath = resolveConfinedLocalPath(targetBucket, storagePath);
  if (!fs.existsSync(localPath)) return null;
  return fs.readFileSync(localPath);
}

async function deletePrivateObject({ uid, bucket, storagePath, storageProvider }) {
  assertOwnedStoragePath(uid, storagePath);
  const targetBucket = bucket || STORAGE_BUCKETS["learning-materials"];

  if (storageProvider === "supabase" || (storageProvider !== "local-fallback" && isSupabaseStorageConfigured())) {
    if (!isSupabaseStorageConfigured()) {
      throw new Error("Supabase Storage credentials are not configured to delete this file.");
    }
    const client = getSupabaseAdminClient();
    const { error } = await client.storage.from(targetBucket).remove([storagePath]);
    if (error) {
      throw new Error(`Could not delete file from Supabase Storage: ${error.message || "unknown error"}`);
    }
    return true;
  }

  const localPath = resolveConfinedLocalPath(targetBucket, storagePath);
  if (fs.existsSync(localPath)) {
    fs.unlinkSync(localPath);
  }
  return true;
}

module.exports = {
  MAX_UPLOAD_BYTES,
  STORAGE_BUCKETS,
  FILE_CATEGORIES,
  getSignedUrlTtlSeconds,
  isSupabaseStorageConfigured,
  getSupabaseStorageStatus,
  ensurePrivateBuckets,
  normalizeCategory,
  sanitizeFilename,
  validateUploadedFile,
  buildUserStoragePath,
  assertOwnedStoragePath,
  verifyLocalDownloadToken,
  uploadPrivateObject,
  createTemporarySignedUrl,
  downloadPrivateObject,
  deletePrivateObject
};
