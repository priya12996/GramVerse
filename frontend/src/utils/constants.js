// Backend API base: set VITE_API_BASE_URL on Vercel to the deployed
// backend (e.g. https://gramverse-api.onrender.com). Falls back to the
// local FastAPI dev server when unset.
export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000"
).replace(/\/$/, "");
