/**
 * The browser half of the admin API.
 *
 * Three things this app needs cannot be done from a browser at all: setting
 * somebody else's password, changing the number an account signs in under, and
 * sending a reset link to an address Firebase does not hold. Each needs the
 * Admin SDK, which needs a service account, which cannot ship to a client.
 *
 * So they live in serverless functions under /api. Every call here is a fetch
 * to one of them; the functions verify the caller themselves and never trust a
 * role claimed by this file.
 */
import { getAuthOrThrow } from '../firebase/app';

interface ApiError extends Error { code?: string }

async function post<T>(path: string, body: unknown, withAuth: boolean): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };

  if (withAuth) {
    const user = getAuthOrThrow().currentUser;
    if (!user) throw new Error('Sign in first.');
    // Sent on every call rather than cached: the server verifies it, and a
    // token this client considers fresh may already have been revoked.
    headers.Authorization = `Bearer ${await user.getIdToken()}`;
  }

  const res = await fetch(path, { method: 'POST', headers, body: JSON.stringify(body) });

  let payload: { error?: string; code?: string } & Record<string, unknown> = {};
  try {
    payload = await res.json();
  } catch {
    // A non-JSON body means the function crashed or the route is missing.
    // Falling through to the status check gives a better message than a
    // parse error would.
  }

  if (!res.ok) {
    const err: ApiError = new Error(payload.error ?? `Request failed (${res.status})`);
    err.code = payload.code ?? `api/${res.status}`;
    throw err;
  }

  return payload as T;
}

/**
 * Asks for a reset link to be sent to the contact address on the profile.
 *
 * The response is deliberately the same whether or not the number has an
 * account, and whether or not that account has a contact address. Saying which
 * would turn this into the account-enumeration oracle the login form is
 * careful not to be — and Kenyan mobile numbers are nine digits behind two
 * known prefixes.
 */
export function requestPasswordReset(phone: string): Promise<{ ok: true }> {
  return post('/api/password-reset', { phone }, false);
}

/** Admin only. Sets a temporary password and reports it back to the admin. */
export function adminSetPassword(uid: string, password: string): Promise<{ ok: true }> {
  return post('/api/admin/set-password', { uid, password }, true);
}

/**
 * Admin only. Moves an account to a new number — the Firebase address, the
 * phoneIndex entry and the profile, or none of them.
 */
export function adminChangePhone(uid: string, phone: string): Promise<{ ok: true; phone: string }> {
  return post('/api/admin/change-phone', { uid, phone }, true);
}
