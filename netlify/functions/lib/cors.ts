// Shared CORS handling for Netlify functions.
// Wildcard origins and default-on credentials are unsafe: the response
// Access-Control-Allow-Origin is only sent when the REQUEST Origin is on the
// trusted allowlist (ALLOWED_ORIGINS env, comma-separated; production site
// origins by default). Untrusted/absent origins get no ACAO header at all —
// same-origin and non-browser (native app, server-to-server) requests do not
// need it, and cross-origin requests from unknown sites are blocked by the
// browser. Vary: Origin is always set so caches never leak an ACAO value.
function trustedOrigins(): string[] {
  const configured = (process.env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
  const base = configured.length > 0 ? configured : ["https://rezlens.app", "https://www.rezlens.app"];
  if (process.env.NETLIFY_ENV !== "production" && process.env.NODE_ENV !== "production") {
    return [
      ...base,
      "http://localhost:3000",
      "http://localhost:8888",
      "http://127.0.0.1:3000",
      "http://127.0.0.1:8888",
      "capacitor://localhost",
      "exp://localhost:8081",
    ];
  }
  return base;
}

type OriginEvent = { headers?: Record<string, string | undefined> };

function requestOrigin(event?: OriginEvent): string | undefined {
  const h = event?.headers;
  return h?.origin ?? h?.Origin;
}

// Returns CORS response headers for this request. Credentials and the ACAO
// header are included only when the request Origin is trusted.
export function corsHeadersFor(event?: OriginEvent): Record<string, string> {
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
    "Vary": "Origin",
  };
  const origin = requestOrigin(event);
  if (origin && trustedOrigins().includes(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Credentials"] = "true";
  }
  return headers;
}

export async function handleOptions(event?: OriginEvent) {
  return {
    statusCode: 204,
    headers: corsHeadersFor(event),
    body: "",
  };
}
