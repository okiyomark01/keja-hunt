/**
 * The Admin SDK, and who is allowed to reach it.
 *
 * Three things this product needs cannot be done from a browser: setting
 * somebody else's password, changing the number an account signs in under, and
 * generating a reset link for an address Firebase will not mail on its own.
 * All three need a service account, which cannot ship to a client.
 *
 * The spec that preceded this concluded there was no third path — a backend
 * meant Cloud Functions, and Functions mean Blaze, which is the bill this whole
 * design exists to avoid. That reasoning was right about Functions and wrong
 * about backends: the app already deploys to Vercel, whose serverless functions
 * are free on the plan it is on. This is that path.
 */
import { getApps, initializeApp, cert, type App } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';

/**
 * The service account, as JSON in one environment variable.
 *
 * A file would be simpler to read and impossible to ship: there is nowhere on
 * a serverless filesystem to put a secret. Vercel injects it as a string, so
 * it is parsed once per cold start.
 */
function credentials(): ReturnType<typeof cert> {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) {
    throw new Error(
      'FIREBASE_SERVICE_ACCOUNT is not set. The admin API cannot start without it.'
    );
  }

  let parsed: { project_id?: string; client_email?: string; private_key?: string };
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('FIREBASE_SERVICE_ACCOUNT is not valid JSON.');
  }

  if (!parsed.project_id || !parsed.client_email || !parsed.private_key) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT is missing project_id, client_email or private_key.');
  }

  /*
   * Vercel's environment variables cannot hold a real newline, so the key is
   * stored with the escape sequence and has to be turned back. Left alone the
   * SDK fails with "error:1E08010C:DECODER routines::unsupported", which says
   * nothing about the cause.
   */
  return cert({
    projectId: parsed.project_id,
    clientEmail: parsed.client_email,
    privateKey: parsed.private_key.replace(/\\n/g, '\n'),
  });
}

/**
 * One app per warm instance. initializeApp throws on a second call, and a
 * serverless function is re-entered far more often than it is cold-started.
 */
function app(): App {
  return getApps()[0] ?? initializeApp({ credential: credentials() });
}

export const adminAuth = (): Auth => getAuth(app());
export const adminDb = (): Firestore => getFirestore(app());

/** An error carrying the status the handler should return. */
export class HttpError extends Error {
  constructor(readonly status: number, message: string, readonly code?: string) {
    super(message);
  }
}

/**
 * Establishes that the caller is a signed-in admin, from the token alone.
 *
 * Two separate checks, and both are load-bearing. verifyIdToken proves who the
 * caller is; the Firestore read proves what they are. The role is never taken
 * from the request — a client that could name its own role would make the whole
 * rules model decorative, and the same reasoning is why users/{uid} forbids
 * self-assigning 'admin'.
 *
 * checkRevoked is on: a suspended admin's tab may still hold a valid-looking
 * token for up to an hour, and this is the one place that can refuse it.
 */
export async function requireAdmin(req: { headers: Record<string, unknown> }): Promise<string> {
  const header = String(req.headers.authorization ?? '');
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) throw new HttpError(401, 'Sign in first.', 'auth/no-token');

  /*
   * Building the SDK is its own step, separate from verifying the token.
   *
   * They were one try block, and that made a missing or malformed service
   * account indistinguishable from a stale token: a deployment fault reported
   * as "your session has expired" sends everybody looking at the wrong thing.
   * A caller cannot fix our configuration, so it is a 500 and says so.
   */
  let auth: Auth;
  try {
    auth = adminAuth();
  } catch (err) {
    console.error('[keja-hunt] admin credentials unusable:', err);
    throw new HttpError(
      500, 'This is not configured on the server yet.', 'api/no-credentials'
    );
  }

  let uid: string;
  try {
    ({ uid } = await auth.verifyIdToken(token, true));
  } catch (err) {
    /*
     * Logged, because the message the caller gets is deliberately vague and
     * without this the server log would be vague too — leaving nobody able to
     * tell an expired token from a revoked one from a project mismatch.
     */
    console.error('[keja-hunt] token rejected:', (err as { code?: string })?.code ?? err);
    throw new HttpError(401, 'Your session has expired. Sign in again.', 'auth/bad-token');
  }

  const snap = await adminDb().doc(`users/${uid}`).get();
  const profile = snap.data();
  if (!snap.exists || profile?.role !== 'admin') {
    throw new HttpError(403, 'You do not have permission to do that.', 'permission-denied');
  }
  if (profile?.status === 'suspended') {
    throw new HttpError(403, 'This account is suspended.', 'permission-denied');
  }

  return uid;
}

/** Body parsing that does not assume the client sent what it promised. */
export function readBody(req: { body?: unknown }): Record<string, unknown> {
  const { body } = req;
  if (typeof body === 'string') {
    try { return JSON.parse(body) as Record<string, unknown>; } catch { return {}; }
  }
  return (body && typeof body === 'object') ? body as Record<string, unknown> : {};
}
