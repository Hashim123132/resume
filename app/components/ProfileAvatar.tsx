"use client";

import { useState } from "react";
import { cn } from "~/lib/utils";
import { getAvatarUrl, getInitials, type AvatarSource } from "~/lib/avatar";

interface ProfileAvatarProps {
  user: AvatarSource | null | undefined;
  size?: number;
  className?: string;
}

export default function ProfileAvatar({ user, size = 36, className }: ProfileAvatarProps) {
  const src = getAvatarUrl(user);
  const [erroredSrc, setErroredSrc] = useState<string | null>(null);
  const initials = getInitials(user);

  if (!src || src === erroredSrc) {
    return (
      <div
        aria-label="Profile avatar"
        className={cn(
          "flex shrink-0 items-center justify-center rounded-full bg-indigo-600 font-bold text-white select-none",
          className
        )}
        style={{ width: size, height: size, fontSize: Math.max(10, Math.round(size * 0.38)) }}
      >
        {initials}
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt="Profile"
      referrerPolicy="no-referrer"
      onError={() => setErroredSrc(src)}
      style={{ width: size, height: size, objectFit: "cover" }}
      className={cn("shrink-0 rounded-full", className)}
    />
  );
}
