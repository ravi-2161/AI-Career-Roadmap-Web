const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const GOOGLE_CERTS_URL =
  "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";

let cachedCerts = null;
let certsExpiresAt = 0;

function readConfiguredProjectId() {
  if (process.env.FIREBASE_PROJECT_ID) {
    return process.env.FIREBASE_PROJECT_ID.trim();
  }
  try {
    const configPath = path.join(__dirname, "..", "frontend", "js", "firebase-config.js");
    const content = fs.readFileSync(configPath, "utf8");
    const match = content.match(/projectId\s*:\s*["']([^"']+)["']/);
    if (match && match[1]) return match[1].trim();
  } catch {
    // Fallback below if file cannot be read
  }
  try {
    const appletConfigPath = path.join(__dirname, "..", "firebase-applet-config.json");
    const parsed = JSON.parse(fs.readFileSync(appletConfigPath, "utf8"));
    if (parsed?.projectId) return String(parsed.projectId).trim();
  } catch {
    // No fallback available
  }
  return "";
}

function decodeBase64Url(segment) {
  const normalized = segment.replace(/-/g, "+").replace(/_/g, "/");
  const padding = (4 - (normalized.length % 4)) % 4;
  return Buffer.from(normalized + "=".repeat(padding), "base64");
}

async function getGooglePublicCerts(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && cachedCerts && now < certsExpiresAt) {
    return cachedCerts;
  }
  const response = await fetch(GOOGLE_CERTS_URL, {
    signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) {
    throw new Error(`Could not fetch Google public certificates (HTTP ${response.status}).`);
  }
  const cacheControl = response.headers.get("cache-control") || "";
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSeconds = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  cachedCerts = await response.json();
  certsExpiresAt = now + Math.max(60, Math.min(maxAgeSeconds, 86400)) * 1000;
  return cachedCerts;
}

async function verifyFirebaseIdToken(token) {
  if (typeof token !== "string" || !token.trim()) {
    throw new Error("Missing Firebase authentication token.");
  }
  const projectId = readConfiguredProjectId();
  if (!projectId) {
    throw new Error("Firebase projectId is not configured on the server.");
  }

  const parts = token.split(".");
  if (parts.length !== 3) {
    throw new Error("Invalid Firebase ID token format.");
  }
  const [headerB64, payloadB64, signatureB64] = parts;

  let header;
  let payload;
  try {
    header = JSON.parse(decodeBase64Url(headerB64).toString("utf8"));
    payload = JSON.parse(decodeBase64Url(payloadB64).toString("utf8"));
  } catch {
    throw new Error("Could not decode Firebase ID token.");
  }

  if (header.alg !== "RS256" || typeof header.kid !== "string" || !header.kid) {
    throw new Error("Unsupported Firebase ID token algorithm or missing key ID.");
  }

  let certs = await getGooglePublicCerts(false);
  let pem = certs[header.kid];
  if (!pem) {
    certs = await getGooglePublicCerts(true);
    pem = certs[header.kid];
  }
  if (!pem) {
    throw new Error("Firebase ID token signing key could not be verified.");
  }

  const verifier = crypto.createVerify("RSA-SHA256");
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const signatureBuffer = decodeBase64Url(signatureB64);
  if (!verifier.verify(pem, signatureBuffer)) {
    throw new Error("Invalid Firebase ID token signature.");
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${projectId}`;

  if (payload.aud !== projectId) {
    throw new Error("Firebase ID token audience does not match the configured project.");
  }
  if (payload.iss !== expectedIssuer) {
    throw new Error("Firebase ID token issuer does not match the configured project.");
  }
  if (typeof payload.sub !== "string" || !payload.sub || payload.sub.length > 128) {
    throw new Error("Firebase ID token subject is invalid.");
  }
  if (typeof payload.exp !== "number" || payload.exp <= nowSec) {
    throw new Error("Firebase ID token has expired.");
  }
  if (typeof payload.iat !== "number" || payload.iat > nowSec + 300) {
    throw new Error("Firebase ID token issued-at timestamp is invalid.");
  }
  if (typeof payload.auth_time !== "number" || payload.auth_time > nowSec + 300) {
    throw new Error("Firebase ID token auth_time is invalid.");
  }

  return {
    uid: payload.sub,
    email: typeof payload.email === "string" ? payload.email : null,
    emailVerified: Boolean(payload.email_verified),
    displayName: typeof payload.name === "string" ? payload.name : null,
    photoURL: typeof payload.picture === "string" ? payload.picture : null
  };
}

async function requireFirebaseAuth(req, res, next) {
  const authHeader = req.headers.authorization || "";
  if (!authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ detail: "Authentication credentials were not provided." });
  }
  const token = authHeader.slice(7).trim();
  try {
    req.identity = await verifyFirebaseIdToken(token);
    return next();
  } catch (error) {
    return res.status(401).json({
      detail: error instanceof Error ? error.message : "Invalid authentication token."
    });
  }
}

module.exports = {
  readConfiguredProjectId,
  verifyFirebaseIdToken,
  requireFirebaseAuth
};
