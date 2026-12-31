"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { ADSENSE_PUBLISHER, adPlacementForPath, hasAdConsent } from "@/lib/adsense-policy.mjs";
import { initialDocumentPath, isolateAdDocument } from "./adDocument";

const scriptId = "learnix-adsense";

export default function AdSenseUnit({ path, slot, certifiedCmpId, cmpScript }) {
  const pathname = usePathname();
  const [consented, setConsented] = useState(false);
  const [failed, setFailed] = useState(false);
  const started = useRef(false);
  const unit = useRef(null);

  useEffect(() => {
    if (pathname !== path || !adPlacementForPath(pathname)) return;
    const documentPath = initialDocumentPath();
    if (!documentPath) return;
    if (documentPath !== path) {
      window.location.reload();
      return;
    }

    isolateAdDocument(path);
    if (cmpScript && !document.getElementById("learnix-ad-consent")) {
      const script = document.createElement("script");
      script.id = "learnix-ad-consent";
      script.async = true;
      script.src = cmpScript;
      document.head.appendChild(script);
    }

    let timer;
    let listenerId;
    let active = true;
    let api;

    function onConsent(data, success) {
      if (data?.listenerId !== undefined) {
        listenerId = data.listenerId;
        if (!active) {
          api("removeEventListener", 2, () => {}, listenerId);
          return;
        }
      }
      if (!active || window.location.pathname !== path) return;

      const allowed = hasAdConsent(data, success, certifiedCmpId);
      // Opening the preferences dialog is not itself a consent change.
      if (success && data?.eventStatus === "cmpuishown") return;
      if (!allowed && started.current) {
        document.documentElement.style.visibility = "hidden";
        window.location.reload();
        return;
      }
      setConsented(allowed);
    }

    function subscribe() {
      if (typeof window.__tcfapi !== "function") {
        timer = window.setTimeout(subscribe, 500);
        return;
      }
      api = window.__tcfapi;
      api("addEventListener", 2, onConsent);
    }

    subscribe();
    return () => {
      active = false;
      window.clearTimeout(timer);
      if (listenerId !== undefined) api("removeEventListener", 2, () => {}, listenerId);
    };
  }, [certifiedCmpId, cmpScript, path, pathname]);

  useEffect(() => {
    if (!consented || failed || !unit.current || started.current ||
        pathname !== path || window.location.pathname !== path || initialDocumentPath() !== path) return;

    started.current = true;
    const existing = document.getElementById(scriptId);
    const script = existing || document.createElement("script");
    const handleError = () => setFailed(true);
    script.addEventListener("error", handleError);
    if (!existing) {
      script.id = scriptId;
      script.async = true;
      script.crossOrigin = "anonymous";
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_PUBLISHER}`;
      document.head.appendChild(script);
    }
    try {
      window.adsbygoogle = window.adsbygoogle || [];
      window.adsbygoogle.push({});
    } catch {
      window.queueMicrotask(handleError);
    }
    return () => script.removeEventListener("error", handleError);
  }, [consented, failed, path, pathname]);

  if (!consented || failed || pathname !== path) return null;

  return (
    <aside className="learnix-ad-placement" aria-label="Advertisements">
      <div className="learnix-ad-label">Advertisements</div>
      <ins
        ref={unit}
        className="adsbygoogle"
        data-ad-client={ADSENSE_PUBLISHER}
        data-ad-slot={slot}
        data-ad-format="horizontal"
        data-full-width-responsive="false"
      />
    </aside>
  );
}
