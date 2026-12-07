const SUPPORTED = ["ja", "zh", "en"];
const STORAGE_KEY = "eye_study_lang";

export function detectLang() {
  const fromUrl = new URLSearchParams(location.search).get("lang");
  if (SUPPORTED.includes(fromUrl)) return fromUrl;

  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (SUPPORTED.includes(saved)) return saved;
  } catch { /* ignore storage errors */ }

  const candidates = navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const raw of candidates) {
    const code = String(raw || "").toLowerCase();
    if (code.startsWith("zh")) return "zh";
    if (code.startsWith("ja")) return "ja";
    if (code.startsWith("en")) return "en";
  }
  return "ja";
}

export function saveLang(lang) {
  if (!SUPPORTED.includes(lang)) return;
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch { /* ignore storage errors */ }
}
