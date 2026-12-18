export const ANNOUNCEMENT_END_DATE = new Date("2026-08-02T23:59:59");
export const ANNOUNCEMENT_STORAGE_KEY = "rezlens_announcement_dismissed";

export function isPastEndDate(): boolean {
  return new Date() >= ANNOUNCEMENT_END_DATE;
}

export function isDismissed(): boolean {
  if (typeof window === "undefined") return true;
  return localStorage.getItem(ANNOUNCEMENT_STORAGE_KEY) === "true";
}

export function dismissAnnouncement(): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(ANNOUNCEMENT_STORAGE_KEY, "true");
}
