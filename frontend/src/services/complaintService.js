

import { get, post, patch } from "./api";

export function getComplaints() {
  return get("/complaints/");
}

export function createComplaint(data) {
  return post("/complaints/", data);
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
