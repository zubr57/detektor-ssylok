/*
 * Детектор ссылок v2.0
 * Copyright (c) 2026 Зубрилин Станислав
 */

// Детектор ссылок v2 — фоновый скрипт
const RULES_KEY = "rules";

function normHost(h) {
  return String(h || "").toLowerCase().replace(/^www\./, "");
}

function parsePattern(text) {
  const s = String(text || "").trim().toLowerCase()
    .replace(/^https?:\/\//, "").replace(/\/+$/, "");
  if (!s) return null;
  const cut = s.indexOf("/");
  return {
    host: cut === -1 ? s : s.slice(0, cut),
    path: cut === -1 ? "" : s.slice(cut)
  };
}

function match(url, rule) {
  let u;
  try { u = new URL(url); } catch (e) { return null; }
  const host = normHost(u.hostname);
  const path = (u.pathname + u.search).toLowerCase();
  const type = rule.type || "site";
  const text = String(rule.text || "").trim().toLowerCase();

  if (type === "path") {
    // Шаблон — фрагмент пути, срабатывает на любом сайте
    const frag = text.startsWith("/") ? text : "/" + text;
    return path.includes(frag) ? "suspect" : null;
  }

  const p = parsePattern(text);
  if (!p || !p.host) return null;
  const hostOk = host === p.host || host.endsWith("." + p.host);
  if (!hostOk) return null;

  if (type === "site") return "danger"; // домен целиком
  // type === "url" — полная ссылка: домен плюс путь
  if (!p.path) return "danger";
  return (path.startsWith(p.path) || path.includes(p.path)) ? "danger" : null;
}

async function loadRules() {
  const st = await chrome.storage.local.get(RULES_KEY);
  const stored = Array.isArray(st[RULES_KEY]) ? st[RULES_KEY] : [];

  let embedded = [];
  try {
    const resp = await fetch(chrome.runtime.getURL("rules.json"));
    if (resp.ok) {
      const data = await resp.json();
      embedded = Array.isArray(data) ? data : (data.rules || []);
    }
  } catch (e) { /* файла нет — работает попап */ }

  console.log("База: из файла —", embedded.length,
    ", из попапа —", stored.length,
    ", всего —", embedded.length + stored.length);

  return embedded.concat(stored);
}

async function notify(rule, level, url) {
  const title = level === "danger"
    ? "ОПАСНО! ФИШИНГ"
    : "ПОДОЗРИТЕЛЬНАЯ СТРАНИЦА";
  try {
    await chrome.notifications.create({
      type: "basic",
      iconUrl: "icon.png",
      title: title,
      message: "Правило: " + String(rule.text || "") + "\nСсылка: " + url
    });
  } catch (e) { /* без права notifications молчим */ }
}

chrome.tabs.onUpdated.addListener(async (tabId, info, tab) => {
  if (info.status !== "complete" || !tab.url) return;

  const rules = await loadRules();
  for (const rule of rules) {
    const level = match(tab.url, rule);
    if (level) { notify(rule, level, tab.url); break; }
  }
});
