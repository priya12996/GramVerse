import { get, post, del } from "./api";
export const getAnnouncements = () => get("/announcements/");
export const createAnnouncement = (data) => post("/announcements/", data);
export const deleteAnnouncement = (id) => del(`/announcements/${id}`);
