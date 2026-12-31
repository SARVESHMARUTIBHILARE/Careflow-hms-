/**
 * Detects static GitHub Pages hosts where the Express /api/* backend does not exist.
 */
export function isStaticHost(): boolean {
  return typeof window !== 'undefined' && /\.github\.io$/i.test(window.location.hostname);
}

/**
 * Wraps fetch() so static GitHub Pages deployments do not issue doomed /api/* requests
 * that produce 404 console errors; callers fall back to bundled snapshot / localStorage.
 */
export async function apiFetch(input: string, init?: RequestInit): Promise<Response> {
  if (isStaticHost() && input.startsWith('/api/')) {
    throw new Error('Backend API is unavailable on static hosting');
  }
  return fetch(input, init);
}
