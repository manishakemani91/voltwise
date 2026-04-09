import { useState, useEffect } from "react";

type Status = "checking" | "ready" | "error";
const HEALTH_URL = `${import.meta.env.VITE_API_URL ?? ""}/healthcheck`;
/**
 * Polls GET /healthcheck until the backend responds with 200.
 * Returns 'checking' while waiting, 'ready' when up, 'error' after max retries.
 */
export function useBackendReady(maxRetries = 30, intervalMs = 2000): Status {
  const [status, setStatus] = useState<Status>("checking");

  useEffect(() => {
    let attempts = 0;
    let cancelled = false;

    async function check() {
      try {
        const res = await fetch(HEALTH_URL, { method: "GET" });
        if (!cancelled && res.ok) {
          setStatus("ready");
          return;
        }
      } catch {
        // backend not yet reachable — fall through to retry
      }

      if (cancelled) return;

      attempts++;
      if (attempts >= maxRetries) {
        setStatus("error");
      } else {
        setTimeout(check, intervalMs);
      }
    }

    check();
    return () => {
      cancelled = true;
    };
  }, [maxRetries, intervalMs]);

  return status;
}
