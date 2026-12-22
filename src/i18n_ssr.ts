export type Lang = "en" | "zh";

export function resolveLang(req: Request): { lang: Lang; explicit: boolean } {
  try {
    const qp = new URL(req.url).searchParams.get("lang");
    if (qp === "zh" || qp === "en") return { lang: qp, explicit: true };
  } catch {}

  const cookie = req.headers.get("cookie") || "";
  const match = cookie.match(/(?:^|;\s*)aiptv_lang=(zh|en)(?:;|$)/);
  if (match) return { lang: match[1] as Lang, explicit: false };

  const accept = (req.headers.get("accept-language") || "").trim().toLowerCase();
  return { lang: accept.startsWith("zh") ? "zh" : "en", explicit: false };
}

export function buildLangCookie(lang: Lang, req: Request): string {
  let host = "";
  let secure = "";
  try {
    const u = new URL(req.url);
    host = u.hostname.toLowerCase();
    if (u.protocol === "https:") secure = "; Secure";
  } catch {}
  const dom = host.endsWith("aiptv.io") ? "; Domain=.aiptv.io" : "";
  return `aiptv_lang=${lang}; Path=/${dom}; Max-Age=31536000; SameSite=Lax${secure}`;
}

export function safeJson(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export function renderLangToggleButton(lang: Lang): string {
  const next: Lang = lang === "zh" ? "en" : "zh";
  const label = lang === "zh" ? "EN" : "中文";
  const title = lang === "zh" ? "Switch to English" : "切换为中文";
  return `<button id="aiptv-lang-btn" type="button" class="lang-btn" onclick="window.__AIPTV_SET_LANG__('${next}')" title="${title}">${label}</button>`;
}

export function renderSsrLangRuntime(lang: Lang, clientCopy: unknown): string {
  return `<script>
(function () {
  var CURRENT_LANG = ${safeJson(lang)};
  window.__AIPTV_LANG__ = CURRENT_LANG;
  window.__T__ = ${safeJson(clientCopy)};
  window.__AIPTV_GET_LANG__ = function () { return CURRENT_LANG; };
  window.__AIPTV_SET_LANG__ = function (next) {
    if (next !== "zh" && next !== "en") return;
    try { localStorage.setItem("aiptv_lang", next); } catch (e) {}
    try {
      var host = location.hostname || "";
      var dom = host.endsWith("aiptv.io") ? "; domain=.aiptv.io" : "";
      document.cookie = "aiptv_lang=" + next + "; path=/" + dom + "; max-age=31536000; SameSite=Lax" + (location.protocol === "https:" ? "; Secure" : "");
    } catch (e) {}
    try {
      var u = new URL(location.href);
      if (u.searchParams.has("lang")) {
        u.searchParams.delete("lang");
        location.replace(u.toString());
        return;
      }
    } catch (e) {}
    location.reload();
  };
})();
</script>`;
}
