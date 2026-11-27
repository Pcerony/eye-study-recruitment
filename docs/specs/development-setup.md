# Development Setup

- Install pinned dependencies with `npm ci`; run `npm test` and `npm run build`.
- Authenticate the Convex CLI on this workstation. Link only the existing test project:
  `npx convex dev --once --configure existing --team wang-ping-cheng --project eye-study-recruitment --dev-deployment cloud`.
- Set `VITE_CONVEX_URL` in the local frontend environment to the linked development URL. Run `npm run dev`.
- For the researcher page, register an OpenID Connect public SPA client with Authorization Code + PKCE and redirect URI ending in `/researcher.html`. Configure the authority and client ID as `VITE_RESEARCHER_OIDC_ISSUER` and `VITE_RESEARCHER_OIDC_CLIENT_ID` locally, and `RESEARCHER_OIDC_ISSUER` and `RESEARCHER_OIDC_CLIENT_ID` on the development backend. Set `RESEARCHER_TOKEN_IDS` on the development backend to a JSON array of trusted Convex token identifiers (issuer and subject), and configure `RATE_LIMIT_SALT` with a deployment-specific secret.
- Use synthetic contacts only. Do not publicly publish or collect real student contacts until the institution approves the storage region and handling of contact information. No Supabase resources are used.
