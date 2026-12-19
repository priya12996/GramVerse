import { get } from "./api";

export function getSummary() {
  return get("/analytics/summary");
}
export function getRiskOverview() {
  return get("/analytics/risk-overview");
}
