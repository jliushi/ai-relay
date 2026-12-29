/* ===========================================================================
   构建脚本：把 data.js 展开成静态 index.html，顺带生成 sitemap.xml、
   robots.txt 和 llms.txt。

   用法：node build.mjs

   为什么不在浏览器端渲染：抓取器多数不执行 JS（百度基本不执行，GPTBot /
   ClaudeBot / PerplexityBot 只读原始 HTML），卡片如果由前端 JS 生成，
   源码里就只有一个空 <ul>，四个站点的名字、倍率、额度一个字都进不去。
=========================================================================== */

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { SITE, RELAYS, RISKS, FAQ, SETUP, OFFICIAL_FREE } from "./data.js";
import { SUBPAGE_GROUPS } from "./subpages.js";
import { buildGeneratedGroups } from "./generated-pages.js";

const HEALTH = existsSync("status.json") ? JSON.parse(readFileSync("status.json", "utf8")) : null;
const EN_DICT = JSON.parse(readFileSync("en.json", "utf8"));
const RU_DICT = JSON.parse(readFileSync("ru.json", "utf8"));
const liveRelays = RELAYS.filter((r) => !r.unavailable && Boolean(r.verifiedAt));

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const fmtDate = (iso) =>
  iso.replace(/^(\d{4})-(\d{2})-(\d{2})$/, "$1 年 $2 月 $3 日");
const latestDate = RELAYS.reduce((latest, r) => (r.verifiedAt || "") > latest ? r.verifiedAt : latest, "1970-01-01");
const isPaid = (aff) => /[?&](?:aff|ref)=/.test(aff);
const money = (n) => "$" + (Number.isInteger(n) ? n : n.toFixed(1));
const shortName = (r) => r.name.replace(/\s*公益站$/, "");
const BRAND_MARK = `<svg class="brand-mark" viewBox="0 0 32 32" fill="none" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#20344a"/><path d="M8 11h10M8 16h7M8 21h5" stroke="#fffefa" stroke-width="2" stroke-linecap="round"/><path d="m20 12-4 10h5l4-10z" fill="#ed9c72"/></svg>`;

/* 构建期才知道的文案（数量、站名、金额）写不进翻译表，生成时顺手登记英文与俄文，
   最后分别和 en.json / ru.json 合并。 */
const EXTRA = { en: {}, ru: {} };
const tr = (zh, en, ru = en) => { EXTRA.en[zh] = en; EXTRA.ru[zh] = ru; return zh; };
const ruPlural = (n, one, few, many) => {
  const m10 = n % 10, m100 = n % 100;
  return m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many;
};
const EN_URL = SITE.url + "index-en.html";
const RU_URL = SITE.url + "index-ru.html";
const LOCALES = [
  {
    key: "en",
    file: "en.json",
    fileName: "index-en.html",
    url: EN_URL,
    htmlLang: "en",
    schemaLang: "en",
    ogLocale: "en_US",
    switchLabel: "Language",
    resultTemplate: "`Showing ${count} / ${cards.length} stations`",
    staleNotice: "Last tested over three months ago. Information may have changed; check the station.",
    lightLabel: "Switch to light mode",
    darkLabel: "Switch to dark mode",
  },
  {
    key: "ru",
    file: "ru.json",
    fileName: "index-ru.html",
    url: RU_URL,
    htmlLang: "ru",
    schemaLang: "ru",
    ogLocale: "ru_RU",
    switchLabel: "Язык",
    resultTemplate: "`Показано ${count} из ${cards.length} сервисов`",
    staleNotice: "Последняя проверка была более трёх месяцев назад. Информация могла устареть — сверьтесь с сайтом сервиса.",
    lightLabel: "Включить светлую тему",
    darkLabel: "Включить тёмную тему",
  },
];
// 首页改版不能作为站点检测时间，自动检测也不能覆盖人工审核日期。
const directoryDate = [latestDate, HEALTH?.checkedDate || "", ...RELAYS.map(r => r.updatedAt || "")].sort().at(-1);
const modified = [SITE.updated, directoryDate].sort().at(-1);
const GENERATED_GROUPS = buildGeneratedGroups(RELAYS, HEALTH, directoryDate, EN_DICT, RU_DICT);
const ALL_GROUPS = [...SUBPAGE_GROUPS, ...GENERATED_GROUPS];
const ALL_SUBPAGES = ALL_GROUPS.flatMap((g) => Object.entries(g.pages).map(([lang, page]) => ({ group: g, lang, page })));
const pageModified = (page) => page.updated;
const umamiTag = () => SITE.umamiId ? `<script defer src="https://cloud.umami.is/script.js" data-website-id="${esc(SITE.umamiId)}"></script>` : "";
/* 每个「注册」入口都带统计属性，Umami 按 site / place 拆开计数；没配 umamiId 时属性无副作用。 */
function registerAttrs(r, place) {
  const paid = isPaid(r.aff);
  const label = tr(
    `${r.name}：${paid ? "通过邀请链接注册" : "前往注册"}（新窗口）`,
    `${shortName(r)}: ${paid ? "register via referral link" : "register"} (new window)`,
    `${shortName(r)}: ${paid ? "регистрация по реферальной ссылке" : "регистрация"} (в новом окне)`
  );
  return `href="${esc(r.aff)}" target="_blank" rel="${paid ? "noopener nofollow sponsored" : "noopener nofollow"}" aria-label="${esc(label)}" data-umami-event="register" data-umami-event-site="${esc(r.id)}" data-umami-event-place="${place}"`;
}

/* 赠额与倍率只解析原始文案，不能解析时不猜数字。 */
function relayCredit(r) {
  const num = (s, re) => {
    const match = String(s).match(re);
    const value = match ? Number(match[1].replace(/,/g, "")) : NaN;
    return Number.isFinite(value) && value >= 0 ? value : null;
  };
  const mult = num(r.rate, /([\d.]+)\s*x/i);
  const credit = num(r.signup, /\$\s*([\d,.]+)/);
  return { r, mult, credit, eff: mult > 0 && credit !== null ? credit / mult : null };
}
const rankRelays = () => RELAYS.map(relayCredit);
/* H1 第二行跟着数据走：站点增减、赠额变化都不用改文案。只数可用的站。 */
function heroSub() {
  const live = liveRelays;
  const enUnit = live.length === 1 ? "relay" : "relays";
  const ruCount = `${live.length} ${ruPlural(live.length, "доступный сервис", "доступных сервиса", "доступных сервисов")}`;
  const credits = live.map((r) => relayCredit(r).credit).filter((c) => c !== null);
  if (!credits.length) return tr(`${live.length} 个可用公益站`, `${live.length} available ${enUnit}`, ruCount);
  const lo = Math.min(...credits), hi = Math.max(...credits);
  const amount = lo === hi ? money(hi) : `${money(lo)}–${money(hi)}`;
  return tr(`${live.length} 个可用公益站，注册送 ${amount}`, `${live.length} available ${enUnit} · ${amount} signup credit`, `${ruCount} · ${amount} при регистрации`);
}

function healthSummary(id) {
  const s = HEALTH?.stations?.[id];
  if (!s) return "";
  const date = HEALTH.checkedDate || "";
  if (s.reachable) {
    const reg = s.registrationOpen === true ? tr("开放注册", "open signup", "регистрация открыта") : "";
    const parts = [`HTTP ${s.httpStatus}`, `${s.latencyMs} ms`, ...(reg ? [reg] : [])];
    return tr(`${parts.join(" · ")}（${date}）`, `${parts.join(" · ")} (${date})`, `${parts.join(" · ")} (${date})`);
  }
  const err = s.httpStatus ? `HTTP ${s.httpStatus}` : (s.error || "unreachable");
  return tr(`异常：${err}（${date}）`, `Down: ${err} (${date})`, `Сбой: ${err} (${date})`);
}

/* 重要须知常驻，不再使用悬停覆盖层。邀请奖励和实测原文保留在原生 details 中。 */
function cardHTML(r, i) {
  const paid = isPaid(r.aff);
  const { credit } = relayCredit(r);
  const notes = r.notes?.length ? `<div class="restrictions"><p class="block-head">使用条件与限制</p><ul class="list">${r.notes.map(note => `<li>${esc(note)}</li>`).join("")}</ul></div>` : "";
  const tips = r.tips?.length ? `<ul class="list">${r.tips.map(tip => `<li>${esc(tip)}</li>`).join("")}</ul>` : "";
  const recordMeta = r.updatedAt
    ? `更新于 <time datetime="${esc(r.updatedAt)}">${esc(r.updatedAt)}</time>`
    : r.verifiedAt
      ? `实测于 <time datetime="${esc(r.verifiedAt)}">${esc(r.verifiedAt)}</time>`
      : "";
  const health = healthSummary(r.id);
  const healthLine = health ? `${tr("连通检测：", "Health: ", "Проверка: ")}${esc(health)}` : "";
  const record = r.tested
    ? `<p class="tested">实测记录：${esc(r.tested)}${r.verifiedAt ? `（实测日期：${esc(r.verifiedAt)}）` : ""}</p>`
    : "";
  const details = r.invite || r.tested
    ? `<details class="card-details"><summary>${tr("邀请规则与实测记录", "Referral rules and test records", "Реферальные правила и история проверок")}</summary><p>${esc(r.invite || "没有邀请奖励。")}</p>${record}</details>`
    : "";
  const facts = [["工具接入", r.tools], ["注册条件", r.eligibility]]
    .filter(([, value]) => value)
    .map(([label, value]) => `<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`)
    .join("");
  const creditLabel = r.creditLabel || "注册赠额";
  const cta = r.unavailable
    ? `<span class="cta" aria-disabled="true">不可用</span>`
    : `<a class="cta" ${registerAttrs(r, "card")}>${esc(credit === null || r.creditLabel ? tr(`注册 ${shortName(r)}`, `Register ${shortName(r)}`, `Регистрация: ${shortName(r)}`) : tr(`领 ${money(credit)} · 注册 ${shortName(r)}`, `Get ${money(credit)} · Register ${shortName(r)}`, `Получить ${money(credit)} · ${shortName(r)}`))} <span aria-hidden="true">↗</span></a>`;
  const footerNote = paid ? "邀请链接 · 注册可能给邀请人带来额度" : "不含邀请参数";
  return `        <li class="card${r.unavailable ? " unavailable" : r.id === "agentrouter" ? " featured" : ""}" id="relay-${esc(r.id)}" data-verified="${esc(r.verifiedAt || "")}" data-models="${esc(JSON.stringify(r.models))}">
          <div class="card-main">
            <header class="card-head"><div><h3 class="name">${esc(r.name)}</h3><p class="host">${esc(r.host)}</p></div><span class="card-index" aria-hidden="true">${String(i + 1).padStart(2, "0")}</span></header>
${r.fit && !r.unavailable ? `            <p class="card-fit">${esc(r.fit)}</p>` : ""}
            <ul class="models" aria-label="记录中的模型">${r.models.map(model => `<li class="model">${esc(model)}</li>`).join("")}</ul>
            <div class="credit-line"><span class="credit-value">${credit === null ? "未记录" : esc(money(credit))}</span><span class="credit-label">${esc(creditLabel)}</span>${r.rate ? `<span class="rate">${esc(r.rate)}</span>` : ""}</div>
            <p class="signup-note">${r.unavailable ? "不可用 · 以下为历史记录" : esc(r.signup)}</p>
${facts ? `            <dl class="card-facts">${facts}</dl>` : ""}
${[notes, tips].filter(Boolean).join("\n")}
${details ? `            ${details}` : ""}
${!r.unavailable ? `            <p class="card-detail-link"><a href="relay-${esc(r.id)}.html">详情与配置 →</a></p>` : ""}
          </div>
          <footer class="foot"><div class="card-footer-row"><p class="meta">${[recordMeta, healthLine, footerNote].filter(Boolean).join("<br>")}</p>${cta}</div></footer>
        </li>`;
}

/* 首屏清单：落地第一眼就能看到有哪些站、送多少、点哪里注册。按折算额度排序，
   折算的前提写在清单底部；注册条件和「仅 Claude Code」这类硬限制跟着每一行走。 */
const claudeOnly = (r) => /不支持\s*Codex|只支持\s*Claude Code/.test([r.tools, ...(r.notes || [])].join(" "));
const needsProxy = (r) => (r.notes || []).some((note) => note.includes("科学上网"));

function pickRowHTML({ r, mult, credit }, i) {
  const tags = [
    ...r.models.map((m) => `<li class="tag">${esc(m)}</li>`),
    r.newAccountOk ? `<li class="tag tag-ok">${esc(tr("新账号可用", "New accounts OK", "Для новых аккаунтов"))}</li>` : "",
    claudeOnly(r) ? `<li class="tag tag-warn">仅 Claude Code</li>` : "",
    needsProxy(r) ? `<li class="tag tag-warn">需科学上网</li>` : "",
  ].join("");
  const rate = mult === null ? r.rate : `${mult}x 倍率`;
  const cta = credit === null || r.creditLabel ? "注册" : tr(`注册领 ${money(credit)}`, `Register for ${money(credit)}`, `Забрать ${money(credit)}`);
  const rowCta = r.unavailable
    ? `<span class="pick-cta" aria-disabled="true">不可用</span>`
    : `<a class="pick-cta" ${registerAttrs(r, "pick")}>${esc(cta)} <span aria-hidden="true">↗</span></a>`;
  const creditSub = r.creditLabel ? r.creditLabel : rate ? `注册送 · ${rate}` : "注册送";
  const condition = r.unavailable ? "不可用 · 以下为历史记录" : r.fit || r.eligibility;
  return `          <li class="pick-row${r.unavailable ? " unavailable" : r.id === "agentrouter" ? " featured" : ""}">
            <span class="pick-rank" aria-hidden="true">${i + 1}</span>
            <div class="pick-info">
              <h3 class="pick-name"><a href="#relay-${esc(r.id)}">${esc(shortName(r))}</a><span class="pick-host">${esc(r.host)}</span></h3>
              <ul class="pick-tags" aria-label="模型与限制">${tags}</ul>
${condition ? `              <p class="pick-cond">${esc(condition)}</p>` : ""}
            </div>
            <p class="pick-credit"><strong class="numeric">${credit === null ? "—" : esc(money(credit))}</strong><span>${esc(creditSub)}</span>${!r.unavailable && /邀请/.test(r.signup) ? `<span>需走邀请链接</span>` : ""}</p>
            ${rowCta}
          </li>`;
}

/* 首页清单展示全部在用的站点；已停用条目保留在折叠的历史记录中。 */
function pickHTML() {
  const ranked = rankRelays();
  const listed = ranked.filter((x) => !x.r.unavailable);
  const gone = ranked.filter((x) => x.r.unavailable);
  const rows = (list, offset) => list.map((x, i) => pickRowHTML(x, offset + i)).join("\n");
  const history = gone.length
    ? `
        <details class="pick-history">
          <summary>${esc(tr(`历史记录（${gone.length} 个已不可用）`, `History (${gone.length} unavailable)`, `Архив (${gone.length} недоступных)`))}</summary>
          <ol class="pick-rows">
${rows(gone, listed.length)}
          </ol>
        </details>`
    : "";
  const paid = RELAYS.some((r) => isPaid(r.aff)) ? esc(tr("注册链接含邀请参数。", "Registration links include referral parameters.", "Ссылки содержат реферальные параметры.")) : "";
  return `        <div class="pick-head"><h2 class="pick-title" id="pick-title">${esc(tr(`${listed.length} 个公益站`, `${listed.length} AI relay listings`, `${listed.length} AI-прокси в списке`))}</h2></div>
        <ol class="pick-rows">
${rows(listed, 0)}
        </ol>${history}
        <p class="pick-foot">${paid}<a href="#stations">看每个站的详细条件 ↓</a></p>`;
}

/* 首屏主按钮：直达排第一的可用站。第一名对账号有门槛时，再给一个「新账号可用」的备选。 */
function heroCtaHTML() {
  const live = liveRelays;
  const main = live[0];
  if (!main) return "";
  const { credit } = relayCredit(main);
  const label = credit === null
    ? tr(`注册 ${shortName(main)}`, `Register ${shortName(main)}`, `Регистрация: ${shortName(main)}`)
    : tr(`领 ${money(credit)} 额度 · 注册 ${shortName(main)}`, `Get ${money(credit)} credit · Register ${shortName(main)}`, `Получить ${money(credit)} · ${shortName(main)}`);
  const alt = main.newAccountOk ? null : RELAYS.find((r) => !r.unavailable && r !== main && r.newAccountOk);
  const altLine = alt
    ? `
          <p class="hero-alt">${esc(tr("新注册的账号？", "New account?", "Новый аккаунт?"))} <a ${registerAttrs(alt, "hero-alt")}>${esc(tr(`${shortName(alt)} 注册即可用`, `${shortName(alt)}: no account requirements`, `${shortName(alt)}: без требований к стажу`))} <span aria-hidden="true">↗</span></a></p>`
    : "";
  return `<div class="hero-cta">
          <a class="btn-hero" ${registerAttrs(main, "hero")}>${esc(label)} <span aria-hidden="true">↗</span></a>${altLine}
        </div>`;
}

function compareTableHTML() {
  const rows = RELAYS.filter((r) => !r.unavailable).map((r) => {
    const h = healthSummary(r.id) || "—";
    return `          <tr><th scope="row"><a href="relay-${esc(r.id)}.html">${esc(shortName(r))}</a></th><td><code>${esc(r.host)}</code></td><td>${esc(r.signup)}</td><td>${esc(r.models.join("、"))}</td><td>${esc(r.eligibility || "")}</td><td>${esc(h)}</td><td><time datetime="${esc(r.updatedAt || r.verifiedAt || "")}">${esc(r.updatedAt || r.verifiedAt || "")}</time></td></tr>`;
  }).join("\n");
  return `      <div class="relay-compare">
        <p class="comparison-hint">左右滑动查看完整表格 →</p>
        <div class="comparison-scroll" role="region" aria-label="站点快速对照表，可横向滚动" tabindex="0">
          <table class="comparison-table">
            <caption>各公益站额度、模型、注册条件与更新日期对照</caption>
            <thead><tr><th scope="col">站点</th><th scope="col">域名</th><th scope="col">额度与签到</th><th scope="col">记录中的模型</th><th scope="col">注册条件</th><th scope="col">连通检测</th><th scope="col">更新日期</th></tr></thead>
            <tbody>
${rows}
            </tbody>
          </table>
        </div>
      </div>`;
}

function generatorData(langKey) {
  const copiedMap = { zh: "已复制", en: "Copied!", ru: "Скопировано!" };
  const dict = langKey === "en" ? EN_DICT : langKey === "ru" ? RU_DICT : null;
  const active = RELAYS.filter((r) => !r.unavailable);
  return {
    copied: copiedMap[langKey] || "已复制",
    stations: active.map((r) => ({
      id: r.id,
      name: dict ? (dict[r.name] ?? shortName(r)) : shortName(r),
      anthBase: `https://${r.host}`,
      oaiBase: r.id === "openminds" ? "https://openminds.one/v1" : `https://${r.host}/v1`,
      models: r.models,
    })),
  };
}

const generatorTitle = "一键配置生成器";
const generatorNote = tr(
  "免费生成配置。选择站点、客户端、系统和模型，复制后在本机填入 API Key。",
  "Generate a free configuration. Select a relay, client, OS and model, then copy the snippet and add your API key locally.",
  "Бесплатная генерация настроек. Выберите сервис, клиент, систему и модель, скопируйте конфигурацию и добавьте API-ключ на своём устройстве."
);

function generatorHTML() {
  const active = RELAYS.filter((r) => !r.unavailable);
  return `      <section class="gen-box" id="generator" aria-labelledby="gen-title">
        <div class="gen-head">
          <h3 class="gen-title" id="gen-title">${esc(generatorTitle)}</h3>
          <p class="gen-note">${esc(generatorNote)}</p>
        </div>
        <div class="gen-controls" hidden>
          <label for="gen-station">选择站点<select id="gen-station">${active.map((r) => `<option value="${esc(r.id)}">${esc(shortName(r))}</option>`).join("")}</select></label>
          <label for="gen-client">选择客户端<select id="gen-client"><option value="claude">Claude Code</option><option value="codex">Codex</option><option value="cline">Cline / Roo Code</option><option value="opencode">OpenCode</option><option value="cursor">Cursor</option><option value="gemini">Gemini CLI</option></select></label>
          <label for="gen-os">系统 / Shell<select id="gen-os"><option value="unix">macOS / Linux (bash/zsh)</option><option value="win">Windows (PowerShell)</option></select></label>
          <label for="gen-model">选择模型<select id="gen-model"></select></label>
        </div>
        <div class="gen-out-grid" hidden>
          <div class="gen-out">
            <div class="gen-out-bar"><span>生成配置</span><button type="button" class="gen-copy" data-target="gen-config" data-umami-event="copy-config">复制</button></div>
            <pre class="setup-code"><code id="gen-config"></code></pre>
          </div>
          <div class="gen-out">
            <div class="gen-out-bar"><span>连通测试命令</span><button type="button" class="gen-copy" data-target="gen-curl" data-umami-event="copy-curl">复制</button></div>
            <pre class="setup-code"><code id="gen-curl"></code></pre>
          </div>
        </div>
        <script type="application/json" id="gen-data">${JSON.stringify(generatorData("zh"))}</script>
      </section>`;
}

function hubLinksHTML() {
  const relays = GENERATED_GROUPS.filter((g) => g.kind === "relay");
  const clients = GENERATED_GROUPS.filter((g) => g.kind === "client");
  const models = GENERATED_GROUPS.filter((g) => g.kind === "model");
  const render = (list) => list.map((g) => `<a href="${esc(g.pages.zh.slug)}">${esc(g.pages.zh.breadcrumb)}</a>`).join("");
  return `      <nav class="hub-grid" aria-label="站点、客户端与模型专题">
        <div class="hub-card"><h3>单站详情</h3><div class="hub-links">${render(relays)}</div></div>
        <div class="hub-card"><h3>客户端接入</h3><div class="hub-links">${render(clients)}</div></div>
        <div class="hub-card"><h3>模型对比</h3><div class="hub-links">${render(models)}</div></div>
      </nav>`;
}

/* ---------- 配置方法 ----------
   代码块用 <pre><code>，不做语法高亮：高亮要么塞一个库进来，要么在构建期生成
   一堆 <span>，两种都不值得 —— 这几行配置本身就没有需要着色的结构。 */
function setupHTML() {
  const steps = SETUP.steps
    .map((s, i) => `        <li class="setup-step">
          <div class="setup-head">
            <span class="setup-n">${i + 1}</span>
            <h3 class="setup-title">${esc(s.title)}</h3>
          </div>
          <p class="setup-body">${esc(s.body)}</p>
          <pre class="setup-code"><code>${esc(s.code)}</code></pre>
          <p class="setup-note">${esc(s.note)}</p>
        </li>`)
    .join("\n");

  return `      <p class="pick-lead">${esc(SETUP.lead)}</p>
      <ol class="setup-list">
${steps}
      </ol>
      <h3 class="setup-pit-head">常见坑</h3>
      <ul class="pick-list">
${SETUP.pitfalls.map((p) => `        <li>${esc(p)}</li>`).join("\n")}
      </ul>`;
}

/* ---------- 常见问题与风险提示 ---------- */

const faqHTML = () =>
  FAQ.map(
    (f) => `        <details class="faq-item">
          <summary>${esc(f.q)}</summary>
          <p class="faq-a">${esc(f.a)}</p>
        </details>`
  ).join("\n");

const riskItemsHTML = () =>
  RISKS.items.map(
    (r) => `        <li>
          <span class="rd-item-head">${esc(r.head)}</span>
          <span class="rd-item-body">${esc(r.body)}</span>
        </li>`
  ).join("\n");

/* ---------- 跑路保底：官方免费层 ----------
   外链到官方，不带返利，所以 rel 只用 noopener，不加 sponsored。 */
function officialFreeHTML() {
  const items = OFFICIAL_FREE.items
    .map((it) => `        <li class="of-item">
          <a class="of-name" href="${esc(it.url)}" target="_blank" rel="noopener">${esc(it.name)} →</a>
          <span class="of-note">${esc(it.note)}</span>
        </li>`)
    .join("\n");
  return `      <p class="pick-lead">${esc(OFFICIAL_FREE.lead)}</p>
      <ul class="of-list">
${items}
      </ul>
      <p class="of-source">${esc(OFFICIAL_FREE.source.replace(/itsfree\.ai/, ""))}<a href="${esc(OFFICIAL_FREE.sourceUrl)}" target="_blank" rel="noopener">itsfree.ai</a>。</p>`;
}

/* 结构化数据描述可见内容。FAQ / HowTo 标记不保证搜索引擎展示富结果。
   可用清单与折叠历史记录分开，英文页的页面实体使用自己的 canonical。 */
function publisher(name = SITE.brand) {
  return {
    "@type": "Organization", "@id": SITE.url + "#organization",
    name, url: SITE.url, logo: SITE.url + "favicon.svg",
    sameAs: [SITE.repo],
  };
}

function faqNode(url, lang, questions) {
  return {
    "@type": "FAQPage", "@id": url + "#faq", url: url + "#faq",
    inLanguage: lang, isPartOf: { "@id": url },
    mainEntity: questions.map(({ q, a }) => ({
      "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a },
    })),
  };
}

// Keep inline JSON valid even when sample code contains HTML.
const schemaJSON = (data) => JSON.stringify(data, null, 2).replaceAll("<", "\\u003c");

function jsonLd() {
  const dMod = modified;
  const dPub = SITE.published;
  const img = SITE.url + "og.png";
  const models = [...new Set(liveRelays.flatMap((r) => r.models))];

  const person = { "@type": "Person", "@id": SITE.url + "#author" };
  person.name = SITE.authorName;
  person.url = SITE.author;
  person.sameAs = [SITE.author];

  const graph = [
    {
      "@type": "WebSite",
      "@id": SITE.url + "#website",
      url: SITE.url,
      name: SITE.brand,
      description: SITE.description,
      inLanguage: ["zh-CN", "en", "ru"],
      publisher: { "@id": SITE.url + "#organization" },
    },
    person,
    publisher(),
    {
      "@type": "WebPage",
      "@id": SITE.url,
      url: SITE.url,
      name: SITE.title,
      description: SITE.description,
      inLanguage: "zh-CN",
      isPartOf: { "@id": SITE.url + "#website" },
      mainEntity: { "@id": SITE.url + "#relay-list" },
      workTranslation: [{ "@id": EN_URL }, { "@id": RU_URL }],
      datePublished: dPub,
      dateModified: dMod,
      lastReviewed: SITE.updated,
      author: { "@id": person["@id"] },
      publisher: { "@id": SITE.url + "#organization" },
      primaryImageOfPage: { "@type": "ImageObject", url: img, width: 1200, height: 630 },
      keywords: SITE.keywords.join("，"),
      about: [
        { "@type": "Thing", name: "AI 公益站" },
        { "@type": "Thing", name: "AI 中转站" },
      ],
      hasPart: [{ "@id": SITE.url + "#generator" }, { "@id": SITE.url + "#faq" }],
      mentions: [
        { "@type": "SoftwareApplication", name: "Claude Code", applicationCategory: "DeveloperApplication" },
        { "@type": "SoftwareApplication", name: "Codex", applicationCategory: "DeveloperApplication" },
        ...models.map((m) => ({ "@type": "Thing", name: m })),
      ],
      isAccessibleForFree: true,
    },
    {
      "@type": "HowTo",
      name: "在 Claude Code / Codex 中配置 AI 公益站",
      description: SETUP.lead,
      inLanguage: "zh-CN",
      step: SETUP.steps.map((s, i) => ({
        "@type": "HowToStep",
        position: i + 1,
        name: s.title,
        text: [s.body, s.note].filter(Boolean).join(" "),
      })),
    },
    {
      "@type": "ItemList",
      "@id": SITE.url + "#relay-list",
      name: "实测可用的 AI 公益站",
      numberOfItems: liveRelays.length,
      itemListElement: liveRelays.map((r, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: r.name,
        url: `${SITE.url}#relay-${r.id}`,
        description: [r.tools, r.eligibility, r.rate, r.signup, `覆盖模型：${r.models.join("、")}`].join("；"),
      })),
    },
    faqNode(SITE.url, "zh-CN", FAQ),
    {
      "@type": "WebApplication", "@id": SITE.url + "#generator", url: SITE.url + "#generator",
      name: generatorTitle, description: generatorNote, inLanguage: "zh-CN",
      applicationCategory: "DeveloperApplication", operatingSystem: "Any",
      browserRequirements: "JavaScript", isAccessibleForFree: true,
      publisher: { "@id": SITE.url + "#organization" },
      offers: { "@type": "Offer", price: 0, priceCurrency: "USD", url: SITE.url + "#generator" },
    },
  ];

  return `<script type="application/ld+json">
${schemaJSON({ "@context": "https://schema.org", "@graph": graph })}
</script>`;
}
/* ---------- <head> ----------
   og:image 用绝对地址，社交平台和 AI 抓取器都不会替你补全相对路径。 */
function headHTML() {
  const img = SITE.url + "og.png";
  const verify = [
    SITE.googleVerification &&
      `<meta name="google-site-verification" content="${esc(SITE.googleVerification)}">`,
    SITE.baiduVerification &&
      `<meta name="baidu-site-verification" content="${esc(SITE.baiduVerification)}">`,
  ].filter(Boolean);
  return `<title>${esc(SITE.title)}</title>
<meta name="description" content="${esc(SITE.description)}">
<meta name="keywords" content="${esc(SITE.keywords.join("，"))}">
<meta name="author" content="${esc(SITE.authorName)}">
<meta name="theme-color" content="#f7f5ef">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">
<link rel="canonical" href="${esc(SITE.url)}">
<link rel="alternate" hreflang="zh-CN" href="${esc(SITE.url)}">
<link rel="alternate" hreflang="en" href="${esc(EN_URL)}">
<link rel="alternate" hreflang="ru" href="${esc(RU_URL)}">
<link rel="alternate" hreflang="x-default" href="${esc(SITE.url)}">
<link rel="alternate" type="text/plain" href="${esc(SITE.url)}llms.txt" title="LLMs summary">
<link rel="alternate" type="application/rss+xml" href="${esc(SITE.url)}feed.xml" title="${esc(SITE.brand)} RSS">${verify.length ? "\n" + verify.join("\n") : ""}
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(SITE.brand)}">
<meta property="og:locale" content="zh_CN">
<meta property="og:locale:alternate" content="en_US">
<meta property="og:locale:alternate" content="ru_RU">
<meta property="og:updated_time" content="${esc(modified)}">
<meta property="og:url" content="${esc(SITE.url)}">
<meta property="og:title" content="${esc(SITE.title)}">
<meta property="og:description" content="${esc(SITE.description)}">
<meta property="og:image" content="${esc(img)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(SITE.brand)} — ${esc(liveRelays.map(shortName).join(" / "))}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(SITE.title)}">
<meta name="twitter:description" content="${esc(SITE.description)}">
<meta name="twitter:image" content="${esc(img)}">
<meta name="twitter:image:alt" content="${esc(SITE.brand)}">
${jsonLd()}${umamiTag() ? "\n" + umamiTag() : ""}`;
}

/* ---------- 给抓取器的三个文件 ---------- */

const alternates = `    <xhtml:link rel="alternate" hreflang="zh-CN" href="${SITE.url}"/>
    <xhtml:link rel="alternate" hreflang="en" href="${EN_URL}"/>
    <xhtml:link rel="alternate" hreflang="ru" href="${RU_URL}"/>
    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE.url}"/>`;

const groupAlternates = (group) => `    <xhtml:link rel="alternate" hreflang="zh-CN" href="${SITE.url}${group.pages.zh.slug}"/>
    <xhtml:link rel="alternate" hreflang="en" href="${SITE.url}${group.pages.en.slug}"/>
    <xhtml:link rel="alternate" hreflang="ru" href="${SITE.url}${group.pages.ru.slug}"/>
    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE.url}${group.pages.zh.slug}"/>`;

const sitemap = () => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${[SITE.url, EN_URL, RU_URL].map((loc) => `  <url>
    <loc>${loc}</loc>
    <lastmod>${modified}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>${loc === SITE.url ? "1.0" : "0.9"}</priority>
${alternates}
  </url>`).join("\n")}
${ALL_SUBPAGES.map(({ group, page }) => `  <url>
    <loc>${SITE.url}${page.slug}</loc>
    <lastmod>${pageModified(page)}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
${groupAlternates(group)}
  </url>`).join("\n")}
</urlset>
`;

// 此文件是项目镜像，生效的 /robots.txt 由 jliushi.github.io 根仓库维护。
const agents = [
  "OAI-SearchBot", "ChatGPT-User", "GPTBot", "ClaudeBot", "Claude-SearchBot",
  "Claude-User", "PerplexityBot", "Perplexity-User", "DuckAssistBot", "Applebot",
];
const robots = () => `# AI Relay Directory
${agents.map((name) => `User-agent: ${name}`).join("\n")}
Allow: ${new URL(SITE.url).pathname}

User-agent: *
Allow: /

Sitemap: ${SITE.url}sitemap.xml
`;

const feedXml = () => {
  const items = [
    {
      title: `${SITE.brand} 更新（${modified}）`,
      link: SITE.url,
      date: modified,
      desc: SITE.description,
    },
    ...RELAYS.filter((r) => !r.unavailable).map((r) => {
      const s = HEALTH?.stations?.[r.id];
      const st = s ? (s.reachable ? `HTTP ${s.httpStatus} · ${s.latencyMs} ms · 近 30 天在线率 ${s.uptime30d ?? 100}%` : `异常（${s.httpStatus || s.error}）`) : "待检测";
      return {
        title: `${shortName(r)}（${r.host}）— ${st}`,
        link: `${SITE.url}relay-${r.id}.html`,
        date: HEALTH?.checkedDate || directoryDate,
        desc: `${r.signup}；模型：${r.models.join("、")}；自动检测：${st}`,
      };
    }),
    ...SUBPAGE_GROUPS.map((g) => ({
      title: g.pages.zh.title,
      link: `${SITE.url}${g.pages.zh.slug}`,
      date: g.pages.zh.updated,
      desc: g.pages.zh.description,
    })),
  ];
  const rssDate = (date) => new Date(`${date}T09:00:00+08:00`).toUTCString();
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
  <title>${esc(SITE.brand)}</title>
  <link>${esc(SITE.url)}</link>
  <description>${esc(SITE.description)}</description>
  <language>zh-CN</language>
  <lastBuildDate>${rssDate(modified)}</lastBuildDate>
  <atom:link href="${esc(SITE.url)}feed.xml" rel="self" type="application/rss+xml"/>
${items.map((it) => `  <item>
    <title>${esc(it.title)}</title>
    <link>${esc(it.link)}</link>
    <guid isPermaLink="false">${esc(it.link)}#${it.date}</guid>
    <pubDate>${rssDate(it.date)}</pubDate>
    <description>${esc(it.desc)}</description>
  </item>`).join("\n")}
</channel>
</rss>
`;
};

/* llms.txt：给大模型读的站点摘要（llmstxt.org 的约定）。抓取器拿它当索引，
   比让模型自己从 HTML 里猜要准。内容从同一份 data.js 出，不会和页面对不上。 */
const llmsTxt = () => {
  const byKey = (k) => SUBPAGE_GROUPS.find((g) => g.key === k).pages;
  const g = byKey("guide");
  const e = byKey("explainer");
  const t = byKey("troubleshooting");
  const links = (kind) => GENERATED_GROUPS.filter((group) => group.kind === kind)
    .map(({ pages }) => `- [${pages.zh.breadcrumb}](${SITE.url}${pages.zh.slug})`).join("\n");
  return `# ${SITE.brand}

> 对比第三方 AI 中转站的注册条件、免费额度和模型记录，为 Claude Code、Codex 等客户端生成配置。

## 怎么用

1. 在清单按模型和注册条件筛选，查看检测日期和各站要求。
2. 在配置生成器里选择站点、客户端、操作系统和模型。
3. 复制配置，在自己的设备上填入 API Key。遇到报错时按状态码查阅排查指南。

## 价格

清单、配置生成器和教程均可免费使用，无付费套餐。第三方服务的赠额、签到和用量收费由各站决定。

## 和主要替代品的区别

- 官方 API 由模型厂商直接提供和计费。本站整理第三方入口与配置方法，API 请求由你选择的服务处理。
- 普通链接导航侧重入口。这里还可以对照注册门槛、模型记录、最近 HTTP 检测结果和客户端配置样例。网页能访问不代表模型调用成功。

## 核心页面

- [AI 公益站清单](${SITE.url})
- [站点对比](${SITE.url}#stations)
- [常见问题](${SITE.url}#faq)
- [官方免费层](${SITE.url}#official-free)
- [配置教程](${SITE.url}${g.zh.slug})
- [公益站与官方 API 的区别](${SITE.url}${e.zh.slug})
- [报错排查](${SITE.url}${t.zh.slug})
- [English](${EN_URL})
- [Русский](${RU_URL})
- [连通性记录](${SITE.url}status.json)
- [RSS](${SITE.url}feed.xml)
- [全部页面](${SITE.url}sitemap.xml)

## 工具与接入教程

- [一键配置生成器](${SITE.url}#generator)
- [Config generator](${EN_URL}#generator)
- [Генератор конфигураций](${RU_URL}#generator)
${links("client")}

## 单站详情

${links("relay")}

## 模型对比

${links("model")}

最近更新：${modified}${HEALTH?.checkedDate ? `\n最近连通检测：${HEALTH.checkedDate}` : ""}

## 收录标准与免责

${RISKS.lead}

${RISKS.items.map((r) => `- **${r.head}**：${r.body}`).join("\n")}

部分注册链接含邀请参数，卡片页脚已标注。

## 站点清单（共 ${RELAYS.length} 个）

| 站点 | 域名 | 额度与签到 | 记录中的模型 | 注册条件 | 连通检测 | 更新日期 |
| --- | --- | --- | --- | --- | --- | --- |
${RELAYS.filter((r) => !r.unavailable).map((r) => {
  const s = HEALTH?.stations?.[r.id];
  const h = s ? (s.reachable ? `HTTP ${s.httpStatus} · ${s.latencyMs} ms (${HEALTH.checkedDate})` : `error (${HEALTH.checkedDate})`) : "";
  return `| ${shortName(r)} | ${r.host} | ${r.signup} | ${r.models.join(", ")} | ${r.eligibility || ""} | ${h} | ${r.updatedAt || r.verifiedAt || ""} |`;
}).join("\n")}

${RELAYS.map((r) => {
  const s = HEALTH?.stations?.[r.id];
  const h = s ? `\n- 连通检测：${s.reachable ? `HTTP ${s.httpStatus} · ${s.latencyMs} ms${s.registrationOpen === true ? " · 开放注册" : ""}` : `异常（${s.httpStatus || s.error}）`}（${HEALTH.checkedDate}）` : "";
  return `### ${r.name}

- 状态：${r.unavailable ? "不可用；以下为历史记录，不作为当前注册建议" : r.verifiedAt ? "列入实测清单；以实测日期与当前公告为准" : "列入站点清单"}
- 域名：${r.host}
${r.tools ? `- 工具接入：${r.tools}\n` : ""}${r.eligibility ? `- 注册条件：${r.eligibility}\n` : ""}${r.rate ? `- 倍率：${r.rate}\n` : ""}- ${r.unavailable ? "历史赠额" : "注册赠额"}：${r.signup}${r.invite ? `\n- 邀请奖励：${r.invite}` : ""}
- 记录中的模型：${r.models.join("、")}${r.tested ? `\n- 实测：${r.tested}` : ""}${r.verifiedAt ? `\n- 实测日期：${r.verifiedAt}` : ""}${r.updatedAt ? `\n- 更新日期：${r.updatedAt}` : ""}${h}${r.notes?.length ? `\n- 须知：${r.notes.join("；")}` : ""}${r.tips?.length ? `\n- 使用提示：${r.tips.join("；")}` : ""}`;
}).join("\n\n")}

## 配置方法

${SETUP.lead}

${SETUP.steps.map((s) => `### ${s.title}

${s.body}

\`\`\`
${s.code}
\`\`\`

${s.note}`).join("\n\n")}

### 常见坑

${SETUP.pitfalls.map((p) => `- ${p}`).join("\n")}

## 常见问题

${FAQ.map((f) => `### ${f.q}\n\n${f.a}`).join("\n\n")}

## ${OFFICIAL_FREE.title}

${OFFICIAL_FREE.lead}

${OFFICIAL_FREE.items.map((it) => `- **${it.name}**（${it.url}）：${it.note}`).join("\n")}

${OFFICIAL_FREE.source}（${OFFICIAL_FREE.sourceUrl}）

## English Summary

AI Relay Directory compares free API credits, daily check-in bonuses, model coverage, signup rules, and dated HTTP checks for third-party relays used with Claude Code and Codex.

- Chinese (default): ${SITE.url} | Setup: ${SITE.url}${g.zh.slug} | Explainer: ${SITE.url}${e.zh.slug} | Troubleshooting: ${SITE.url}${t.zh.slug}
- English: ${EN_URL} | Setup: ${SITE.url}${g.en.slug} | Explainer: ${SITE.url}${e.en.slug} | Troubleshooting: ${SITE.url}${t.en.slug}
- Russian: ${RU_URL} | Setup: ${SITE.url}${g.ru.slug} | Explainer: ${SITE.url}${e.ru.slug} | Troubleshooting: ${SITE.url}${t.ru.slug}
- Health check JSON: ${SITE.url}status.json
- Updated: ${modified}

- [Free configuration generator](${EN_URL}#generator)
- [Frequently asked questions](${EN_URL}#faq)

## Краткое описание (RU)

Каталог бесплатных AI-прокси (шлюзов API) для Claude Code и Codex: бонусы при регистрации, ежедневный чек-ин ($100), модели GPT-6.1 Sol / GPT-6.3 Astra, условия регистрации и результаты проверок доступности.

- Китайская версия (основная): ${SITE.url}
- Английская версия: ${EN_URL}
- Русская версия: ${RU_URL}
- Инструкция по настройке (RU): ${SITE.url}${g.ru.slug}
- Что такое AI-прокси (RU): ${SITE.url}${e.ru.slug}
- Разбор ошибок 401/403/404/429/400 (RU): ${SITE.url}${t.ru.slug}
- JSON проверки доступности: ${SITE.url}status.json
- [Бесплатный генератор конфигураций](${RU_URL}#generator)
- [Частые вопросы](${RU_URL}#faq)
- Дата обновления: ${modified}
`;
};
/* ---------- og.html ----------
   社交分享和部分 AI 抓取器要一张 1200x630 的预览图。这里生成的是那张图的
   HTML 源，内容跟着 data.js 走，所以站点增减之后图不会和页面对不上。
   转成 og.png 要跑一次截图命令（见 README），构建本身不依赖浏览器。 */
function ogHTML() {
  const listed = rankRelays().filter(({ r }) => !r.unavailable);
  const credits = listed.map((x) => x.credit).filter((c) => c !== null);
  const amount = credits.length ? `${money(Math.min(...credits))}–${money(Math.max(...credits))}` : "";
  const lead = amount ? `${listed.length} 个公益站 · 额度 ${amount}` : `${listed.length} 个公益站`;
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="robots" content="noindex">
<title>og:image 源 — 截成 1200x630 的 og.png</title>
<style>
  * { box-sizing: border-box; margin: 0; }
  body {
    width: 1200px; height: 630px; display: flex; overflow: hidden;
    font-family: Inter, -apple-system, "Segoe UI", "PingFang SC",
                 "Microsoft YaHei", sans-serif;
    background: #f7f5ef; color: #20344a; border: 20px solid #20344a;
  }
  .og { margin: auto; padding: 0 82px; width: 100%; }
  .eyebrow {
    font-size: 21px; font-weight: 600; letter-spacing: .13em;
    text-transform: uppercase; color: #a83d20;
  }
  h1 {
    margin: 22px 0 0; font-size: 66px; line-height: 1.1; font-weight: 800;
    letter-spacing: -.03em;
    color: #20344a;
  }
  .lead { margin-top: 18px; font-size: 42px; line-height: 1.35; font-weight: 800; color: #a83d20; }
  .row { margin-top: 46px; display: flex; gap: 10px; flex-wrap: wrap; }
  .chip {
    padding: 8px 16px; border: 1px solid #d8dbd7; border-radius: 999px;
    font-size: 20px; color: #20344a; background: #fffefa;
  }
  .foot {
    margin-top: 52px; display: flex; justify-content: space-between;
    font-size: 22px; color: #5c6670;
  }
</style>
</head>
<body>
  <div class="og">
    <p class="eyebrow">${esc(SITE.brand)}</p>
    <h1>${esc(SITE.heroTitle)}</h1>
    <p class="lead">${esc(lead)}</p>
    <div class="row">${listed.map(({ r, credit }) => `<span class="chip">${esc(shortName(r))}${credit === null ? "" : ` · ${esc(money(credit))}`}</span>`).join("")}</div>
    <div class="foot">
      <span>${esc(SITE.url.replace(/^https?:\/\//, "").replace(/\/$/, ""))}</span>
      <span>更新于 ${esc(fmtDate(SITE.updated))}</span>
    </div>
  </div>
</body>
</html>
`;
}

/* ---------- 独立教程页 guide.html ----------
   复用主页的 <style> 和首屏主题 bootstrap（都从 template.html 抽出来传进来），
   外观和暗色模式跟主页一致；不带切换按钮，跟随已保存 / 系统的主题。
   专吃「Claude Code / Codex 中转站怎么配」这类长尾词，和首页两头互链。 */
const PAGE_CHROME = {
  zh: {
    htmlLang: "zh-CN", schemaLang: "zh-CN", ogLocale: "zh_CN", homeHref: "./", homeUrl: SITE.url,
    brand: SITE.brand, skip: "跳到主要内容", back: "← 返回清单", switchLabel: "切换语言",
    breadcrumbLabel: "面包屑", author: "作者", published: "发布于", updated: "内容更新于",
    viewList: "去看清单 →", tocLabel: "本文目录", relatedLabel: "相关阅读",
    footer: `本页仅汇总公开信息与个人实测结果，不代表任何形式的担保或推荐承诺。源码在 <a href="${esc(SITE.repo)}" target="_blank" rel="noopener">GitHub</a>。`,
    kwSep: "，",
  },
  en: {
    htmlLang: "en", schemaLang: "en", ogLocale: "en_US", homeHref: "index-en.html", homeUrl: EN_URL,
    brand: "AI Relay Directory", skip: "Skip to main content", back: "← Back to directory", switchLabel: "Language",
    breadcrumbLabel: "Breadcrumb", author: "By", published: "Published", updated: "Updated",
    viewList: "View directory →", tocLabel: "Contents", relatedLabel: "Related reading",
    footer: `Public information and test records without guarantees. Source on <a href="${esc(SITE.repo)}" target="_blank" rel="noopener">GitHub</a>.`,
    kwSep: ", ",
  },
  ru: {
    htmlLang: "ru", schemaLang: "ru", ogLocale: "ru_RU", homeHref: "index-ru.html", homeUrl: RU_URL,
    brand: "Каталог AI-прокси", skip: "Перейти к основному содержимому", back: "← К каталогу", switchLabel: "Язык",
    breadcrumbLabel: "Навигационная цепочка", author: "Автор", published: "Опубликовано", updated: "Обновлено",
    viewList: "К списку сервисов →", tocLabel: "Содержание", relatedLabel: "По теме",
    footer: `Открытая информация и результаты проверок без гарантий. Исходный код на <a href="${esc(SITE.repo)}" target="_blank" rel="noopener">GitHub</a>.`,
    kwSep: ", ",
  },
};

function pageHTML(page, sharedStyle, bootstrap, group, langKey) {
  const c = PAGE_CHROME[langKey];
  const url = SITE.url + page.slug;
  const zhUrl = SITE.url + group.pages.zh.slug;
  const enUrl = SITE.url + group.pages.en.slug;
  const ruUrl = SITE.url + group.pages.ru.slug;
  const img = SITE.url + "og.png";
  const dMod = pageModified(page);
  const dPub = page.published;
  const sectionId = (s, i) => s.id || `section-${i + 1}`;
  const altLocales = ["zh_CN", "en_US", "ru_RU"].filter((loc) => loc !== c.ogLocale);
  const cur = (k) => k === langKey ? ' aria-current="page"' : "";
  const switcher = `<div class="lang-switch" role="group" aria-label="${esc(c.switchLabel)}"><a class="nav-link" href="${esc(group.pages.zh.slug)}" lang="zh-CN" hreflang="zh-CN"${cur("zh")} title="中文">中文</a><a class="nav-link" href="${esc(group.pages.en.slug)}" lang="en" hreflang="en"${cur("en")} title="English">EN</a><a class="nav-link" href="${esc(group.pages.ru.slug)}" lang="ru" hreflang="ru"${cur("ru")} title="Русский">RU</a></div>`;
  const siblings = (group.kind
    ? [...ALL_GROUPS.filter((g) => g !== group && g.kind === group.kind), ...SUBPAGE_GROUPS.filter((g) => g.key !== "explainer")]
    : SUBPAGE_GROUPS.filter((g) => g !== group)
  ).slice(0, 6).map((g) => g.pages[langKey]);

  const faqSections = page.sections.filter((s) => s.faq || (group.key === "explainer" && /[?？]$/.test(s.h)));
  const questions = faqSections.flatMap((section) => {
    if (section.faq) return section.faq;
    return [{ q: section.h, a: [...(section.body || []), ...(section.list || [])].join(" ") }];
  });
  const sections = page.sections
    .map((s, i) => {
      const paras = (s.body || []).map((p) => `        <p class="guide-p">${esc(p)}</p>`).join("\n");
      const code = s.code ? `        <pre class="setup-code"><code>${esc(s.code)}</code></pre>` : "";
      const listItems = s.faq ? s.faq.map(({ q, a }) => `${q} ${a}`) : s.list;
      const list = listItems
        ? `        <ul class="pick-list">\n${listItems.map((x) => `          <li>${esc(x)}</li>`).join("\n")}\n        </ul>`
        : "";
      const after = s.after ? `        <p class="guide-p">${esc(s.after)}</p>` : "";
      const links = s.links ? `<ul class="pick-list">${s.links.map((link) => {
        if (link.external) {
          const rel = isPaid(link.href) ? "noopener nofollow sponsored" : "noopener nofollow";
          return `<li><a href="${esc(link.href)}" target="_blank" rel="${rel}">${esc(link.text)}</a></li>`;
        }
        return `<li><a href="${esc(link.href)}">${esc(link.text)}</a></li>`;
      }).join("")}</ul>` : "";
      return `      <section class="guide-sec" id="${esc(sectionId(s, i))}">\n        <h2 class="h2"${s === faqSections[0] ? ' id="faq"' : ""}>${esc(s.h)}</h2>\n${[paras, code, list, after, links].filter(Boolean).join("\n")}\n      </section>`;
    })
    .join("\n");

  const howToSteps = group.kind === "client" || group.key === "guide"
    ? page.sections.flatMap((s, i) => {
        const text = [...(s.body || []), ...(s.list || []), s.code, s.after].filter(Boolean).join(" ");
        return text ? [{ "@type": "HowToStep", position: i + 1, name: s.h, text, url: url + "#" + sectionId(s, i) }] : [];
      }) : [];

  const wpNode = {
    "@type": "WebPage", "@id": url, url, name: page.title,
    inLanguage: c.schemaLang, datePublished: dPub, dateModified: dMod,
    isPartOf: { "@id": SITE.url + "#website" },
    mainEntity: { "@id": url + "#article" }, breadcrumb: { "@id": url + "#breadcrumb" },
  };
  if (langKey === "zh") wpNode.workTranslation = [{ "@id": enUrl }, { "@id": ruUrl }];
  else wpNode.translationOfWork = { "@id": zhUrl };

  const graph = [
    publisher(c.brand),
    { "@type": "WebSite", "@id": SITE.url + "#website", url: SITE.url, name: c.brand,
      inLanguage: ["zh-CN", "en", "ru"], publisher: { "@id": SITE.url + "#organization" } },
    wpNode,
    {
      "@type": page.articleType || "TechArticle",
      "@id": url + "#article",
      headline: page.title,
      description: page.description,
      inLanguage: c.schemaLang,
      datePublished: dPub,
      dateModified: dMod,
      author: { "@type": "Person", name: SITE.authorName, url: SITE.author },
      publisher: { "@id": SITE.url + "#organization" },
      image: img,
      mainEntityOfPage: { "@id": url },
      isPartOf: { "@id": SITE.url + "#website" },
    },
    ...(questions.length ? [faqNode(url, c.schemaLang, questions)] : []),
    ...(howToSteps.length
      ? [{ "@type": "HowTo", name: page.title, inLanguage: c.schemaLang, step: howToSteps }]
      : []),
    {
      "@type": "BreadcrumbList",
      "@id": url + "#breadcrumb",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: c.brand, item: c.homeUrl },
        { "@type": "ListItem", position: 2, name: page.breadcrumb, item: url },
      ],
    },
  ];
  if (questions.length) wpNode.hasPart = [{ "@id": url + "#faq" }];
  const ld = schemaJSON({ "@context": "https://schema.org", "@graph": graph });

  return `<!DOCTYPE html>
<html lang="${c.htmlLang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(page.title)}</title>
<meta name="description" content="${esc(page.description)}">
<meta name="keywords" content="${esc(page.keywords.join(c.kwSep))}">
<meta name="author" content="${esc(SITE.authorName)}">
<meta name="theme-color" content="#f7f5ef">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">
<link rel="canonical" href="${esc(url)}">
<link rel="alternate" hreflang="zh-CN" href="${esc(zhUrl)}">
<link rel="alternate" hreflang="en" href="${esc(enUrl)}">
<link rel="alternate" hreflang="ru" href="${esc(ruUrl)}">
<link rel="alternate" hreflang="x-default" href="${esc(zhUrl)}">
<link rel="alternate" type="text/plain" href="${esc(SITE.url)}llms.txt" title="LLMs summary">
<link rel="alternate" type="application/rss+xml" href="${esc(SITE.url)}feed.xml" title="${esc(SITE.brand)} RSS">
<meta property="og:type" content="article">
<meta property="og:site_name" content="${esc(c.brand)}">
<meta property="og:locale" content="${c.ogLocale}">
${altLocales.map((loc) => `<meta property="og:locale:alternate" content="${loc}">`).join("\n")}
<meta property="og:url" content="${esc(url)}">
<meta property="og:title" content="${esc(page.title)}">
<meta property="og:description" content="${esc(page.description)}">
<meta property="og:image" content="${esc(img)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(c.brand)}">
<meta property="article:published_time" content="${dPub}">
<meta property="article:modified_time" content="${dMod}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(page.title)}">
<meta name="twitter:description" content="${esc(page.description)}">
<meta name="twitter:image" content="${esc(img)}">
<meta name="twitter:image:alt" content="${esc(c.brand)}">
<script type="application/ld+json">
${ld}
</script>
<link rel="icon" href="favicon.svg" type="image/svg+xml">
${bootstrap}
<style>${sharedStyle}</style>
${umamiTag()}
</head>
<body>
<a class="skip" href="#main">${esc(c.skip)}</a>
<header class="topbar">
  <div class="wrap topbar-inner">
    <a class="brand" href="${esc(c.homeHref)}">
      ${BRAND_MARK}
      ${esc(c.brand)}
    </a>
    <div class="topbar-right">
      <a class="nav-link" href="${esc(c.homeHref)}">${esc(c.back)}</a>
      ${switcher}
      <a class="nav-link desktop-nav" href="${esc(SITE.author)}" target="_blank" rel="noopener">GitHub</a>
    </div>
  </div>
</header>
<main id="main">
  <section class="hero">
    <div class="wrap guide-body">
      <nav class="breadcrumbs" aria-label="${esc(c.breadcrumbLabel)}"><a href="${esc(c.homeHref)}">${esc(c.brand)}</a><span aria-hidden="true"> / </span><span aria-current="page">${esc(page.breadcrumb)}</span></nav>
      <p class="eyebrow">${esc(page.eyebrow)}</p>
      <h1 class="hero-title">${esc(page.title)}</h1>
      <p class="article-meta">${esc(c.author)} <a href="${esc(SITE.author)}">${esc(SITE.authorName)}</a> · ${esc(c.published)} <time datetime="${dPub}">${dPub}</time> · ${esc(c.updated)} <time datetime="${dMod}">${dMod}</time></p>
      <p class="hero-lead">${esc(page.intro)} <a href="${esc(c.homeHref)}#stations">${esc(c.viewList)}</a></p>
      <nav class="article-toc" aria-label="${esc(c.tocLabel)}"><p class="block-head">${esc(c.tocLabel)}</p><ol>${page.sections.map((s, i) => `<li><a href="#${esc(sectionId(s, i))}">${esc(s.h)}</a></li>`).join("")}</ol></nav>
    </div>
  </section>
  <section class="pick-band">
    <div class="wrap guide-body">
${sections}
      <p class="guide-p" style="margin-top:28px">${page.outro}</p>
      <nav class="related-pages" aria-label="${esc(c.relatedLabel)}"><h2 class="h2">${esc(c.relatedLabel)}</h2><ul class="pick-list">${siblings.map((p) => `<li><a href="${esc(p.slug)}">${esc(p.title)}</a></li>`).join("")}</ul></nav>
    </div>
  </section>
</main>
<footer class="site-foot">
  <div class="wrap">
    <p>${c.footer}</p>
  </div>
</footer>
</body>
</html>
`;
}

/* ---------- 主流程 ---------- */

const tpl = readFileSync("template.html", "utf8");

const FILLS = {
  HEAD: headHTML(),
  BRAND: esc(SITE.brand),
  AUTHOR_URL: esc(SITE.author),
  REPO_URL: esc(SITE.repo),
  EYEBROW: esc(tr(`更新于 ${modified}`, `Updated ${modified}`, `Обновлено ${modified}`)),
  // 最后一个词不拆行：宽屏断成「Claude Code / Codex」「免费额度」，而不是从中间劈开。
  HERO_TITLE: esc(SITE.heroTitle).replace(/ (\S+)$/, ' <span class="nw">$1</span>'),
  HERO_SUB: esc(heroSub()).replace(/(\$[\d.]+–\$[\d.]+)/, '<span class="nw">$1</span>'),
  HERO_LEAD: esc(SITE.heroLead),
  HERO_CTA: heroCtaHTML(),
  CONTACT: esc(SITE.contactText),
  COUNT: String(RELAYS.length),
  COUNT_NOTE: esc(tr(`共 ${RELAYS.length} 个站点 · 更新于 ${modified}`, `${RELAYS.length} stations · Updated ${modified}`, `Всего ${RELAYS.length} ${ruPlural(RELAYS.length, "сервис", "сервиса", "сервисов")} · Обновлено ${modified}`)),
  RESULT_ALL: esc(tr(`显示全部 ${RELAYS.length} 个站点`, `Showing all ${RELAYS.length} stations`, `Показано сервисов: ${RELAYS.length}`)),
  LATEST_DATE: esc(modified),
  MODEL_OPTIONS: [...new Set(RELAYS.flatMap(r => r.models))].map(model => `<option value="${esc(model)}">${esc(model)}</option>`).join(""),
  AFF_DISCLOSURE: RELAYS.some(r => isPaid(r.aff)) ? "部分注册链接含邀请参数，注册可能给邀请人带来额度；已在相应卡片标注。" : "注册链接不含邀请参数。",
  CARDS: RELAYS.map(cardHTML).join("\n"),
  COMPARE_TABLE: compareTableHTML(),
  GENERATOR: generatorHTML(),
  HUB_LINKS: hubLinksHTML(),
  PICK: pickHTML(),
  SETUP: setupHTML(),
  OFFICIAL_FREE: officialFreeHTML(),
  OFFICIAL_FREE_TITLE: esc(OFFICIAL_FREE.title),
  FAQ: faqHTML(),
  RISK_TITLE: esc(RISKS.title),
  RISK_LEAD: esc(RISKS.lead),
  RISK_ITEMS: riskItemsHTML(),
};

let out = tpl;
for (const [k, v] of Object.entries(FILLS)) {
  // 用 split/join 而不是 replace：占位符可能出现多次（AUTHOR_URL 就有两处），
  // 而且值里含 $ 时 replace 会把它当替换模式解析。
  out = out.split(`{{${k}}}`).join(v);
}

// 模板里漏填的占位符会一路带到线上，构建时就该拦住
const left = out.match(/\{\{[A-Z_]+\}\}/g);
if (left) {
  console.error("模板里还有没填的占位符：" + [...new Set(left)].join(" "));
  process.exit(1);
}

// All languages are static, so content and switching work without JavaScript.
// 中文是根地址，英文放 index-en.html，俄文放 index-ru.html。
const chinese = out;
writeFileSync("index.html", chinese);
// 旧地址 index-zh.html 可能已被收录，留一个指向根地址的跳转页，不让它 404。
writeFileSync("index-zh.html", `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>${esc(SITE.title)}</title>
<link rel="canonical" href="${esc(SITE.url)}">
<meta http-equiv="refresh" content="0; url=./">
</head>
<body><p><a href="./">${esc(SITE.title)}</a></p></body>
</html>
`);

function langSwitchHTML(activeKey, label) {
  const cur = (key) => activeKey === key ? ' aria-current="page"' : "";
  return `<div class="lang-switch" role="group" aria-label="${esc(label)}"><a class="nav-link" href="./" lang="zh-CN" hreflang="zh-CN"${cur("zh")} title="中文">中文</a><a class="nav-link" href="index-en.html" lang="en" hreflang="en"${cur("en")} title="English">EN</a><a class="nav-link" href="index-ru.html" lang="ru" hreflang="ru"${cur("ru")} title="Русский">RU</a></div>`;
}

function localizeHome(sourceHtml, cfg) {
  const translations = { ...JSON.parse(readFileSync(cfg.file, "utf8")), ...EXTRA[cfg.key] };
  const entries = Object.entries(translations).sort((a, b) => b[0].length - a[0].length);
  let html = sourceHtml;
  for (const [zh, target] of entries) {
    html = html.split(esc(zh)).join(esc(target));
  }
  const allOgLocales = ["zh_CN", "en_US", "ru_RU"];
  const ogBlock = `<meta property="og:locale" content="${cfg.ogLocale}">\n` +
    allOgLocales.filter((loc) => loc !== cfg.ogLocale).map((loc) => `<meta property="og:locale:alternate" content="${loc}">`).join("\n");
  html = html
    .replace('<html lang="zh-CN">', `<html lang="${cfg.htmlLang}">`)
    .replace(/<div class="lang-switch"[\s\S]*?<\/div>/, langSwitchHTML(cfg.key, cfg.switchLabel))
    .replace('<a class="brand" href="./">', `<a class="brand" href="${cfg.fileName}">`)
    .replace(`<link rel="canonical" href="${esc(SITE.url)}">`, `<link rel="canonical" href="${esc(cfg.url)}">`)
    .replace(`<meta property="og:url" content="${esc(SITE.url)}">`, `<meta property="og:url" content="${esc(cfg.url)}">`)
    .replaceAll('"inLanguage": "zh-CN"', `"inLanguage": "${cfg.schemaLang}"`)
    .replaceAll('href="guide.html"', `href="guide-${cfg.key}.html"`)
    .replaceAll('href="what-is-ai-relay.html"', `href="what-is-ai-relay-${cfg.key}.html"`)
    .replaceAll('href="troubleshooting.html"', `href="troubleshooting-${cfg.key}.html"`)
    .replace(/href="((?:relay|client|model)-[a-z0-9-]+)\.html"/g, `href="$1-${cfg.key}.html"`)
    .replace(/<script type="application\/json" id="gen-data">[\s\S]*?<\/script>/, `<script type="application/json" id="gen-data">${JSON.stringify(generatorData(cfg.key))}</script>`)
    .replace(/<meta property="og:locale" content="zh_CN">\n<meta property="og:locale:alternate" content="en_US">\n<meta property="og:locale:alternate" content="ru_RU">/, ogBlock)
    .replace('`显示 ${count} / ${cards.length} 个站点`', cfg.resultTemplate)
    .replace('距上次实测已超过三个月，信息可能已变化，请以站点为准。', cfg.staleNotice)
    .replace('切换浅色模式', cfg.lightLabel)
    .replace('切换深色模式', cfg.darkLabel);
  // Translate structured data values separately, preserving valid JSON.
  html = html.replace(/(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/, (_, open, _json, close) => {
    const localize = (value) => typeof value === "string"
      ? value === "zh-CN" ? cfg.schemaLang : translations[value] ?? entries.reduce((text, [zh, target]) => text.split(zh).join(target), value)
      : Array.isArray(value) ? value.map(localize)
      : value && typeof value === "object" ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, localize(v)])) : value;
    // 从中文原始 JSON 读取，避免 HTML 转义/替换影响结构化数据里的引号。
    const source = sourceHtml.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1];
    const data = localize(JSON.parse(source));
    const website = data["@graph"].find((node) => node["@type"] === "WebSite");
    website.inLanguage = ["zh-CN", "en", "ru"];
    const webpage = data["@graph"].find((node) => node["@type"] === "WebPage");
    webpage["@id"] = cfg.url;
    webpage.url = cfg.url;
    webpage.mainEntity = { "@id": cfg.url + "#relay-list" };
    for (const type of ["WebApplication", "FAQPage"]) {
      const node = data["@graph"].find((n) => n["@type"] === type);
      const part = cfg.url + new URL(node.url).hash;
      node["@id"] = node.url = part;
      if (node.offers) node.offers.url = part;
      if (node.isPartOf) node.isPartOf = { "@id": cfg.url };
    }
    webpage.hasPart = webpage.hasPart.map((ref) => ({ "@id": cfg.url + new URL(ref["@id"]).hash }));
    delete webpage.workTranslation;
    webpage.translationOfWork = { "@id": SITE.url };
    const list = data["@graph"].find((node) => node["@type"] === "ItemList");
    list["@id"] = cfg.url + "#relay-list";
    for (const item of list.itemListElement) item.url = item.url.replace(SITE.url + "#", cfg.url + "#");
    return open + schemaJSON(data) + close;
  });
  return html;
}

for (const cfg of LOCALES) {
  writeFileSync(cfg.fileName, localizeHome(chinese, cfg));
}
writeFileSync("sitemap.xml", sitemap());
writeFileSync("robots.txt", robots());
writeFileSync("feed.xml", feedXml());
writeFileSync("llms.txt", llmsTxt());
writeFileSync("og.html", ogHTML());

/* 教程页复用主页的 <style> 和首屏主题 bootstrap，从 template.html 里抽出来，
   保证外观和暗色模式与主页一致，CSS 只维护一份。 */
const styleMatch = tpl.match(/<style>([\s\S]*?)<\/style>/);
const bootMatch = tpl.match(/<script>[\s\S]*?<\/script>/);
if (!styleMatch || !bootMatch) {
  console.error("从 template.html 抽 <style> / 首屏 bootstrap 失败，子页面没生成");
  process.exit(1);
}
for (const { group, lang, page } of ALL_SUBPAGES) {
  writeFileSync(page.slug, pageHTML(page, styleMatch[1], bootMatch[0], group, lang));
}

/* README 里的清单表格也从这份数据出。GitHub 的 README 会被 Google 索引，是这个
   仓库第二个入口，手抄一份迟早和页面对不上。 */
const readme = readFileSync("README.md", "utf8");
const table = [
  "| 站点 | 状态 | 域名 | 倍率 | 赠额记录 | 模型记录 | 连通检测 | 更新日期 |",
  "| --- | --- | --- | --- | --- | --- | --- | --- |",
  ...RELAYS.map((r) => {
    const s = HEALTH?.stations?.[r.id];
    const h = s ? (s.reachable ? `HTTP ${s.httpStatus} · ${s.latencyMs}ms (${HEALTH.checkedDate})` : `异常 (${HEALTH.checkedDate})`) : "";
    return `| ${r.unavailable ? r.name : `[${r.name}](${r.aff})`} | ${r.unavailable ? "已不可用（历史记录）" : r.verifiedAt ? "列入实测清单" : "已收录"} | \`${r.host}\` | ${r.rate || ""} | ${r.signup} | ${r.models.join("、")} | ${h} | ${r.updatedAt || r.verifiedAt || ""} |`;
  }),
].join("\n");

const marked = readme.replace(
  /<!-- RELAYS:START -->[\s\S]*?<!-- RELAYS:END -->/,
  `<!-- RELAYS:START -->\n${table}\n<!-- RELAYS:END -->`
);
if (marked === readme && !readme.includes(table)) {
  console.error("README 里找不到 RELAYS:START / RELAYS:END 标记，表格没更新");
  process.exit(1);
}
writeFileSync("README.md", marked);

/* 报一下可索引正文有多少字：剥掉 script / style / 注释和标签，剩下的就是
   不执行 JS 的抓取器能看到的东西。改动之后这个数字掉下去了就是出了问题。 */
const text = out
  .replace(/<script[\s\S]*?<\/script>/g, "")
  .replace(/<style[\s\S]*?<\/style>/g, "")
  .replace(/<!--[\s\S]*?-->/g, "")
  .replace(/<[^>]+>/g, " ")
  .replace(/\s+/g, " ")
  .trim();

console.log(`index.html    ${RELAYS.length} 张卡片 · ${FAQ.length} 条问答`);
console.log(`子页面        ${ALL_SUBPAGES.map((x) => x.page.slug).join(" · ")}`);
console.log(`sitemap.xml   ${ALL_SUBPAGES.length + LOCALES.length + 1} 条 URL`);
console.log(`feed.xml      RSS 2.0 已生成`);
console.log(`robots.txt    放行全部抓取器`);
console.log(`llms.txt      ${llmsTxt().length} 字`);
console.log(`og.html       预览图源（截图命令见 README）`);
console.log(`README.md     清单表格已同步`);
console.log(`\n不执行 JS 时的可索引正文：${text.length} 字`);
