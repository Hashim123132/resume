import { hasAnalyticsConsent } from "~/lib/consent";

type AnalyticsValue = string | number | boolean;
type AnalyticsParams = Record<string, AnalyticsValue | undefined>;

export function trackEvent(name: string, params?: AnalyticsParams): void {
  if (typeof window === "undefined" || !hasAnalyticsConsent()) return;

  const win = window as any;
  win.dataLayer = win.dataLayer || [];

  const payload: Record<string, AnalyticsValue> = { event: name };
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined) payload[key] = value;
    }
  }

  win.dataLayer.push(payload);
}
