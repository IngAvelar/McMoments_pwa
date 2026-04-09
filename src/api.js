const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:" + (import.meta.env.BACKEND_PORT || 3000) + "/api";

export async function api(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({ message: "Error de red" }));
    throw new Error(data.message || "Error inesperado");
  }

  return response.json();
}

export { API_BASE };
