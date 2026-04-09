export function getSession() {
  return JSON.parse(localStorage.getItem("mcmoments_session") || "null");
}
export function setSession(s) {
  localStorage.setItem("mcmoments_session", JSON.stringify(s));
}
export function clearSession() {
  localStorage.removeItem("mcmoments_session");
}
