/**
 * Moves existing accounts onto the phone-and-password door.
 *
 * The spec that introduced that door assumed a wipe: the accounts were test
 * data, and writing code to cope with a half-migrated user is a cost worth
 * refusing. The wipe was the right call for the state it described and the
 * wrong one for the state the project is actually in — every profile already
 * carries the E164 number its new address derives from, and there are listings
 * keyed on uids a wipe would orphan.
 *
 * So this is not the migration the spec refused. There is no dual-auth period
 * and no client code that knows anything happened: every account moves in one
 * run, against an app nobody is using, and the uid — which is what profiles,
 * properties and phoneIndex entries are all keyed on — never changes. What
 * changes is the address Firebase stores, and a password appearing where there
 * was none.
 *
 *   npm run migrate              → lists what it would change, changes nothing
 *   npm run migrate -- --confirm → does it, and prints the passwords
 *
 * Run by a person, once. Afterwards each account signs in with its number and
 * the temporary password below, and changes it from the profile screen.
 */
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { adminApp, closeAdminApp, cleanupCredentials, liveProjectId } from './adminApp';
import { phoneToLoginEmail, formatE164ForDisplay, toE164 } from '../api/_lib/phone';

const CONFIRMED = process.argv.includes('--confirm');

/**
 * A password somebody can read down a phone without spelling it: no l/1/O/0,
 * two short groups, because that is how it gets said out loud. It has to
 * survive one call — the owner replaces it from their profile.
 */
function tempPassword(): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  const bytes = new Uint8Array(8);
  for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  const chars = Array.from(bytes, b => alphabet[b % alphabet.length]);
  return `keja-${chars.slice(0, 4).join('')}-${chars.slice(4).join('')}`;
}

interface Move {
  uid: string;
  name: string;
  role: string;
  phone: string;
  from: string;
  to: string;
  password: string;
}

async function main() {
  const app = adminApp();
  const auth = getAuth(app);
  const db = getFirestore(app);

  const profiles = await db.collection('users').get();

  const moves: Move[] = [];
  const skipped: string[] = [];

  for (const doc of profiles.docs) {
    const p = doc.data() as { name?: string; role?: string; phone?: string };
    const e164 = p.phone ? toE164(p.phone) : null;
    const to = e164 ? phoneToLoginEmail(e164) : null;

    /*
     * A profile with no usable number cannot be moved: the address is derived
     * from the number, so there is nothing to derive. Reported rather than
     * guessed at — an account nobody can sign into is a decision for a person.
     */
    if (!e164 || !to) {
      skipped.push(`${doc.id} (${p.name ?? 'unnamed'}): phone is ${p.phone ?? 'missing'}`);
      continue;
    }

    const rec = await auth.getUser(doc.id).catch(() => null);
    if (!rec) {
      skipped.push(`${doc.id} (${p.name ?? 'unnamed'}): profile has no Auth account`);
      continue;
    }

    moves.push({
      uid: doc.id,
      name: p.name ?? 'unnamed',
      role: p.role ?? '—',
      phone: e164,
      from: rec.email ?? rec.phoneNumber ?? 'none',
      to,
      password: tempPassword(),
    });
  }

  console.log(`\nProject: ${liveProjectId()}\n`);
  console.log(`  ${moves.length} accounts to move, ${skipped.length} skipped\n`);

  for (const m of moves) {
    console.log(`  ${formatE164ForDisplay(m.phone)}  ${m.role.padEnd(10)} ${m.name}`);
    console.log(`      ${m.from}  →  ${m.to}`);
  }

  if (skipped.length) {
    console.log('\n  Skipped — these accounts cannot sign in afterwards:');
    for (const s of skipped) console.log(`    ${s}`);
  }

  if (!CONFIRMED) {
    console.log('\nNothing has been changed. To go ahead:\n');
    console.log('  npm run migrate -- --confirm\n');
    console.log('Passwords are generated at that point, not now, and printed once.\n');
    await closeAdminApp(app);
    return;
  }

  console.log('');
  for (const m of moves) {
    /*
     * Address and password in one call, so an interruption cannot leave an
     * account holding its new address with no password — which is an account
     * that has stopped being signable-in by either door.
     *
     * phoneNumber is cleared in the same breath. Nothing reads it any more,
     * and leaving it would let a getUserByPhoneNumber lookup somewhere work by
     * accident against migrated accounts and fail against every account
     * created afterwards.
     */
    await auth.updateUser(m.uid, {
      email: m.to,
      emailVerified: false,
      password: m.password,
      phoneNumber: null,
    });

    // Their old session was minted against the old address. Ending it means
    // the next sign-in goes through the new door like everybody else's.
    await auth.revokeRefreshTokens(m.uid);

    console.log(`  ✓ ${formatE164ForDisplay(m.phone).padEnd(18)} ${m.password}   (${m.role} — ${m.name})`);
  }

  console.log('\nDone. Every account above signs in with its phone number and the');
  console.log('password beside it. Tell people theirs, and ask them to change it');
  console.log('from their profile screen.\n');
  console.log('The admin role is unchanged, so there is nothing to re-promote.\n');

  await closeAdminApp(app);
}

main()
  .catch(err => {
    console.error('\nMigration failed:', err?.message ?? err, '\n');
    process.exitCode = 1;
  })
  .finally(cleanupCredentials);
