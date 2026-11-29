"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  FiAlertCircle,
  FiArrowLeft,
  FiClock,
  FiGlobe,
  FiLogOut,
  FiMapPin,
  FiMonitor,
  FiRefreshCw,
  FiSettings,
  FiShield,
  FiSmartphone,
} from "react-icons/fi";
import { authFetch, signOutFromBrowser, verifyTokenAndSyncAuth } from "@/lib/clientAuth";
import ProfileImageEditor from "../profile/ProfileImageEditor";
import ChangeName from "../profile/ChangeName";
import ChangePassword from "../profile/ChangePassword";
import "../profile/styles/UserProfile.css";
import "./styles/Settings.css";

const DEFAULT_AVATAR = "https://res.cloudinary.com/dihocserl/image/upload/v1758109403/profile-blue-icon_w3vbnt.webp";

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

function deviceLabel(session) {
  const type = String(session.deviceType || "").toLowerCase();
  if (/mobile|android|ios|phone|tablet/.test(type) || /android|ios/i.test(session.os || "")) return "Mobile device";
  if (type === "web") return "Web browser";
  return type === "native" ? "Learnix app" : "Device";
}

export default function SettingsClient({ mode = "account" }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState(null);
  const [profileImage, setProfileImage] = useState(DEFAULT_AVATAR);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [sessions, setSessions] = useState([]);
  const [maxSessions, setMaxSessions] = useState(5);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [sessionsError, setSessionsError] = useState("");
  const [removingSession, setRemovingSession] = useState("");

  const loadSessions = useCallback(async () => {
    setLoadingSessions(true);
    setSessionsError("");
    try {
      const response = await authFetch("/api/auth/sessions", { cache: "no-store" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not load your login sessions.");
      setSessions(Array.isArray(data.sessions) ? data.sessions : []);
      setMaxSessions(Number(data.maxSessions) || 5);
    } catch (error) {
      setSessionsError(error.message || "Could not load your login sessions.");
    } finally {
      setLoadingSessions(false);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    const openLogin = () => {
      const returnPath = pathname || "/settings";
      router.replace(`/login?redirect=${encodeURIComponent(returnPath)}`);
    };

    if (!localStorage.getItem("token")) {
      openLogin();
      return () => { alive = false; };
    }

    verifyTokenAndSyncAuth({ redirectOnFailure: false }).then((signedInUser) => {
      if (!alive) return;
      if (!signedInUser) {
        openLogin();
        return;
      }
      setUser(signedInUser);
      setProfileImage(signedInUser.profileimg || DEFAULT_AVATAR);
      setCheckingAuth(false);
      if (mode === "login-info") void loadSessions();
    }).catch(() => {
      if (alive) openLogin();
    });

    return () => { alive = false; };
  }, [loadSessions, mode, pathname, router]);

  const handleRemoveSession = async (session) => {
    setRemovingSession(session.sessionId);
    setSessionsError("");
    try {
      const response = await authFetch(`/api/auth/sessions/${encodeURIComponent(session.sessionId)}`, { method: "DELETE" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not log out this device.");
      if (data.currentSession) {
        signOutFromBrowser("You signed out of this device.");
        return;
      }
      setSessions((current) => current.filter((item) => item.sessionId !== session.sessionId));
    } catch (error) {
      setSessionsError(error.message || "Could not log out this device.");
    } finally {
      setRemovingSession("");
    }
  };

  return (
    <main className="lx-settings-page">
      <div className="lx-settings-wrap">
        <Link href="/profile" className="lx-settings-back"><FiArrowLeft aria-hidden="true" /> Back to profile</Link>
        <header className="lx-settings-heading">
          <div className="lx-settings-heading-icon"><FiSettings aria-hidden="true" /></div>
          <div>
            <p className="lx-settings-eyebrow">Account</p>
            <h1>Settings</h1>
            <p className="lx-settings-description">Manage your profile and protect your Learnix account.</p>
          </div>
        </header>

        <nav className="lx-settings-tabs" aria-label="Settings sections">
          <Link href="/settings" className={mode === "account" ? "is-active" : ""} aria-current={mode === "account" ? "page" : undefined}>Account settings</Link>
          <Link href="/settings/login-info" className={mode === "login-info" ? "is-active" : ""} aria-current={mode === "login-info" ? "page" : undefined}>Login info</Link>
        </nav>

        {checkingAuth ? (
          <div className="lx-settings-skeleton" aria-label="Loading settings"><span /><span /><span /></div>
        ) : mode === "account" ? (
          <>
            <div className="lx-settings-section-heading">
              <h2>Profile and security</h2>
              <p>{user?.name || user?.usn ? `${user.name || ""}${user.usn ? ` · ${user.usn}` : ""}` : "Update your account details."}</p>
            </div>
            <div className="up-settings-grid lx-settings-account-grid">
              <ProfileImageEditor profileImage={profileImage} setProfileImage={setProfileImage} usn={user?.usn} />
              <ChangeName usn={user?.usn} />
              <ChangePassword usn={user?.usn} />
            </div>
            <Link href="/settings/login-info" className="lx-settings-security-link">
              <span className="lx-settings-security-icon"><FiShield aria-hidden="true" /></span>
              <span><strong>Review signed-in devices</strong><small>See recent login details and log out devices you no longer use.</small></span>
              <FiArrowLeft className="lx-settings-forward" aria-hidden="true" />
            </Link>
          </>
        ) : (
          <section className="lx-login-info-section">
            <div className="lx-settings-section-heading lx-login-info-title-row">
              <div><h2>Login info</h2><p>Devices with an active Learnix session.</p></div>
              <div className="lx-session-count">{sessions.length} of {maxSessions} devices</div>
            </div>

            <div className="lx-session-safety-note"><FiShield aria-hidden="true" /><span>Only sessions with a valid, active sign-in are shown. Logging out removes that session from your account.</span></div>

            {sessionsError && <div className="lx-settings-error" role="alert"><FiAlertCircle aria-hidden="true" />{sessionsError}</div>}

            {loadingSessions ? (
              <div className="lx-settings-skeleton" aria-label="Loading login information"><span /><span /><span /></div>
            ) : sessions.length === 0 ? (
              <div className="lx-session-empty"><FiMonitor aria-hidden="true" /><h3>No active device sessions</h3><p>Sign in again to create a device session for this account.</p></div>
            ) : (
              <div className="lx-session-list">
                {sessions.map((session) => {
                  const DeviceIcon = deviceLabel(session) === "Mobile device" ? FiSmartphone : FiMonitor;
                  return (
                    <article className="lx-session-card" key={session.sessionId}>
                      <div className="lx-session-card-top">
                        <div className="lx-session-device-icon"><DeviceIcon aria-hidden="true" /></div>
                        <div className="lx-session-device-title"><h3>{deviceLabel(session)}</h3><p>{[session.browser, session.os].filter((value) => value && value !== "unknown").join(" · ") || "Device details unavailable"}</p></div>
                        {session.isCurrent && <span className="lx-session-current">This device</span>}
                        <button type="button" className="lx-session-logout" onClick={() => handleRemoveSession(session)} disabled={removingSession === session.sessionId} aria-label={`Log out ${deviceLabel(session)}`}>
                          {removingSession === session.sessionId ? <FiRefreshCw className="is-spinning" aria-hidden="true" /> : <FiLogOut aria-hidden="true" />}
                          <span>{removingSession === session.sessionId ? "Logging out" : "Log out"}</span>
                        </button>
                      </div>
                      <div className="lx-session-details">
                        <div><FiClock aria-hidden="true" /><span><small>Last login</small><strong>{formatDate(session.loginAt)}</strong></span></div>
                        <div><FiClock aria-hidden="true" /><span><small>Last active</small><strong>{formatDate(session.lastActiveAt)}</strong></span></div>
                        <div><FiRefreshCw aria-hidden="true" /><span><small>Token renewed</small><strong>{formatDate(session.tokenGeneratedAt)}</strong></span></div>
                        <div><FiGlobe aria-hidden="true" /><span><small>IP address</small><strong>{session.ipAddress || "Unknown"}</strong></span></div>
                        <div><FiMapPin aria-hidden="true" /><span><small>Session expires</small><strong>{formatDate(session.expiresAt)}</strong></span></div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  );
}
