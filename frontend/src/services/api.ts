import axios, { type InternalAxiosRequestConfig } from 'axios';

const UNSAFE_METHODS = new Set(['post', 'put', 'patch', 'delete']);

let cachedCsrfToken: string | null = null;
let csrfPromise: Promise<string | null> | null = null;

function readCookie(name: string): string | null {
  const prefix = `${name}=`;
  const parts = document.cookie.split(';');
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length));
    }
  }
  return null;
}

export const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

export function clearCachedCsrfToken(): void {
  cachedCsrfToken = null;
}

export async function ensureCsrfToken(forceRefresh = false): Promise<string | null> {
  if (!forceRefresh) {
    const cookieToken = readCookie('csrftoken');
    if (cookieToken) {
      cachedCsrfToken = cookieToken;
      return cookieToken;
    }
    if (cachedCsrfToken) {
      return cachedCsrfToken;
    }
  }

  if (!csrfPromise) {
    csrfPromise = axios
      .get<{ success: boolean; data: { csrfToken: string } }>('/api/auth/csrf/', {
        withCredentials: true,
      })
      .then((res) => {
        const token = readCookie('csrftoken') || res.data?.data?.csrfToken || null;
        cachedCsrfToken = token;
        return token;
      })
      .catch(() => null)
      .finally(() => {
        csrfPromise = null;
      });
  }

  return csrfPromise;
}

api.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  const method = (config.method || 'get').toLowerCase();
  if (UNSAFE_METHODS.has(method)) {
    const token = readCookie('csrftoken') || cachedCsrfToken || (await ensureCsrfToken());
    if (token) {
      config.headers.set('X-CSRFToken', token);
    }
  }
  return config;
});
