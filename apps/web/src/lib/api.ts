export const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');
export const SHOW_DEMO_SAMPLES =
  import.meta.env.VITE_ENABLE_DEMO === 'true' ||
  (import.meta.env.DEV && import.meta.env.VITE_ENABLE_DEMO !== 'false');

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

let accessToken: string | null = null;
export function setAccessToken(token: string | null) {
  accessToken = token;
}
export function getAccessToken() {
  return accessToken;
}

async function tryRefresh(): Promise<string | null> {
  try {
    const res = await fetch(`${API_BASE}/api/v1/auth/refresh`, { method: 'POST', credentials: 'include' });
    if (!res.ok) return null;
    const json = await res.json();
    const t = json?.data?.accessToken as string | undefined;
    if (t) {
      accessToken = t;
      return t;
    }
    return null;
  } catch {
    return null;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  retry = true
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);

  const res = await fetch(`${API_BASE}/api/v1${path}`, { ...options, headers, credentials: 'include' });
  if (res.status === 401 && retry && !path.startsWith('/auth/login')) {
    const next = await tryRefresh();
    if (next) return apiRequest<T>(path, options, false);
  }
  if (res.status === 204) return undefined as T;

  const text = await res.text();
  const parsed = text ? JSON.parse(text) : {};
  if (!res.ok) {
    throw new ApiError(
      res.status,
      parsed?.error?.code ?? 'REQUEST_FAILED',
      parsed?.error?.message ?? `Request failed (${res.status})`
    );
  }
  return parsed.data as T;
}

export function formatPhp(val: number | string): string {
  const n = Number(val);
  if (Number.isNaN(n)) return '₱0.00';
  return `₱${n.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatModus(code: string, lang: 'fil' | 'en'): string {
  const map: Record<string, { fil: string; en: string }> = {
    ONLINE_SELLING_NON_DELIVERY: {
      fil: 'Online Selling — Hindi Nagpadala / Nag-block',
      en: 'Online Selling Non-Delivery',
    },
    FAKE_PAYMENT_RECEIPT: {
      fil: 'Pekeng Payment Screenshot (GCash/Maya)',
      en: 'Fake Payment Receipt',
    },
    DELIVERY_RIDER_SWITCH: {
      fil: 'Delivery Rider / Middleman Fakebooking Scam',
      en: 'Delivery Rider / Middleman Scam',
    },
    HIJACKED_PAGE_IMPERSONATION: {
      fil: 'Pekeng / Na-hack na Shop Page',
      en: 'Hijacked / Impersonated Page',
    },
    TASK_OR_INVESTMENT_SCAM: {
      fil: 'Task / Pekeng Investment Scam',
      en: 'Task or Investment Scam',
    },
    OTHER_DIGITAL_FRAUD: {
      fil: 'Ibang Digital Fraud',
      en: 'Other Digital Fraud',
    },
  };
  return map[code]?.[lang] ?? code.replace(/_/g, ' ');
}
