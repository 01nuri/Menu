const getApiUrl = () => {
  if (process.env.NEXT_PUBLIC_API_URL) return process.env.NEXT_PUBLIC_API_URL;
  if (typeof window !== 'undefined') return '/api/v1';
  return 'https://api.midyevim.com/api/v1'; // Default backend SSR port
};
export const API_URL = getApiUrl();

let csrfToken: string | null = null;
let isRefreshing = false;
let refreshSubscribers: ((token: boolean) => void)[] = [];

const onRefreshed = (success: boolean) => {
  refreshSubscribers.forEach((cb) => cb(success));
  refreshSubscribers = [];
};

const addRefreshSubscriber = (cb: (success: boolean) => void) => {
  refreshSubscribers.push(cb);
};

export async function fetchCsrfToken() {
  if (csrfToken) return csrfToken;
  try {
    const res = await fetch(`${API_URL}/auth/csrf-token`, { credentials: 'include' });
    const data = await res.json();
    if (data.csrfToken) {
      csrfToken = data.csrfToken;
    }
    return csrfToken;
  } catch (error) {
    console.error('Failed to fetch CSRF token:', error);
    return null;
  }
}

export async function fetchApi<T = any>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const url = `${API_URL}${endpoint}`;

  // Always include cookies and disable cache for realtime apps
  options.credentials = 'include';
  options.cache = 'no-store';

  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  // Inject CSRF if needed for mutation
  if (options.method && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(options.method.toUpperCase())) {
    const token = await fetchCsrfToken();
    if (token) {
      headers.set('x-csrf-token', token);
    }
  }

  options.headers = headers;

  let response = await fetch(url, options);

  // Handle 401 Unauthorized with Refresh Token rotation
  if (response.status === 401 && endpoint !== '/auth/login' && endpoint !== '/auth/refresh') {
    if (!isRefreshing) {
      isRefreshing = true;
      try {
        const refreshRes = await fetch(`${API_URL}/auth/refresh`, { method: 'POST', credentials: 'include' });
        if (refreshRes.ok) {
          isRefreshing = false;
          onRefreshed(true);
          // Retry original request
          response = await fetch(url, options);
        } else {
          isRefreshing = false;
          onRefreshed(false);
          // Force logout logic or redirect could be triggered here via AuthContext
          throw new Error('Oturum süresi doldu. Lütfen tekrar giriş yapın.');
        }
      } catch (err) {
        isRefreshing = false;
        onRefreshed(false);
        throw err;
      }
    } else {
      // Wait for refresh to complete, then retry
      const success = await new Promise<boolean>((resolve) => addRefreshSubscriber(resolve));
      if (success) {
        response = await fetch(url, options);
      } else {
        throw new Error('Oturum süresi doldu.');
      }
    }
  }

  if (!response.ok) {
    const errorData = await response.json().catch(() => null) as { error?: { message?: string } | string } | null;
    const errorMessage = (typeof errorData?.error === 'object' && errorData.error?.message) || (typeof errorData?.error === 'string' ? errorData.error : null) || `API Error: ${response.statusText}`;
    throw new Error(errorMessage);
  }

  const json = await response.json();
  return json.success && json.data !== undefined ? json.data : json;
}

export const api = {
  get: <T = any>(endpoint: string, options?: RequestInit) => fetchApi<T>(endpoint, { ...options, method: 'GET' }),
  post: <T = any>(endpoint: string, data?: any, options?: RequestInit) => {
    const isFormData = data instanceof FormData;
    return fetchApi<T>(endpoint, {
      ...options,
      method: 'POST',
      body: isFormData ? data : JSON.stringify(data),
      headers: isFormData ? { ...options?.headers } : { ...options?.headers, 'Content-Type': 'application/json' }
    });
  },
  put: <T = any>(endpoint: string, data?: any, options?: RequestInit) => fetchApi<T>(endpoint, { ...options, method: 'PUT', body: JSON.stringify(data) }),
  patch: <T = any>(endpoint: string, data?: any, options?: RequestInit) => fetchApi<T>(endpoint, { ...options, method: 'PATCH', body: JSON.stringify(data) }),
  delete: <T = any>(endpoint: string, options?: RequestInit) => fetchApi<T>(endpoint, { ...options, method: 'DELETE' }),
};
