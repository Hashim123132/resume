// ~/components/GridBackground.tsx
import type { ReactNode } from "react";

interface GridBackgroundProps {
  children: ReactNode;
}

export default function GridBackground({ children }: GridBackgroundProps) {
   return (
    <div className="relative w-full px-8 py-12">
      {/* Grid background (fills bigger area) */}
      <div className="absolute inset-0 bg-grid-pattern opacity-30 pointer-events-none" />

      {/* Actual content */}
      <div className="relative z-10 flex flex-col items-center text-center">
        {children}
      </div>
    </div>
  );
}
