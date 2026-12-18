const CONSENT_KEY = "rezlens_cookie_consent";
const CONSENT_EVENT = "rezlens-consent-change";
const MODE_SESSION_KEY = "rezlens_consent_mode";
const CMP_MANAGED_SESSION_KEY = "rezlens_cmp_managed";
const GA4_DISABLE_FLAG = "ga-disable-G-98Y0KXVERP";

export { CONSENT_KEY, CONSENT_EVENT };

export const CONSENT_MODE_EVENT = "rezlens-consent-mode";

export type ConsentPrefs = {
  analytics: boolean;
  advertising: boolean;
};

export type ConsentMode = "ours" | "theirs" | "pending";

const DENIED_PURPOSES = {
  ad_storage: "denied",
  ad_user_data: "denied",
  ad_personalization: "denied",
  analytics_storage: "denied",
  functionality_storage: "granted",
  personalization_storage: "denied",
  security_storage: "granted",
};

function purposesFromPrefs(prefs: ConsentPrefs) {
  const ads = prefs.advertising ? "granted" : "denied";
  return {
    ad_storage: ads,
    ad_user_data: ads,
    ad_personalization: ads,
    analytics_storage: prefs.analytics ? "granted" : "denied",
    functionality_storage: "granted",
    personalization_storage: ads,
    security_storage: "granted",
  };
}

function gtag(
  command: string,
  subcommand: string,
  params: Record<string, string | number>,
) {
  const win = window as any;
  win.dataLayer = win.dataLayer || [];
  win.dataLayer.push(arguments);
}

function setAnalyticsGate(analyticsGranted: boolean) {
  const win = window as any;
  win[GA4_DISABLE_FLAG] = !analyticsGranted;
}

export function pushConsentDefault() {
  const win = window as any;
  win.dataLayer = win.dataLayer || [];
  if (win.__rezlensConsentDefaultPushed) return;
  win.__rezlensConsentDefaultPushed = true;
  gtag("consent", "default", { ...DENIED_PURPOSES, wait_for_update: 500 });
  setAnalyticsGate(readConsent()?.analytics === true);
}

export function pushConsentUpdate(prefs: ConsentPrefs) {
  gtag("consent", "update", purposesFromPrefs(prefs));
  setAnalyticsGate(prefs.analytics);
}

export function readConsent(): ConsentPrefs | null {
  try {
    const raw = localStorage.getItem(CONSENT_KEY);
    if (!raw) return null;
    if (raw === "accepted") return { analytics: true, advertising: true };
    if (raw === "rejected") return { analytics: false, advertising: false };
    const parsed = JSON.parse(raw) as Partial<ConsentPrefs>;
    return {
      analytics: parsed.analytics === true,
      advertising: parsed.advertising === true,
    };
  } catch {
    return null;
  }
}

export function writeConsent(
  prefs: ConsentPrefs,
  options: { push?: boolean } = {},
) {
  const { push = true } = options;
  try {
    localStorage.setItem(CONSENT_KEY, JSON.stringify(prefs));
  } catch {
    // storage unavailable; in-memory listeners still update this tab
  }
  if (push) pushConsentUpdate(prefs);
  window.dispatchEvent(new Event(CONSENT_EVENT));
}

export function hasAnalyticsConsent(): boolean {
  return readConsent()?.analytics === true;
}

export function setConsentMode(mode: Exclude<ConsentMode, "pending">) {
  try {
    sessionStorage.setItem(MODE_SESSION_KEY, mode);
    if (mode === "theirs") {
      sessionStorage.setItem(CMP_MANAGED_SESSION_KEY, "1");
    }
  } catch {
    // session storage unavailable; event below still informs this tab
  }
  window.dispatchEvent(new CustomEvent(CONSENT_MODE_EVENT, { detail: mode }));
}

export function getConsentMode(): ConsentMode {
  try {
    const stored = sessionStorage.getItem(MODE_SESSION_KEY);
    if (stored === "ours" || stored === "theirs") return stored;
  } catch {
    // ignore
  }
  return "pending";
}

export function isCmpManaged(): boolean {
  try {
    return sessionStorage.getItem(CMP_MANAGED_SESSION_KEY) === "1";
  } catch {
    return false;
  }
}
