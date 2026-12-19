import { get, post, patch, del } from "./api";

// Panchayat admin panel: overview + notice publish/edit/delete,
// complaint status updates, local number add/edit/delete.
// Every backend route behind these is role-checked (panchayat/admin).
export const getAdminOverview = () => get("/admin/overview");
export const cleanupTestComplaints = () =>
  post("/admin/cleanup-test-complaints", {});
export const updateAnnouncement = (id, data) =>
  patch(`/announcements/${id}`, data);
export const updateDirectoryEntry = (id, data) =>
  patch(`/directory/${id}`, data);
export const deleteDirectoryEntry = (id) => del(`/directory/${id}`);
export const createDirectoryEntry = (data) => post("/directory/", data);
