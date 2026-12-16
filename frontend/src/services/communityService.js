import { get, post, patch } from "./api";

export function getCommunityPosts() {
  return get("/community/posts");
}

export function createCommunityPost(data) {
  return post("/community/posts", data);
}

export function getCommunityTasks() {
  return get("/community/tasks");
}

export function createCommunityTask(data) {
  return post("/community/tasks", data);
}

export function updateCommunityTask(id, data) {
  return patch(`/community/tasks/${id}`, data);
}
