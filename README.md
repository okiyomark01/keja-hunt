<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/93ed4bb4-4688-427c-8fe8-a53ac0ceb7cd

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Signing in

People sign in with a **Kenyan phone number and a password**.

Firebase has no phone-and-password provider, so the number is carried to the
email/password one through an address synthesised from it — `+254712345678`
becomes `254712345678@users.keja-hunt.app`. That derivation lives in
`shared/phone.ts` and is used by the browser, the API and the scripts alike. It
is never shown to anybody; a user who sees one is looking at a bug.

`LOGIN_EMAIL_DOMAIN` must never change once accounts exist. It is half of the
key Firebase stores them under, so editing it orphans every account at once.

### Forgotten passwords

Two routes, because not every tenant has an email address:

- **A contact email is saved** — "Forgot password?" on the login page emails a
  reset link to it. Requires `FIREBASE_SERVICE_ACCOUNT`, `RESEND_API_KEY` and
  `RESET_EMAIL_FROM` on the deployment; see `.env.example`.
- **No contact email** — an admin sets a temporary password from the Users tab
  and says it down the phone. `npm run reset-password -- <phone> <password>`
  does the same from a terminal, for when the admin is the one locked out.

Either way the user changes it afterwards from their profile screen.

### Changing a number

An admin operation, from the Users tab or not at all. The number is half of the
account's Firebase address, so moving it means moving the credential — the
server moves the address, the `phoneIndex` entry and the profile together.

## Deploying

The app is a Vite build; `api/` is a set of Vercel serverless functions. Both
deploy from the same push, and `firebase-admin` is a runtime dependency because
Vercel installs only `dependencies` into the function.

`.env` is gitignored, so set the `VITE_FIREBASE_*` variables in the Vercel
project or the production bundle ships with no Firebase config at all.

## Operator scripts

    npm run promote -- <phone> [role]     make an account an admin
    npm run grant -- <phone> <role>       approve a landlord or caretaker
    npm run reset-password -- <phone> <pw>  set a password from a terminal
    npm run wipe                          list every account; --confirm deletes
    npm run seed                          fill the emulator with a test cast

Each authenticates as whoever ran `firebase login`.
