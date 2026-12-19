import { API_BASE_URL, DEMO_MODE } from "../utils/constants";

// Render free tier sleeps when idle; the first request can take ~30-60s to
// wake the backend, so the timeout is generous instead of failing fast.
const TIMEOUT_MS = 60000;

// While the free instance is waking up, Render can also answer 502/503/504
// (or the fetch fails outright) instead of holding the request open. That
// is what made Crop Health show "Unable to reach the GramVerse backend"
// on 18 Dec 2026 even though nothing had crashed. GETs are safe to retry,
// so retry those with backoff until the backend is awake. Writes (POST /
// PUT / PATCH / DELETE) are never auto-retried: a retried register or
// complaint could create a duplicate, so those get a clear "server is
// waking up, try again in a minute" message instead.
const WAKE_RETRY_DELAYS_MS = [3000, 6000, 12000, 20000];
const WAKE_STATUSES = new Set([502, 503, 504]);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Fire-and-forget ping when the app first loads, so the backend starts
// waking while the user is still reading the home page instead of only
// when they submit a form. Safe to call repeatedly; errors are ignored
// because the real request that follows handles failures properly.
export function wakeBackend() {
  if (DEMO_MODE) return;
  fetch(`${API_BASE_URL}/health`).catch(() => {});
}

async function requestOnce(endpoint, options, skipAuth = false) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const token = skipAuth ? null : localStorage.getItem("access_token");

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
      },
    });
  } catch (err) {
    if (err.name === "AbortError") {
      const error = new Error(
        "The server took too long to respond (it may be waking up). Please try again."
      );
      error.waking = true;
      throw error;
    }
    const error = new Error(
      "Unable to reach the GramVerse backend — showing demo data where available."
    );
    error.waking = true;
    throw error;
  } finally {
    clearTimeout(timer);
  }

  let data;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    if (WAKE_STATUSES.has(response.status) && !data?.message) {
      const error = new Error(
        "The server is waking up (free hosting sleeps when idle). Please wait a minute and try again."
      );
      error.status = response.status;
      error.waking = true;
      throw error;
    }
    // Backend errors are structured: {status:"error", message, detail, errors?}
    const message =
      data?.message ||
      (typeof data?.detail === "string" ? data.detail : null) ||
      (response.status === 429
        ? "Too many attempts. Please wait a bit and try again."
        : `Request failed (${response.status})`);
    const error = new Error(message);
    error.status = response.status;
    error.errors = data?.errors || null;
    throw error;
  }

  return data;
}

async function request(endpoint, options = {}) {
  if (DEMO_MODE) throw new Error("Backend not deployed yet — demo mode");

  const method = (options.method || "GET").toUpperCase();
  const maxRetries = method === "GET" ? WAKE_RETRY_DELAYS_MS.length : 0;

  // A stale/expired login token makes even PUBLIC list endpoints (outage
  // board, lost & found, blood donors) answer 401, because the backend
  // rejects a token that is sent but invalid. That left the homepage Water
  // card stuck on its plain label while Village/Agriculture (no-auth and
  // external calls) showed live data. For a GET, retry once without the
  // token: public data loads, and a truly protected GET just 401s again.
  let skipAuth = false;
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await requestOnce(endpoint, options, skipAuth);
    } catch (err) {
      if (
        method === "GET" &&
        err.status === 401 &&
        !skipAuth &&
        localStorage.getItem("access_token")
      ) {
        skipAuth = true;
        attempt -= 1;
        continue;
      }
      if (!err.waking || attempt >= maxRetries) throw err;
      await sleep(WAKE_RETRY_DELAYS_MS[attempt]);
    }
  }
}

export function get(endpoint) {
  return request(endpoint, { method: "GET" });
}

export function post(endpoint, body) {
  return request(endpoint, { method: "POST", body: JSON.stringify(body) });
}

export function put(endpoint, body) {
  return request(endpoint, { method: "PUT", body: JSON.stringify(body) });
}

export function patch(endpoint, body) {
  return request(endpoint, { method: "PATCH", body: JSON.stringify(body) });
}

export function del(endpoint) {
  return request(endpoint, { method: "DELETE" });
}
