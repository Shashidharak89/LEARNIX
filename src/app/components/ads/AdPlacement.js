import { resolveAdUnit } from "@/lib/adsense-policy.mjs";
import AdSenseUnit from "./AdSenseUnit";
import "./AdPlacement.css";

export default function AdPlacement({ path }) {
  const unit = resolveAdUnit(path, {
    enabled: process.env.ADSENSE_MANUAL_ADS_ENABLED,
    slotIds: {
      home: process.env.ADSENSE_HOME_SLOT,
      article: process.env.ADSENSE_ARTICLE_SLOT,
    },
    cmpId: process.env.ADSENSE_CMP_ID,
    cmpScript: process.env.ADSENSE_CMP_SCRIPT_URL,
  });

  return unit ? <AdSenseUnit key={path} path={path} {...unit} /> : null;
}
