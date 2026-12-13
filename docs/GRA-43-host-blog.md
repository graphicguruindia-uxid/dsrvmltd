# GRA-43 — Host the blog (notes for CMO / GRA-42)

**Branch:** `gra/43-host-blog` (not merged — board approval required, see GIT-WORKFLOW.md)
**Live target:** https://dsrvmltd.co.uk/blog/index.html (after merge to `main` → Cloudflare Pages deploy)

## What was done

- Blog files copied verbatim from `D:\Projects\blog\dsrvm` into this repo under `blog/`:
  - `blog/index.html`, `blog/posts/*.html` (5 posts), `blog/images/*` (logo + 5 banners)
  - Posts byte-identical to source (hash-checked). Internal relative links (`../index.html`, `posts/...`, `../images/...`) unchanged and valid under `/blog/`.
- "Blog" link added to the **Company** footer section on all 8 root pages (`/blog/index.html`).
- `sitemap.xml`: +6 URLs (blog index + 5 posts).
- `scripts/check-site.mjs`: checks blog index/posts exist, all local links inside `blog/` resolve, footer Blog link present on every page, sitemap contains the blog URLs.

## Publish format (for GRA-42 content)

To publish a new post: add `blog/posts/<slug>.html` + `blog/images/<slug>.png`, link it from `blog/index.html` (card + archive), add its URL to `sitemap.xml`, and add the slug to `BLOG_POSTS` in `scripts/check-site.mjs`. Run `npm test` before pushing. Blog pages use inline styles and no scripts, so they pass the site CSP as-is.

## Verification (local)

- `npm test` — 11/11 pass, exit 0 (8 pages, 20 sitemap URLs).
- Local preview: `/blog/index.html` 200, `/blog/posts/ai-auditing.html` 200, blog logo 200, footer Blog link present on home page.
- Live today: `https://dsrvmltd.co.uk/blog/index.html` → 404 (expected — branch not merged).

## Board action

Approve the `request_board_approval` linked to GRA-43, then squash-merge `gra/43-host-blog` → `main`. Deploy runs automatically via `.github/workflows/deploy-site.yml`. If the CI deploy job skips (no Cloudflare secrets), deploy manually: `npx wrangler pages deploy . --project-name dsrvm-site --branch main`.
