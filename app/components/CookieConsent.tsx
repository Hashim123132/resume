import { useState, useEffect } from "react";
import { useTheme } from "next-themes";
import Link from "next/link";
import { Button } from "~/components/ui/button";
import {
  CONSENT_EVENT,
  CONSENT_MODE_EVENT,
  readConsent,
  writeConsent,
  getConsentMode,
  isCmpManaged,
  type ConsentPrefs,
} from "~/lib/consent";

export default function CookieConsent() {
  const { theme, systemTheme } = useTheme();
  const currentTheme = theme === "system" ? systemTheme : theme;
  const [visible, setVisible] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [decided, setDecided] = useState(false);
  const [prefs, setPrefs] = useState<ConsentPrefs>({
    analytics: false,
    advertising: false,
  });

  useEffect(() => {
    const evaluate = () => {
      const stored = readConsent();
      setDecided(stored !== null || isCmpManaged());
      setVisible(stored === null && getConsentMode() === "ours");
    };
    evaluate();

    const onMode = (e: Event) => {
      const mode = (e as CustomEvent).detail;
      if (mode === "theirs") setVisible(false);
      else evaluate();
    };
    window.addEventListener(CONSENT_EVENT, evaluate);
    window.addEventListener(CONSENT_MODE_EVENT, onMode);
    window.addEventListener("storage", evaluate);
    return () => {
      window.removeEventListener(CONSENT_EVENT, evaluate);
      window.removeEventListener(CONSENT_MODE_EVENT, onMode);
      window.removeEventListener("storage", evaluate);
    };
  }, []);

  const acceptAll = () => {
    writeConsent({ analytics: true, advertising: true });
    setVisible(false);
    setDecided(true);
  };

  const rejectAll = () => {
    writeConsent({ analytics: false, advertising: false });
    setVisible(false);
    setDecided(true);
  };

  const savePreferences = () => {
    writeConsent(prefs);
    setManageOpen(false);
    setVisible(false);
    setDecided(true);
  };

  const openPreferences = () => {
    if (isCmpManaged()) {
      const gf = (window as any).googlefc;
      if (gf && typeof gf.showRevocationMessage === "function") {
        gf.showRevocationMessage();
        return;
      }
    }
    const stored = readConsent() ?? { analytics: false, advertising: false };
    setPrefs(stored);
    setManageOpen(true);
    setVisible(true);
  };

  const dark = currentTheme === "dark";

  return (
    <>
      {visible && (
        <div
          className={`fixed bottom-0 left-0 right-0 z-50 p-4 border-t shadow-lg ${
            dark ? "bg-zinc-950 border-zinc-800" : "bg-white border-gray-200"
          }`}
        >
          <div className="max-w-7xl mx-auto flex flex-col gap-3">
            <p className="text-sm text-gray-600 dark:text-gray-300 text-center sm:text-left">
              We use cookies for analytics and advertising. You can accept or
              reject them, or manage your preferences.{" "}
              <Link
                href="/privacy-policy"
                className="underline hover:text-indigo-500"
              >
                Read our privacy policy
              </Link>
            </p>
            {manageOpen && (
              <div className="flex flex-col sm:flex-row gap-4 items-center justify-center sm:justify-start text-sm">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prefs.analytics}
                    onChange={(e) =>
                      setPrefs((p) => ({ ...p, analytics: e.target.checked }))
                    }
                  />
                  Analytics cookies
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prefs.advertising}
                    onChange={(e) =>
                      setPrefs((p) => ({ ...p, advertising: e.target.checked }))
                    }
                  />
                  Advertising cookies
                </label>
              </div>
            )}
            <div className="flex flex-wrap gap-3 justify-center sm:justify-end">
              {manageOpen ? (
                <>
                  <Button variant="outline" onClick={savePreferences}>
                    Save preferences
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => setManageOpen(false)}
                  >
                    Cancel
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    variant="outline"
                    onClick={() => setManageOpen(true)}
                  >
                    Manage preferences
                  </Button>
                  <Button variant="outline" onClick={rejectAll}>
                    Reject All
                  </Button>
                  <Button onClick={acceptAll}>Accept All</Button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {!visible && decided && (
        <button
          type="button"
          onClick={openPreferences}
          className={`fixed bottom-4 right-4 z-50 rounded-full border px-3 py-1.5 text-xs shadow-lg transition-opacity hover:opacity-90 ${
            dark
              ? "bg-zinc-900 border-zinc-800 text-gray-300"
              : "bg-white border-gray-200 text-gray-600"
          }`}
        >
          Cookie preferences
        </button>
      )}
    </>
  );
}
