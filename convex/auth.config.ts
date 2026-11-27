import type { AuthConfig } from "convex/server";

const domain = process.env.RESEARCHER_OIDC_ISSUER;
const applicationID = process.env.RESEARCHER_OIDC_CLIENT_ID;
export default {
  providers: domain && domain !== "disabled" && applicationID ? [{ domain, applicationID }] : [],
} satisfies AuthConfig;
