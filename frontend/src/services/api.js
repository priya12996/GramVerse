import { API_BASE_URL, DEMO_MODE } from "../utils/constants";

// Render free tier sleeps when idle; the first request can take ~30-60s to
// wake the backend, so the timeout is generous instead of failing fast.
const TIMEOUT_MS = 60000;

async function request(endpoint, options = {}) {
  if (DEMO_MODE) throw new Error("Backend not deployed yet — demo mode");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const token = localStorage.getItem("access_token");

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
      throw new Error(
        "The server took too long to respond (it may be waking up). Please try again."
      );
    }
    throw new Error("Unable to reach the GramVerse backend — showing demo data where available.");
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
