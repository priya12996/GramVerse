import { get, post, patch, del } from "./api";

// Important number directory + fasal calendar + marketplace + comments.
export function getDirectory() {
  return get("/directory/");
}

export function getCropCalendar(month) {
  return get(`/village-info/crop-calendar${month ? `?month=${month}` : ""}`);
}

export function getMarketplace(category, postType) {
  const q = new URLSearchParams();
  if (category) q.set("category", category);
  if (postType) q.set("post_type", postType);
  const s = q.toString();
  return get(`/marketplace/${s ? `?${s}` : ""}`);
}

export function createMarketplacePost(data) {
  return post("/marketplace/", data);
}

export function markMarketplaceSold(id) {
  return patch(`/marketplace/${id}/sold`, {});
}

export function deleteMarketplacePost(id) {
  return del(`/marketplace/${id}`);
}

export function getComplaintComments(complaintId) {
  return get(`/complaints/${complaintId}/comments`);
}

export function addComplaintComment(complaintId, body) {
  return post(`/complaints/${complaintId}/comments`, { body });
}
