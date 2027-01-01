export function getStoredToken() {
  if (typeof window === "undefined") return "";
  return localStorage.getItem("token") || "";
}

function clearAuthStorage() {
  if (typeof window === "undefined") return;
  localStorage.removeItem("token");
  localStorage.removeItem("usn");
  localStorage.removeItem("name");
  localStorage.removeItem("role");
  localStorage.removeItem("plan");
  localStorage.removeItem("profileimg");
}

let refreshInFlight = null;

export function getAuthRequestHeaders() {
  if (typeof window === "undefined") return { "X-Device-Type": "web", "X-Client-Type": "web" };
  let deviceId = localStorage.getItem("learnix_device_id");
  if (!deviceId) {
    deviceId = window.crypto?.randomUUID ? window.crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    localStorage.setItem("learnix_device_id", deviceId);
  }
  return { "X-Device-Id": deviceId, "X-Device-Type": "web", "X-Client-Type": "web" };
}


async function refreshAccessToken(rejectedToken) {
  if (refreshInFlight) return refreshInFlight;
  const renew = async () => {
    const currentToken = getStoredToken();
    if (currentToken !== rejectedToken) return currentToken || null;
    const response = await fetch("/api/auth/refresh", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json", ...getAuthRequestHeaders() }, body: "{}" });
    const data = await response.json().catch(() => ({}));
    if (response.status === 401) return null;
    if (!response.ok || !data?.token) throw new Error("Session refresh is temporarily unavailable");
    localStorage.setItem("token", data.token);
    return data.token;
  };
  const locks = window.navigator.locks;
  refreshInFlight = (locks ? locks.request("learnix-auth-refresh", renew) : renew())
    .finally(() => { refreshInFlight = null; });
  return refreshInFlight;
}

export async function restoreResourceSession() {
  const token = getStoredToken();
  return Boolean(token && await refreshAccessToken(token));
}

function syncAuthStorageFromUser(user, token = "") {
  if (typeof window === "undefined") return;
  if (!user || !user.usn) {
    clearAuthStorage();
    return;
  }

  if (token) {
    localStorage.setItem("token", token);
  }

  localStorage.setItem("usn", String(user.usn || "").toUpperCase());
  localStorage.setItem("name", String(user.name || ""));
  localStorage.setItem("role", String(user.role || "user"));
  localStorage.setItem("plan", String(user.plan || "basic"));
  localStorage.setItem("profileimg", String(user.profileimg || ""));

  window.dispatchEvent(
    new window.CustomEvent("learnix:auth-synced", {
      detail: {
        user: {
          usn: String(user.usn || "").toUpperCase(),
          name: String(user.name || ""),
          profileimg: String(user.profileimg || ""),
          role: String(user.role || "user"),
          plan: String(user.plan || "basic"),
        },
      },
    })
  );
}

export async function verifyTokenAndSyncAuth({ redirectOnFailure = false, background = false } = {}) {
  if (typeof window === "undefined") return null;

  if (background && /^\/(login|materials)(\/|$)/.test(window.location.pathname)) return null;

  let token = getStoredToken();
  if (!token) return null;

  try {
    let response = await fetch("/api/auth/verify-token", {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        ...getAuthRequestHeaders(),
      },
    });

    let data = await response.json().catch(() => ({}));

    if (response.status === 401) {
      const renewedToken = await refreshAccessToken(token);
      if (renewedToken) {
        token = renewedToken;
        response = await fetch("/api/auth/verify-token", { method: "GET", headers: { Authorization: `Bearer ${renewedToken}` } });
        data = await response.json().catch(() => ({}));
      }
    }

    if (!response.ok || !data?.user) {
      if (response.status === 401) {
        signOutFromBrowser("Your session was revoked or expired. Please sign in again.");
        return null;
      }
      if (redirectOnFailure && window.location.pathname !== "/login") {
        window.location.href = "/login";
      }
      return null;
    }

    syncAuthStorageFromUser(data.user, token);
    return data.user;
  } catch {
    return null;
  }
}

export function syncAuthStateFromLoginResponse(payload) {
  if (typeof window === "undefined") return;
  const token = String(payload?.token || "").trim();
  const user = payload?.user || null;
  syncAuthStorageFromUser(user, token);
}

export function signOutFromBrowser(reason = "Session expired. Please login again.") {
  if (typeof window === "undefined") return;

  const token = getStoredToken();
  const logoutRequest = fetch("/api/auth/logout", { method: "POST", credentials: "same-origin", headers: token ? { Authorization: `Bearer ${token}` } : {} }).catch(() => null);
  clearAuthStorage();

  window.dispatchEvent(
    new window.CustomEvent("learnix:auth-expired", { detail: { reason } })
  );

  if (window.location.pathname !== "/login") logoutRequest.finally(() => { window.location.href = "/login"; });
}

export async function authFetch(input, init = {}) {
  const headers = new window.Headers(init.headers || {});
  for (const [key, value] of Object.entries(getAuthRequestHeaders())) if (!headers.has(key)) headers.set(key, value);
  const token = getStoredToken();

  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let response = await fetch(input, { ...init, headers, credentials: init.credentials || "same-origin" });
  if (response.status === 401 && token) {
    let renewedToken = null;
    try { renewedToken = await refreshAccessToken(token); } catch { return response; }
    if (renewedToken) {
      headers.set("Authorization", `Bearer ${renewedToken}`);
      response = await fetch(input, { ...init, headers, credentials: init.credentials || "same-origin" });
    } else {
      signOutFromBrowser("Your session was revoked or expired. Please sign in again.");
    }
  }
  return response;
}
