import axios from "axios";

/**
 * Shared Axios instance.
 *
 * In development the Vite dev-server proxies /api → http://localhost:8000,
 * so requests are same-origin and CORS is not involved.
 *
 * In production (or any environment where VITE_API_URL is set) the absolute
 * URL is used instead.
 */
const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? "",
});

// Attach JWT from localStorage on every request if present.
client.interceptors.request.use((config) => {
  const token = localStorage.getItem("voltwise_token");
  if (token) {
    config.headers = config.headers ?? {};
    config.headers["Authorization"] = `Bearer ${token}`;
  }
  return config;
});

export default client;
