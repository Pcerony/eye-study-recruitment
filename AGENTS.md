# Agent Risk Control Contract — `eye-study-recruitment`

This repository powers three independent user-facing pages on `https://eye-study-recruitment.heisei.space/`:
- `index.html` (`src/student.js`) — participant recruitment & booking
- `survey.html` (`src/survey.js`) — post-experiment survey
- `researcher.html` (`src/researcher.js`) — authenticated researcher admin dashboard

## Mandatory Production Guardrails

1. **NEVER ship a bundle built with the dev Convex URL (`quiet-yak-901.convex.cloud`).**
   - Production Convex deployment is `https://resolute-wolf-425.convex.cloud`.
   - Always build for production using:
     ```bash
     npm run build:prod
     ```
     This explicitly sets `VITE_CONVEX_URL=https://resolute-wolf-425.convex.cloud` and runs `npm run verify:prod` (which fails closed if any dev URL leaks into `dist/assets/*.js`).
2. **Isolate single-feature edits.**
   - Editing survey copy/examples (`survey.html`, `src/survey.js`, `public/`) must NEVER touch `convex/auth*`, `src/researcher.js`, `src/student.js`, or `.env*`.
3. **Preserve `CNAME` and `.nojekyll` on `origin/pages`.**
   - When publishing `dist/` to the `pages` branch, never delete `CNAME` (`eye-study-recruitment.heisei.space`) or `.nojekyll`.
4. **Verify live production after every publish.**
   - Confirm `https://eye-study-recruitment.heisei.space/researcher.html` and `survey.html` serve the newly built JS hashes and point to `resolute-wolf-425.convex.cloud`.
5. **Never commit `.env*` files or secrets.**
