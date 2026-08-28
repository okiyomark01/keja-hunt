/**
 * Storage rules.
 *
 * These matter more than they look. Storage rules cannot read Firestore, so
 * they cannot check who manages a building — the only things standing between
 * the bucket and the open internet are "are you signed in", "is it really an
 * image", and "how big is it". Each is tested here, because each is the whole
 * of some protection.
 *
 * The avatar path is stricter: it is scoped to the owner's own uid, so one
 * person cannot overwrite another's photo.
 */
import { describe, it, beforeAll, afterAll, beforeEach, expect } from 'vitest';
import { assertFails, assertSucceeds, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { makeTestEnv, TENANT, CARETAKER } from './helpers';

let env: RulesTestEnvironment;

beforeAll(async () => { env = await makeTestEnv(); });
afterAll(async () => { await env.cleanup(); });
beforeEach(async () => { await env.clearStorage(); });

const as = (uid: string) => env.authenticatedContext(uid).storage();
const anon = () => env.unauthenticatedContext().storage();

/** A real PNG, so the contentType check is exercised against actual bytes. */
const png = () => new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
  0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
]);
const IMG = { contentType: 'image/png' };
const bytes = (mb: number) => new Uint8Array(Math.round(mb * 1024 * 1024));

describe('avatars', () => {
  it('lets a user upload their own photo', async () => {
    await assertSucceeds(uploadBytes(ref(as(TENANT), `avatars/${TENANT}/me.png`), png(), IMG));
  });

  it('refuses uploading over somebody else’s avatar', async () => {
    await assertFails(uploadBytes(ref(as(TENANT), `avatars/${CARETAKER}/me.png`), png(), IMG));
  });

  it('refuses an anonymous avatar upload', async () => {
    await assertFails(uploadBytes(ref(anon(), `avatars/${TENANT}/me.png`), png(), IMG));
  });

  it('refuses a non-image', async () => {
    await assertFails(uploadBytes(
      ref(as(TENANT), `avatars/${TENANT}/resume.pdf`), png(), { contentType: 'application/pdf' }));
  });

  it('refuses an avatar over the 2 MB cap', async () => {
    await assertFails(uploadBytes(ref(as(TENANT), `avatars/${TENANT}/huge.png`), bytes(2.5), IMG));
  });

  it('lets anyone read an avatar — listing cards are public', async () => {
    await env.withSecurityRulesDisabled(async ctx => {
      await uploadBytes(ref(ctx.storage(), `avatars/${TENANT}/me.png`), png(), IMG);
    });
    await assertSucceeds(getDownloadURL(ref(anon(), `avatars/${TENANT}/me.png`)));
  });
});

describe('unit media', () => {
  const path = 'units/bld-1/unit-1/images/kitchen.png';

  it('lets a signed-in user upload a unit photo', async () => {
    await assertSucceeds(uploadBytes(ref(as(CARETAKER), path), png(), IMG));
  });

  it('refuses an anonymous upload', async () => {
    await assertFails(uploadBytes(ref(anon(), path), png(), IMG));
  });

  it('refuses a non-image on the images path', async () => {
    await assertFails(uploadBytes(
      ref(as(CARETAKER), path), png(), { contentType: 'text/plain' }));
  });

  it('refuses a photo over the 5 MB cap', async () => {
    await assertFails(uploadBytes(ref(as(CARETAKER), path), bytes(6), IMG));
  });

  it('lets anyone read unit media — listings are public', async () => {
    await env.withSecurityRulesDisabled(async ctx => {
      await uploadBytes(ref(ctx.storage(), path), png(), IMG);
    });
    await assertSucceeds(getDownloadURL(ref(anon(), path)));
  });
});

describe('unit walkthrough video', () => {
  const path = 'units/bld-1/unit-1/video/tour.mp4';
  const VID = { contentType: 'video/mp4' };

  it('lets a signed-in user upload a walkthrough', async () => {
    await assertSucceeds(uploadBytes(ref(as(CARETAKER), path), png(), VID));
  });

  it('refuses an image on the video path', async () => {
    await assertFails(uploadBytes(ref(as(CARETAKER), path), png(), IMG));
  });

  it('refuses a video over the 60 MB cap', async () => {
    await assertFails(uploadBytes(ref(as(CARETAKER), path), bytes(61), VID));
  });

  it('refuses an anonymous upload', async () => {
    await assertFails(uploadBytes(ref(anon(), path), png(), VID));
  });
});

describe('building photos', () => {
  it('lets a signed-in user upload a building photo', async () => {
    await assertSucceeds(uploadBytes(
      ref(as(CARETAKER), 'properties/bld-1/exterior.png'), png(), IMG));
  });

  it('refuses an anonymous upload', async () => {
    await assertFails(uploadBytes(ref(anon(), 'properties/bld-1/exterior.png'), png(), IMG));
  });
});
