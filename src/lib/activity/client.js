import { describeVisit } from "./routes.mjs";

let lastRequest = Promise.resolve();
let pending = 0;

export function recordVisit(path) {
  const token = localStorage.getItem("token");
  if (!token || !describeVisit(path) || pending >= 32) return;

  // Keep rapid navigation in order even if session validation takes longer on the first visit.
  pending++;
  lastRequest = lastRequest.then(async () => {
    try {
      if (localStorage.getItem("token") !== token) return;
      await fetch("/api/user-activities", {
        method: "POST",
        headers: { Authorization: "Bearer " + token, "X-Learnix-Page": path },
        keepalive: true,
        cache: "no-store",
        signal: window.AbortSignal.timeout(5000),
      });
    } catch {
      // Navigation has already completed. A failed telemetry request is best effort.
    } finally {
      pending--;
    }
  });
}
