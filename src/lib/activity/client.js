import { describeVisit } from "./routes.mjs";

let lastRequest = Promise.resolve();
let pending = 0;
const lastAcceptedAt = new Map();
const SAME_ROUTE_COOLDOWN_MS = 5 * 60 * 1000;

export function recordVisit(path) {
  const visit = describeVisit(path);
  if (!visit || pending >= 32) return;
  const token = localStorage.getItem("token");
  if (!token) return;
  const key = `${token}:${visit.pagePath}`;
  const now = Date.now();
  if (now - (lastAcceptedAt.get(key) || 0) < SAME_ROUTE_COOLDOWN_MS) return;

  // Keep rapid navigation in order even if session validation takes longer on the first visit.
  pending++;
  lastRequest = lastRequest.then(async () => {
    try {
      const currentToken = localStorage.getItem("token");
      if (!currentToken || currentToken !== token) return;
      const verifyResponse = await fetch("/api/auth/verify-token", {
        headers: { Authorization: "Bearer " + currentToken },
        cache: "no-store",
        signal: window.AbortSignal.timeout(5000),
      });
      if (!verifyResponse.ok) return;
      const activityResponse = await fetch("/api/user-activities", {
        method: "POST",
        headers: {
          ...(currentToken ? { Authorization: "Bearer " + currentToken } : {}),
          "X-Learnix-Page": path,
        },
        keepalive: true,
        cache: "no-store",
        signal: window.AbortSignal.timeout(5000),
      });
      if (activityResponse.ok) lastAcceptedAt.set(key, Date.now());
    } catch {
      // Navigation has already completed. A failed telemetry request is best effort.
    } finally {
      pending--;
    }
  });
}
