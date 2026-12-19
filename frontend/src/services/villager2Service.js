import { get, post, patch, del } from "./api";

// Bijli-Paani outage board + khoya-paya + blood donor directory.
// Sab data backend DB se real aata hai; backend purana ho (404) to
// saaf Hindi message dikhta hai, nakli data kabhi nahi.

export const BACKEND_OLD_MSG =
  "This feature will go live after the backend update. Please try again in a little while.";

// Error ko user ke samajh aane wale Hindi message me badlo.
export function featureError(e, fallback) {
  if (e?.status === 404) return BACKEND_OLD_MSG;
  if (e?.status === 401) return "Please log in first, then try again.";
  return e?.message || fallback || "Something went wrong, please try again.";
}

export function isLoggedIn() {
  return Boolean(localStorage.getItem("access_token"));
}

// Backend UTC time bhejta hai bina timezone ke; "Z" jod kar sahi samay nikalo.
export function timeAgoHindi(iso) {
  if (!iso) return "";
  const then = new Date(iso.endsWith("Z") ? iso : `${iso}Z`).getTime();
  const mins = Math.max(0, Math.round((Date.now() - then) / 60000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} minute${mins === 1 ? "" : "s"} ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

// ---------------------------------------------------------- outage board
export function getOutages(outageType, village) {
  const q = new URLSearchParams();
  if (outageType) q.set("outage_type", outageType);
  if (village) q.set("village", village);
  const s = q.toString();
  return get(`/outage/${s ? `?${s}` : ""}`);
}

export function createOutageReport(data) {
  return post("/outage/", data);
}

export function resolveOutageReport(id) {
  return patch(`/outage/${id}/resolve`, {});
}

export function deleteOutageReport(id) {
  return del(`/outage/${id}`);
}

// ------------------------------------------------------------- khoya-paya
export function getLostFound(postType, category) {
  const q = new URLSearchParams();
  if (postType) q.set("post_type", postType);
  if (category) q.set("category", category);
  const s = q.toString();
  return get(`/lost-found/${s ? `?${s}` : ""}`);
}

export function createLostFoundPost(data) {
  return post("/lost-found/", data);
}

export function closeLostFoundPost(id) {
  return patch(`/lost-found/${id}/close`, {});
}

export function deleteLostFoundPost(id) {
  return del(`/lost-found/${id}`);
}

// ---------------------------------------------------------- blood donors
export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

export function getBloodDonors(bloodGroup, availableOnly) {
  const q = new URLSearchParams();
  if (bloodGroup) q.set("blood_group", bloodGroup);
  if (availableOnly) q.set("available_only", "true");
  const s = q.toString();
  return get(`/blood-donors/${s ? `?${s}` : ""}`);
}

export function registerBloodDonor(data) {
  return post("/blood-donors/", data);
}

export function setDonorAvailability(id, available) {
  return patch(`/blood-donors/${id}/availability`, { available });
}

export function deleteBloodDonor(id) {
  return del(`/blood-donors/${id}`);
}
