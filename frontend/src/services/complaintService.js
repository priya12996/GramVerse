

import { get, post, patch } from "./api";

export function getComplaints() {
  return get("/complaints/");
}

export function createComplaint(data) {
  return post("/complaints/", data);
}
export async function getComplaintMapMarkers() {
  try {
    const r = await get("/complaints/map-markers");
    return r.markers || [];
  } catch (err) {
    if (err.status !== 404) throw err;
    // Older backend: fall back to the full complaint list.
    const rows = await getComplaints();
    return (Array.isArray(rows) ? rows : []).filter(
      (c) => c.latitude && c.longitude);
  }
}
export function getMyComplaints() {
  return get("/complaints/mine");
}

export function updateComplaintStatus(id, status, statusNote) {
  return patch(`/complaints/${id}/status`, { status, status_note: statusNote || null });
}

export function toggleComplaintSupport(id) {
  return post(`/complaints/${id}/support`, {});
}
