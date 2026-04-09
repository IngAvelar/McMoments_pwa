import { MONTHS_SHORT } from "./constants";

export function toYMD(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function getInitials(name) {
  return name.split(" ").filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase();
}
export function formatMins(secs) {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}
export function formatDate(ymd) {
  const [, m, d] = ymd.split("-").map(Number);
  return `${d} ${MONTHS_SHORT[m - 1]}`;
}
