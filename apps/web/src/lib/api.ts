const apiBase = import.meta.env.VITE_API_BASE_URL ?? "/api/v1";

export function getApiUrl(path: string): string {
  return `${apiBase}${path.startsWith("/") ? path : `/${path}`}`;
}

export async function requestApi<T>(path: string, init: RequestInit = {}): Promise<T> {
  const isFormData = typeof FormData !== "undefined" && init.body instanceof FormData;
  const response = await fetch(`${apiBase}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      ...(init.body && !isFormData ? { "Content-Type": "application/json" } : {}),
      ...init.headers,
    },
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { message?: string | string[] } | null;
    const message = Array.isArray(body?.message) ? body.message[0] : body?.message;
    throw Object.assign(new Error(message ?? `Request failed (${response.status}).`), { status: response.status });
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}
