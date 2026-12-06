export const IS_ANDROID_APP = globalThis.Capacitor?.getPlatform?.() === "android";

const ANDROID_API_BASE_URL = "";
const WEB_API_BASE_URL = "";
const LOCAL_API_BASE_URL = "http://127.0.0.1:8000";

function validateApiOrigin(value, settingName) {
  if (!value) return "";
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${settingName} must be a valid HTTPS origin.`);
  }
  if (
    url.protocol !== "https:"
    || url.username
    || url.password
    || url.pathname !== "/"
    || url.search
    || url.hash
  ) {
    throw new Error(`${settingName} must be an HTTPS origin without credentials, paths, or query parameters.`);
  }
  return url.origin;
}

function getWebApiBaseUrl() {
  const configuredOrigin = validateApiOrigin(WEB_API_BASE_URL, "WEB_API_BASE_URL");
  if (configuredOrigin) return configuredOrigin;
  const hostname = globalThis.location?.hostname;
  return hostname === "localhost" || hostname === "127.0.0.1"
    ? LOCAL_API_BASE_URL
    : "";
}

export const API_BASE_URL = IS_ANDROID_APP
  ? validateApiOrigin(ANDROID_API_BASE_URL, "ANDROID_API_BASE_URL")
  : getWebApiBaseUrl();
export const API_CONFIGURATION_ERROR = !API_BASE_URL
  ? IS_ANDROID_APP
    ? "Set the deployed HTTPS FastAPI origin in ANDROID_API_BASE_URL before building Android."
    : "Set the deployed HTTPS FastAPI origin in WEB_API_BASE_URL before deploying the web frontend."
  : null;
