const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "";
const DEV_TENANT_DOMAIN = import.meta.env.VITE_DEV_TENANT_DOMAIN ?? "";
const ACTIVE_DOMAIN_STORAGE_KEY = "semear_dev_tenant_domain";

export function getActiveTenantDomain(): string {
  if (typeof window !== "undefined") {
    const saved = window.localStorage.getItem(ACTIVE_DOMAIN_STORAGE_KEY);
    if (saved) return saved;
  }
  return DEV_TENANT_DOMAIN;
}

export function setActiveTenantDomain(domain: string): void {
  if (typeof window !== "undefined") {
    if (domain) {
      window.localStorage.setItem(ACTIVE_DOMAIN_STORAGE_KEY, domain);
    } else {
      window.localStorage.removeItem(ACTIVE_DOMAIN_STORAGE_KEY);
    }
  }
}

interface BackendErrorPayload {
  error?: {
    code?: string;
    message?: string;
    hint?: string;
  };
  detail?: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly hint?: string;

  constructor(status: number, code: string, message: string, hint?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.hint = hint;
  }
}

async function tryRefreshSession(): Promise<boolean> {
  const headers = new Headers();
  const activeDomain = getActiveTenantDomain();
  if (activeDomain) {
    headers.set("X-Tenant-Domain", activeDomain);
  }
  const resp = await fetch(`${API_BASE}/api/v1/auth/refresh`, {
    method: "POST",
    headers,
    credentials: "include",
  });
  return resp.ok;
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
  _retried = false
): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has("Content-Type") && !(init.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  const activeDomain = getActiveTenantDomain();
  if (activeDomain && !headers.has("X-Tenant-Domain")) {
    headers.set("X-Tenant-Domain", activeDomain);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
    credentials: "include",
  });

  if (
    response.status === 401 &&
    !_retried &&
    !path.startsWith("/api/v1/auth/google") &&
    !path.startsWith("/api/v1/auth/dev-google") &&
    !path.startsWith("/api/v1/auth/refresh")
  ) {
    const refreshed = await tryRefreshSession();
    if (refreshed) {
      return apiFetch<T>(path, init, true);
    }
  }

  if (!response.ok) {
    let code = `HTTP_${response.status}`;
    let message = `Erro na requisição (${response.status}).`;
    let hint: string | undefined;

    try {
      const payload = (await response.json()) as BackendErrorPayload;
      if (payload.error) {
        code = payload.error.code ?? code;
        message = payload.error.message ?? message;
        hint = payload.error.hint;
      } else if (typeof payload.detail === "string") {
        message = payload.detail;
      }
    } catch {
      // Non-JSON error response; keep default status message.
    }

    throw new ApiError(response.status, code, message, hint);
  }

  return (await response.json()) as T;
}
