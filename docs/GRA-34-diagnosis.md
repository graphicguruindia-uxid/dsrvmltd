# GRA-34 diagnosis — Contact page form submission error

**Date:** 2026-12-13 · **Agent:** CTO (3bdca0da) · **Branch:** `gra/34-contact-form-fix` (`d772f51`)

## Verdict

**(b) Blocked on one account action + (a) code fix done.** The form code is not the
failure. The EmailJS-connected Gmail OAuth grant is dead; only the account owner
can reconnect it. Until then every submission returns HTTP 412 and the form
correctly shows its error panel (with working `mailto:`/phone fallbacks).

## Reproduction (Playwright, live + local-with-repo-CSP, 2026-12-13)

Valid submission (`#firstName…#gdprConsent` filled, `.submit-btn` clicked):

```
POST https://api.emailjs.com/api/v1.0/email/send  →  412
"Gmail_API: Invalid grant. Please reconnect your Gmail account"
→ #formError visible: "Technical detail: …Invalid grant…"
```

- SDK loads (`window.emailjs` = object), all 11 validated fields present.
- No field errors; validation passes. Request fires with correct payload.
- Identical result live (`dsrvmltd.co.uk`) and local with the repo `_headers`
  CSP applied. → **Code, CSP, SRI (send path) exonerated.**
- SRI hashes recomputed today for EmailJS SDK, Bootstrap CSS, FontAwesome CSS:
  all match the pinned values in `contact.html`.

## Root cause

EmailJS service `service_bv7g4ii` is connected to Gmail. Google has revoked /
expired that OAuth grant ("Invalid grant. Please reconnect your Gmail
account"). Common triggers: password change, 2FA/security settings change,
admin revocation, or Google's periodic re-auth for unused grants.

## Required board action (~2 minutes, account owner only)

1. Sign in at https://dashboard.emailjs.com
2. **Email Services → `service_bv7g4ii` → Reconnect** the Gmail account
   (re-authorise `info@dsrvmltd.co.uk`).
3. Verify **Email Templates → `template_lmk9hxf`**: To Email =
   `info@dsrvmltd.co.uk`, Reply-To = `{{reply_to}}` (see `js/contact.js` header).
4. Test: submit https://dsrvmltd.co.uk/contact.html once — expect
   "Message Received!" and the email in the inbox.

No code/config change is needed in the repo for this step. `publicKey`, IDs in
`js/contact.js` CONFIG are already correct (request reached EmailJS authenticated).

## Code fix shipped on this branch (found during diagnosis)

Bootstrap JS SRI was **wrong on all 6 pages** — the browser silently refused
`bootstrap.bundle.min.js` ("Failed to find a valid digest…"). Corrected to the
live-computed sha384 for `bootstrap@5.3.3`:

- `sha384-YvpcrYf0tY3lHB60NNkmXc4s9bIOgUxi8T/jzmDMFhJPFOso6R5DDyOJJ0S4KUAz` (old, wrong)
- `sha384-YvpcrYf0tY3lHB60NNkmXc5s9fDVZLESaAA55NDzOxhy9GkcIdslK1eN7N6jIeHz` (new)

Also added to `scripts/check-site.mjs` (TDD red→green):

- **contact form wiring check** — all field `name=`s, EmailJS SDK +
  `js/contact.js` includes, and `_headers` CSP `connect-src` allowing
  `api.emailjs.com`.
- **CDN SRI pin check** — every pinned CDN resource must match its known-good
  digest; any new/unmanaged `integrity=` fails the build.

`npm test`: **10/10** ✅. Browser re-test: Bootstrap JS loads (200, no SRI error).

## Notes / follow-ups

- Repro script (not committed): `%TEMP%\opencode\gra34-repro.mjs` — re-runnable
  against live/local after the reconnect to confirm end-to-end (200 + success panel).
- Consider a non-Gmail sending service (Outlook/Microsoft 365) to avoid repeat
  Google re-auth churn; decision for board.
- Enable EmailJS CAPTCHA / domain whitelist in dashboard (already documented in
  `docs/GRA-29-remediation-status.md` S-06) while reconnecting.
