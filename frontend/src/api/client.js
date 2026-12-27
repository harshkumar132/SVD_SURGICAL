const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000/api";

function getHeaders(isAuth = false) {
  const headers = { "Content-Type": "application/json" };
  if (isAuth) {
    const token = localStorage.getItem("admin_token");
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export async function apiRequest(path, { method = "GET", body, auth = false } = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers: getHeaders(auth),
    body: body ? (typeof body === "string" ? body : JSON.stringify(body)) : undefined,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Request failed" }));
    const msg = Array.isArray(err.detail)
      ? err.detail.map((e) => e.msg || JSON.stringify(e)).join(", ")
      : err.detail || "Request failed";
    throw new Error(msg);
  }
  return res.json();
}