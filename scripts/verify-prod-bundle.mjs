import fs from "node:fs";
import path from "node:path";

const PROD_URL = "https://resolute-wolf-425.convex.cloud";
const FORBIDDEN_DEV_URLS = ["quiet-yak-901.convex.cloud"];
const REQUIRED_BUNDLES = ["student", "researcher", "survey"];

const assetsDir = path.resolve("dist/assets");
if (!fs.existsSync(assetsDir)) {
  console.error("FAIL: dist/assets does not exist. Run `npm run build:prod` first.");
  process.exit(1);
}

const jsFiles = fs.readdirSync(assetsDir).filter((f) => f.endsWith(".js"));
const foundProd = new Set();

for (const file of jsFiles) {
  const content = fs.readFileSync(path.join(assetsDir, file), "utf8");
  for (const devUrl of FORBIDDEN_DEV_URLS) {
    if (content.includes(devUrl)) {
      console.error(`FAIL: Forbidden DEV Convex URL (${devUrl}) detected in dist/assets/${file}!`);
      console.error("Refusing to ship a dev-connected bundle. Rebuild with `npm run build:prod`.");
      process.exit(1);
    }
  }
  if (content.includes(PROD_URL)) {
    for (const prefix of REQUIRED_BUNDLES) {
      if (file.startsWith(`${prefix}-`)) foundProd.add(prefix);
    }
  }
}

const missing = REQUIRED_BUNDLES.filter((name) => !foundProd.has(name));
if (missing.length > 0) {
  console.error(`FAIL: Missing production Convex URL (${PROD_URL}) in bundles: ${missing.join(", ")}`);
  process.exit(1);
}

console.log(`OK: All ${REQUIRED_BUNDLES.length} production bundles (${REQUIRED_BUNDLES.join(", ")}) verified -> ${PROD_URL} (0 dev URLs).`);
