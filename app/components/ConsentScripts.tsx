"use client";

import { useEffect, useState } from "react";
import {
  CONSENT_EVENT,
  CONSENT_KEY,
  readConsent,
  writeConsent,
  pushConsentDefault,
  pushConsentUpdate,
  setConsentMode,
  type ConsentPrefs,
} from "~/lib/consent";

const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID || "GTM-MK43WMF2";
const GOOGLEFC_WAIT_MS = 5000;

const GRANTED = 1;
const DENIED = 2;
const NOT_APPLICABLE = 3;
const NOT_CONFIGURED = 4;

type GoogleFcConsentModeValues = {
  adStoragePurposeConsentStatus: number;
  adUserDataPurposeConsentStatus: number;
  adPersonalizationPurposeConsentStatus: number;
  analyticsStoragePurposeConsentStatus: number;
};

export default function ConsentScripts() {
  const [analyticsGranted, setAnalyticsGranted] = useState(false);

  useEffect(() => {
    pushConsentDefault();
  }, []);

  useEffect(() => {
    const win = window as any;
    let cancelled = false;
    let resolved = false;

    const syncFromLocal = () => {
      setAnalyticsGranted(readConsent()?.analytics === true);
    };
    syncFromLocal();

    // Returning visitors: their stored decision must be re-applied as a
    // consent update on every page load, after the default and before GTM
    // loads — otherwise GTM would run against denied defaults all session.
    const storedPrefs = readConsent();
    if (storedPrefs) pushConsentUpdate(storedPrefs);

    const resolve = (mode: "ours" | "theirs", prefs: ConsentPrefs | null) => {
      if (cancelled || resolved) return;
      resolved = true;
      setConsentMode(mode);
      if (mode === "theirs" && prefs) {
        if (!readConsent()) writeConsent(prefs, { push: false });
        setAnalyticsGranted(prefs.analytics);
      }
    };

    const mirrorDecision = (values: GoogleFcConsentModeValues) => {
      const prefs: ConsentPrefs = {
        analytics: values.analyticsStoragePurposeConsentStatus === GRANTED,
        advertising:
          values.adStoragePurposeConsentStatus === GRANTED ||
          values.adUserDataPurposeConsentStatus === GRANTED ||
          values.adPersonalizationPurposeConsentStatus === GRANTED,
      };
      // The CMP decision is authoritative wherever regulations apply.
      // Persist without pushing (the CMP already pushed its own update),
      // then re-push so a late-loaded GTM sees the final state in its
      // dataLayer backlog.
      writeConsent(prefs, { push: false });
      pushConsentUpdate(prefs);
      setAnalyticsGranted(prefs.analytics);
    };

    const registerCmpListener = () => {
      const gf = win.googlefc;
      if (!gf || !gf.callbackQueue || typeof gf.getGoogleConsentModeValues !== "function") {
        return false;
      }
      try {
        gf.callbackQueue.push({
          CONSENT_MODE_DATA_READY: () => {
            if (cancelled) return;
            const values: GoogleFcConsentModeValues = gf.getGoogleConsentModeValues();
            const statuses = [
              values.adStoragePurposeConsentStatus,
              values.adUserDataPurposeConsentStatus,
              values.adPersonalizationPurposeConsentStatus,
              values.analyticsStoragePurposeConsentStatus,
            ];
            const decidedAny = statuses.some((s) => s === GRANTED || s === DENIED);
            if (decidedAny) {
              mirrorDecision(values);
              resolved = true;
              // A real CMP decision always takes over, even if our fallback
              // banner already resolved "ours" (late-loading CMP case).
              setConsentMode("theirs");
              return;
            }
            if (statuses.every((s) => s === NOT_APPLICABLE || s === NOT_CONFIGURED)) {
              resolve("ours", null);
            }
          },
        });
        return true;
      } catch {
        return false;
      }
    };

    let registered = registerCmpListener();

    let attempts = 0;
    const poll = window.setInterval(() => {
      if (cancelled) {
        window.clearInterval(poll);
        return;
      }
      attempts += 1;
      // Keep trying to register even after "ours" resolved — a CMP that
      // appears late (slow ad script) must still be able to take over.
      if (!registered) registered = registerCmpListener();
      if (!resolved && !win.googlefc && attempts * 250 >= GOOGLEFC_WAIT_MS) {
        resolve("ours", null);
      }
      if (attempts * 250 >= GOOGLEFC_WAIT_MS * 12) {
        window.clearInterval(poll);
      }
    }, 250);

    const onConsentChange = () => syncFromLocal();
    const onStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === CONSENT_KEY) {
        syncFromLocal();
        // Cross-tab: propagate the other tab's decision to consent mode.
        const prefs = readConsent();
        if (prefs) pushConsentUpdate(prefs);
      }
    };
    window.addEventListener(CONSENT_EVENT, onConsentChange);
    window.addEventListener("storage", onStorage);

    return () => {
      cancelled = true;
      window.clearInterval(poll);
      window.removeEventListener(CONSENT_EVENT, onConsentChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  useEffect(() => {
    if (!analyticsGranted) return;
    const win = window as any;
    if (document.getElementById("gtm-script")) return;
    win.dataLayer = win.dataLayer || [];
    win.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
    const script = document.createElement("script");
    script.id = "gtm-script";
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`;
    document.head.appendChild(script);
  }, [analyticsGranted]);

  return null;
}
