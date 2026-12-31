export const ADSENSE_PUBLISHER = "ca-pub-6122578326084125";

// Add a path only after reviewing the published article. A category or new slug
// does not inherit eligibility from the article route.
const placements = new Map([
  ["/", "home"],
  ["/articles/java-equals-hashcode", "article"],
  ["/articles/dsa-bfs-shortest-path", "article"],
  ["/articles/dbms-left-join-count", "article"],
]);

export function adPlacementForPath(path) {
  return placements.get(path) ?? null;
}

export function resolveAdUnit(path, { enabled, slotIds, cmpId, cmpScript }) {
  const placement = adPlacementForPath(path);
  const slot = placement && slotIds[placement];
  if (enabled !== "true" || !slot || !/^[0-9]{10}$/.test(slot) || !/^[1-9][0-9]*$/.test(cmpId || "")) {
    return null;
  }
  const certifiedCmpId = Number(cmpId);
  if (!Number.isSafeInteger(certifiedCmpId)) return null;
  if (!cmpScript) return { slot, certifiedCmpId };

  try {
    const url = new URL(cmpScript);
    if (url.protocol === "https:" && !url.username && !url.password) {
      return { slot, certifiedCmpId, cmpScript: url.href };
    }
  } catch {
    return null;
  }
  return null;
}

const GOOGLE_VENDOR_ID = 755;

export function hasAdConsent(data, success, certifiedCmpId) {
  if (success !== true || data?.gdprApplies !== true || data.cmpStatus !== "loaded" || data.cmpId !== certifiedCmpId ||
      !["tcloaded", "useractioncomplete"].includes(data.eventStatus) ||
      typeof data.tcString !== "string" || !data.tcString ||
      data.vendor?.consents?.[GOOGLE_VENDOR_ID] !== true) return false;

  // Require explicit storage and personalization consent. Other regional
  // consent frameworks stay disabled until an integration is configured.
  if (![1, 3, 4].every((purpose) =>
    data.purpose?.consents?.[purpose] === true &&
    ![0, 2].includes(data.publisher?.restrictions?.[purpose]?.[GOOGLE_VENDOR_ID])
  )) return false;

  // Google's remaining advertising purposes may use consent or legitimate
  // interest, subject to the CMP's vendor-level signal and publisher restrictions.
  return [2, 7, 9, 10].every((purpose) => {
    const restriction = data.publisher?.restrictions?.[purpose]?.[GOOGLE_VENDOR_ID];
    return (restriction !== 0 && restriction !== 2 && data.purpose?.consents?.[purpose] === true) ||
      (restriction !== 0 && restriction !== 1 && data.vendor?.legitimateInterests?.[GOOGLE_VENDOR_ID] === true &&
        data.purpose?.legitimateInterests?.[purpose] === true);
  });
}
