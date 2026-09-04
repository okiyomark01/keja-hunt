/**
 * A firebase-admin app authenticated as the person at the keyboard.
 *
 * Same approach promoteAdmin has used since it was written: borrow the refresh
 * token firebase-tools already stored, so an operator who has run
 * `firebase login` needs no service-account key on disk. Lifted out here
 * because the wipe and the password reset need exactly the same thing, and a
 * third and fourth copy of it would be three and four places to fix.
 */
import { readFileSync, writeFileSync, unlinkSync, mkdtempSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { initializeApp, deleteApp, applicationDefault, type App } from 'firebase-admin/app';

let adcPath: string | null = null;

function credentials() {
  const cfg = JSON.parse(
    readFileSync(join(homedir(), '.config/configstore/firebase-tools.json'), 'utf8')
  );
  const token = cfg?.tokens?.refresh_token;
  if (!token) throw new Error('Not logged in. Run: npx firebase login');

  // Written to a temporary file because applicationDefault() reads a path, not
  // a value. Mode 0600, and removed in the finally block below.
  adcPath = join(mkdtempSync(join(tmpdir(), 'keja-admin-')), 'adc.json');
  writeFileSync(adcPath, JSON.stringify({
    type: 'authorized_user',
    client_id: '563584335869-fgrhgmd47bqnekij5i8b5pr03ho849e6.apps.googleusercontent.com',
    client_secret: 'j9iVZfS8kkCEFUPaAeJV0sAi',
    refresh_token: token,
  }), { mode: 0o600 });
  process.env.GOOGLE_APPLICATION_CREDENTIALS = adcPath;
  return applicationDefault();
}

/** The live project, from .firebaserc — never a hard-coded id. */
export function liveProjectId(): string {
  const id = JSON.parse(readFileSync('.firebaserc', 'utf8'))?.projects?.default;
  if (!id) throw new Error('No default project in .firebaserc');
  return id;
}

export function adminApp(): App {
  return initializeApp({ projectId: liveProjectId(), credential: credentials() });
}

export async function closeAdminApp(app: App): Promise<void> {
  await deleteApp(app);
}

/** Removes the temporary credential file. Safe to call when there is none. */
export function cleanupCredentials(): void {
  if (adcPath) { try { unlinkSync(adcPath); } catch { /* already gone */ } }
  adcPath = null;
}
