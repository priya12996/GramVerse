

import { API_BASE_URL, DEMO_MODE } from "../utils/constants";

async function request(endpoint, options = {}) {
  if (DEMO_MODE) throw new Error("Backend not deployed yet — demo mode");
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  let data;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const message = data?.detail || data?.message || `Request failed (${response.status})`;
    throw new Error(message);
  }

  return data;
}

export function get(endpoint) {
  return request(endpoint, { method: "GET" });
}

export function post(endpoint, body) {
  return request(endpoint, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function patch(endpoint, body) {
  return request(endpoint, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function del(endpoint) {
  return request(endpoint, { method: "DELETE" });
}