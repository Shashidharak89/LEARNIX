"use client";

import { useEffect } from "react";
import { verifyTokenAndSyncAuth } from "@/lib/clientAuth";

export default function AuthSessionMonitor() {
  useEffect(() => {
    let checking = false;
    const checkSession = async () => {
      if (checking || document.visibilityState === "hidden" || !localStorage.getItem("token")) return;
      checking = true;
      try { await verifyTokenAndSyncAuth({ redirectOnFailure: false }); }
      finally { checking = false; }
    };

    void checkSession();
    const intervalId = window.setInterval(checkSession, 60000);
    window.addEventListener("focus", checkSession);
    document.addEventListener("visibilitychange", checkSession);
    window.addEventListener("learnix:auth-synced", checkSession);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", checkSession);
      document.removeEventListener("visibilitychange", checkSession);
      window.removeEventListener("learnix:auth-synced", checkSession);
    };
  }, []);

  return null;
}
