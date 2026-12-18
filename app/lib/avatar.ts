export interface AvatarSource {
  name?: string | null;
  email?: string | null;
  user_metadata?: Record<string, unknown> | null;
  identities?: ({ identity_data?: Record<string, unknown> | null } | null)[] | null;
}

function firstNonEmptyString(...values: unknown[]): string | null {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

export function getAvatarUrl(user: AvatarSource | null | undefined): string | null {
  return (
    firstNonEmptyString(user?.user_metadata?.avatar_url, user?.user_metadata?.picture) ??
    firstNonEmptyString(
      user?.identities?.[0]?.identity_data?.avatar_url,
      user?.identities?.[0]?.identity_data?.picture
    )
  );
}

export function getDisplayName(user: AvatarSource | null | undefined): string {
  return (
    firstNonEmptyString(
      user?.user_metadata?.full_name,
      user?.user_metadata?.name,
      user?.identities?.[0]?.identity_data?.full_name,
      user?.identities?.[0]?.identity_data?.name,
      user?.name
    ) ??
    user?.email?.split("@")[0] ??
    ""
  );
}

export function getInitials(user: AvatarSource | null | undefined): string {
  const name = getDisplayName(user);
  if (!name) return "?";
  const parts = name.split(/[\s._@-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}
