# Approval request — Paperclip (GRA-4)

Prepared: 2026-12-13 — agent 3bdca0da (CTO)
Branch: `gra/4-contact-page` (rebased, HEAD `7de2970`, on top of GRA-3)
Target: `main` (current SHA `1180cc3`)

## Issue
GRA-4: update Contact page headline and copy per issue spec

## Changed
- `contact.html` hero only (3 lines): tag `Contact Us` → `Contact`; H1 → "Tell us what is not working."; intro copy → free 30-minute call / reply within one working day / no pitch, no pressure.

## Rebase note (important)
The original GRA-4 commit (`c57a3e8`) was based on pre-GRA-29 `contact.html`. A naive checkout would have **reverted GRA-29 security hardening** (SRI `integrity`/`crossorigin` on CDN links, cookie-banner markup). Instead, only the 3-line hero copy change was re-applied onto the current hardened file. Diff vs main is exactly `contact.html | 6 +++---`.

## Local verification
- `npm test`: 8/8 passed (9 pages, 15 sitemap URLs) on the rebased branch.

## Recommended action
Merge `gra/4-contact-page` into `main` (`--no-ff`) after board approval — ideally immediately after GRA-3, since this branch stacks on it. Then delete the branch.

## Risks / notes
- No form, EmailJS, or cookie-consent changes. Copy-only.

## CLI equivalent (per docs/GIT-WORKFLOW.md)
```bash
paperclipai approval create \
  -C <companyId> \
  --type request_board_approval \
  --requested-by-agent-id 3bdca0da-fdcd-4908-82ac-f8e83603e308 \
  --issue-ids GRA-4 \
  --payload '{"title":"GRA-4: approve Contact hero copy","branch":"gra/4-contact-page","commit":"7de2970","summary":"Contact hero headline/copy only; stacks on GRA-3","recommendedAction":"Merge branch into main after GRA-3","risks":[]}'
```
