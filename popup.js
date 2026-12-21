// Детектор ссылок v2 — всплывающее окно с двумя формами
const RULES_KEY = "rules";
let mode = "path"; // "path" | "site"

const HINTS = {
  path: "Фрагмент после домена, например /tkf2/ru/signin/ — сработает на любом сайте с таким путём.",
  site: "Домен целиком (drenovaxil.site) или полная ссылка https://... — сработает на этом сайте."
};

const $ = (id) => document.getElementById(id);

function badgeClass(type) {
  return type === "path" ? "b-path" : type === "site" ? "b-site" : "b-url";
}
const BADGE_TEXT = { path: "шаблон", site: "сайт", url: "ссылка" };

async function getRules() {
  const data = await chrome.storage.local.get(RULES_KEY);
  return Array.isArray(data[RULES_KEY]) ? data[RULES_KEY] : [];
}
async function setRules(rules) {
  await chrome.storage.local.set({ [RULES_KEY]: rules });
}

// Перенос старой базы шаблонов из предыдущей версии расширения
async function migrateLegacy() {
  const data = await chrome.storage.local.get(null);
  let rules = Array.isArray(data[RULES_KEY]) ? data[RULES_KEY] : [];
  const legacy = [].concat(data.templates || [], data.patterns || []);
  for (const t of legacy) {
    if (typeof t === "string" && t.trim() &&
        !rules.some((r) => r.text === t.trim())) {
      rules.push({ text: t.trim(), type: t.trim().startsWith("http") ? "url"
        : t.trim().startsWith("/") ? "path" : "site" });
    }
  }
  await setRules(rules);
}

function render(rules) {
  const list = $("list");
  list.innerHTML = "";
  if (!rules.length) {
    list.innerHTML = '<div class="empty">Пока пусто</div>';
    return;
  }
  for (const r of rules) {
    const div = document.createElement("div");
    div.className = "item";
    const b = document.createElement("span");
    b.className = "badge " + badgeClass(r.type);
    b.textContent = BADGE_TEXT[r.type] || r.type;
    const t = document.createElement("span");
    t.className = "text";
    t.textContent = r.text;
    const x = document.createElement("button");
    x.className = "x";
    x.textContent = "✕";
    x.title = "Удалить";
    x.onclick = async () => {
      const rules2 = (await getRules()).filter((i) => i.text !== r.text);
      await setRules(rules2);
      render(rules2);
    };
    div.append(b, t, x);
    list.appendChild(div);
  }
}

function setMode(m) {
  mode = m;
  $("tab-path").classList.toggle("active", m === "path");
  $("tab-site").classList.toggle("active", m === "site");
  $("hint").textContent = HINTS[m];
  $("input").placeholder = m === "path"
    ? "/новый/путь/signin/"
    : "drenovaxil.site или https://...";
}

$("tab-path").onclick = () => setMode("path");
$("tab-site").onclick = () => setMode("site");

$("add").onclick = async () => {
  const text = $("input").value.trim();
  if (!text) return;
  const type = mode === "path"
    ? "path"
    : (text.startsWith("http") ? "url" : "site");
  const rules = await getRules();
  if (!rules.some((r) => r.text === text)) rules.push({ text, type });
  await setRules(rules);
  $("input").value = "";
  render(rules);
};

$("del").onclick = async () => {
  const text = $("input").value.trim();
  if (!text) return;
  const rules = (await getRules()).filter((r) => r.text !== text);
  await setRules(rules);
  $("input").value = "";
  render(rules);
};

migrateLegacy().then(async () => {
  setMode("path");
  render(await getRules());
});

// Настройки VirusTotal: галка и ключ
(async () => {
  const chk = document.getElementById("vtEnabled");
  const key = document.getElementById("vtKey");
  if (!chk || !key) return;
  const { vtEnabled, vtKey } = await chrome.storage.local.get(["vtEnabled", "vtKey"]);
  chk.checked = vtEnabled || false;
  key.value = vtKey || "";
  chk.addEventListener("change", () => chrome.storage.local.set({ vtEnabled: chk.checked }));
  key.addEventListener("change", () => chrome.storage.local.set({ vtKey: key.value.trim() }));
})();
