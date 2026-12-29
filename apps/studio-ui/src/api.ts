import { EASYOBS_META } from "@kawsar/shared";

export function getActiveUrlToken(): string {
  const params = new URLSearchParams(window.location.search);
  return params.get("token")?.trim() ?? "";
}

export async function apiFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const token = getActiveUrlToken();
  const headers = new Headers(init.headers);
  if (token) {
    headers.set(EASYOBS_META.authHeader, token);
  }
  return fetch(input, { ...init, headers });
}
