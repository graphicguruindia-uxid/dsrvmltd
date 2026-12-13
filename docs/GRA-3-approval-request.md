# Approval request — Paperclip (GRA-3)

Prepared: 2026-12-13 — agent 3bdca0da (CTO)
Branch: `gra/3-about-page` (rebased, HEAD `e38b4af`)
Target: `main` (current SHA `1180cc3`)

## Issue
GRA-3: dedicated About page

## Changed (rebased onto current main; previously stale on `efe2dcc`)
- `about.html` (+191): dedicated About page, H1 "Built to close the gap between business and technology.", canonical/OG/Twitter/JSON-LD self-referential, nav + footer links wired.
- `sitemap.xml`: adds `about.html` (15 URLs, `lastmod` still 2026-11-16 strings from base — intentional, unchanged by rebase).
- Pricing CSS removed as stale dead code: `css/ai.css` (-92), `css/index.css` (-94), `css/pages.css` (-82), `css/base.css` (-21), `css/dsrvmltd-styles.css` (-16). No `pricing.html` exists on main, so these blocks were unreachable.
- `js/structured-data.js`: drops stale `FAQPage (pricing.html)` comment line only (no behaviour change).

## Local verification
- Rebased `f762bfc` + `c35bbc1` cleanly onto `1180cc3` (sitemap conflict resolved during rebase).
- `npm test`: 8/8 passed (9 pages now, 15 sitemap URLs).

## Recommended action
Merge `gra/3-about-page` into `main` (`--no-ff`) after board approval, then delete the branch.

## Risks / notes
- **Decision point for board:** the pricing-CSS deletions (~289 lines) ride along from the original GRA-3 commit. They are dead code today, but approving GRA-3 also approves their removal. If the board prefers a minimal About-only merge, say so and I'll split it out.
- `about.html` was authored pre-GRA-29; its head was checked — no plaintext credentials, valid JSON-LD (enforced by `npm test`).

## CLI equivalent (per docs/GIT-WORKFLOW.md)
```bash
paperclipai approval create \
  -C <companyId> \
  --type request_board_approval \
  --requested-by-agent-id 3bdca0da-fdcd-4908-82ac-f8e83603e308 \
  --issue-ids GRA-3 \
  --payload '{"title":"GRA-3: approve About page","branch":"gra/3-about-page","commit":"e38b4af","summary":"Dedicated about.html + sitemap; removes dead pricing CSS","recommendedAction":"Merge branch into main","risks":["Includes ~289 lines dead pricing-CSS removal"]}'
```
