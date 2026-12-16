// Backend API base: set VITE_API_BASE_URL on Vercel to the deployed
// backend (e.g. https://gramverse-api.onrender.com). When unset (current
// Vercel deploy), the app runs in labelled demo mode: demo login works
// locally and pages use seeded/demo data instead of calling localhost.
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");
export const DEMO_MODE = !API_BASE_URL;
