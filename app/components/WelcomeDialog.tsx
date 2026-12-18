import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react";
import { Info } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "~/components/ui/dialog";
import { Button } from "~/components/ui/button";
import { Checkbox } from "~/components/ui/checkbox";
import { dismissAnnouncement, isDismissed, isPastEndDate } from "~/lib/announcement";

type AnnouncementContextType = {
  openAnnouncement: () => void;
};

const AnnouncementContext = createContext<AnnouncementContextType>({
  openAnnouncement: () => {},
});

export function useAnnouncement() {
  return useContext(AnnouncementContext);
}

export function AnnouncementProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);

  const openAnnouncement = useCallback(() => setOpen(true), []);

  const [dontShowAgain, setDontShowAgain] = useState(false);

  useEffect(() => {
    if (!isPastEndDate() && !isDismissed()) {
      const timer = setTimeout(() => setOpen(true), 500);
      return () => clearTimeout(timer);
    }
  }, []);

  const handleGotIt = () => {
    if (dontShowAgain) {
      dismissAnnouncement();
    }
    setOpen(false);
  };

  const shouldRender = !isPastEndDate();

  return (
    <AnnouncementContext.Provider value={{ openAnnouncement }}>
      {children}
      {shouldRender && (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="sm:max-w-md" showCloseButton={false}>
            <div className="flex flex-col items-center gap-4 py-2">
              <div className="flex size-12 items-center justify-center rounded-full bg-indigo-500/10">
                <Info className="size-6 text-indigo-500" />
              </div>
              <DialogHeader className="text-center">
                <DialogTitle className="text-xl text-center">
                  Ad-supported Free Plan Coming Soon
                </DialogTitle>
                <DialogDescription className="text-base leading-relaxed text-center max-w-sm mx-auto">
                  Enjoy the current ad-free experience while it lasts. In the coming weeks, Google AdSense will be enabled for free users to help us keep RezLens free and continue improving the platform.
                </DialogDescription>
              </DialogHeader>
            </div>

            <div className="text-sm text-center text-gray-500 dark:text-gray-400">
              Thank you for supporting RezLens!
            </div>

            <div className="flex items-center gap-2 justify-center">
              <Checkbox
                id="dont-show-again"
                checked={dontShowAgain}
                onCheckedChange={(checked) => setDontShowAgain(checked === true)}
              />
              <label
                htmlFor="dont-show-again"
                className="text-sm text-gray-500 dark:text-gray-400 cursor-pointer select-none"
              >
                Don't show again
              </label>
            </div>

            <Button onClick={handleGotIt} className="w-full">
              Got it
            </Button>
          </DialogContent>
        </Dialog>
      )}
    </AnnouncementContext.Provider>
  );
}
