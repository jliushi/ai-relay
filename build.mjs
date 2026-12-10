/* ===========================================================================
   构建脚本：把 data.js 展开成静态 index.html，顺带生成 sitemap.xml、
   robots.txt 和 llms.txt。

   用法：node build.mjs

   为什么不在浏览器端渲染：抓取器多数不执行 JS（百度基本不执行，GPTBot /
   ClaudeBot / PerplexityBot 只读原始 HTML），卡片如果由前端 JS 生成，
   源码里就只有一个空 <ul>，四个站点的名字、倍率、额度一个字都进不去。
=========================================================================== */

import { readFileSync, writeFileSync } from "node:fs";
import { SITE, RELAYS, RISKS, FAQ, SETUP, OFFICIAL_FREE, GUIDE, EXPLAINER, COMPARISON } from "./data.js";

const PAGES = [GUIDE, EXPLAINER, COMPARISON];
const liveRelays = RELAYS.filter((r) => !r.unavailable && !r.pendingVerification);

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const fmtDate = (iso) =>
  iso.replace(/^(\d{4})-(\d{2})-(\d{2})$/, "$1 年 $2 月 $3 日");
const latestDate = RELAYS.reduce((latest, r) => r.verifiedAt > latest ? r.verifiedAt : latest, "1970-01-01");
const isPaid = (aff) => /[?&](?:aff|ref)=/.test(aff);
const money = (n) => "$" + (Number.isInteger(n) ? n : n.toFixed(1));
const shortName = (r) => r.name.replace(/\s*公益站$/, "");
const BRAND_MARK = `<svg class="brand-mark" viewBox="0 0 32 32" fill="none" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#20344a"/><path d="M8 11h10M8 16h7M8 21h5" stroke="#fffefa" stroke-width="2" stroke-linecap="round"/><path d="m20 12-4 10h5l4-10z" fill="#ed9c72"/></svg>`;

/* 构建期才知道的文案（数量、站名、金额）写不进 en.json，生成时顺手登记英文，
   最后和 en.json 合并成一张翻译表。 */
const EXTRA = {};
const tr = (zh, en) => { EXTRA[zh] = en; return zh; };
const EN_URL = SITE.url + "index-en.html";
const modified = latestDate > SITE.updated ? latestDate : SITE.updated;
const pageModified = (page) => page === COMPARISON ? [page.updated, latestDate, SITE.updated].sort().at(-1) : page.updated;
const umamiTag = () => SITE.umamiId ? `<script defer src="https://cloud.umami.is/script.js" data-website-id="${esc(SITE.umamiId)}"></script>` : "";
/* 每个「注册」入口都带统计属性，Umami 按 site / place 拆开计数；没配 umamiId 时属性无副作用。 */
function registerAttrs(r, place) {
  const paid = isPaid(r.aff);
  const label = tr(`${r.name}：${paid ? "通过邀请链接注册" : "前往注册"}（新窗口）`, `${shortName(r)}: ${paid ? "register via referral link" : "register"} (new window)`);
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
  const credits = live.map((r) => relayCredit(r).credit).filter((c) => c !== null);
  if (!credits.length) return tr(`${live.length} 个可用公益站`, `${live.length} available relays`);
  const lo = Math.min(...credits), hi = Math.max(...credits);
  const amount = lo === hi ? money(hi) : `${money(lo)}–${money(hi)}`;
  return tr(`${live.length} 个可用公益站，注册送 ${amount}`, `${live.length} available relays · ${amount} signup credit`);
}

/* 重要须知常驻，不再使用悬停覆盖层。邀请奖励和实测原文保留在原生 details 中。 */
function cardHTML(r, i) {
  const paid = isPaid(r.aff);
  const pending = Boolean(r.pendingVerification);
  const { credit } = relayCredit(r);
  const notes = r.notes?.length ? `<div class="restrictions"><p class="block-head">使用条件与限制</p><ul class="list">${r.notes.map(note => `<li>${esc(note)}</li>`).join("")}</ul></div>` : "";
  const tips = r.tips?.length ? `<ul class="list">${r.tips.map(tip => `<li>${esc(tip)}</li>`).join("")}</ul>` : "";
  const recordDate = pending ? r.recordedAt : r.verifiedAt;
  const recordMeta = pending
    ? `${tr("收录于", "Listed on")} <time datetime="${esc(recordDate)}">${esc(recordDate)}</time><br>${tr("用户提交 · 待实测", "User-submitted · pending test")}`
    : `实测于 <time datetime="${esc(recordDate)}">${esc(recordDate)}</time>`;
  const inviteText = r.invite || (pending ? tr("邀请奖励规则尚未核验。", "Referral rewards have not been verified.") : "没有邀请奖励。");
  const disclosure = pending
    ? tr("信息来源与实测状态", "Source and verification status")
    : tr("邀请规则与实测记录", "Referral rules and test records");
  const record = pending
    ? `<p class="tested">${esc(r.tested)}</p>`
    : `<p class="tested">实测记录：${esc(r.tested)}</p>`;
  const cta = r.unavailable
    ? `<span class="cta" aria-disabled="true">不可用</span>`
    : `<a class="cta" ${registerAttrs(r, "card")}>${esc(pending ? tr(`查看 ${shortName(r)} 注册页`, `Open ${shortName(r)} signup`) : credit === null ? tr(`注册 ${shortName(r)}`, `Register ${shortName(r)}`) : tr(`领 ${money(credit)} · 注册 ${shortName(r)}`, `Get ${money(credit)} · Register ${shortName(r)}`))} <span aria-hidden="true">↗</span></a>`;
  return `        <li class="card${r.unavailable ? " unavailable" : pending ? " pending" : r.id === "agentrouter" ? " featured" : ""}" id="relay-${esc(r.id)}" data-verified="${esc(r.verifiedAt || "")}" data-models="${esc(JSON.stringify(r.models))}">
          <div class="card-main">
            <header class="card-head"><div><h3 class="name">${esc(r.name)}</h3><p class="host">${esc(r.host)}</p></div>${pending ? `<span class="card-status">${tr("待实测", "Pending test")}</span>` : `<span class="card-index" aria-hidden="true">${String(i + 1).padStart(2, "0")}</span>`}</header>
${r.fit && !r.unavailable && !pending ? `            <p class="card-fit">${esc(r.fit)}</p>` : ""}
            <ul class="models" aria-label="记录中的模型">${r.models.map(model => `<li class="model">${esc(model)}</li>`).join("")}</ul>
            <div class="credit-line"><span class="credit-value">${credit === null ? "未记录" : esc(money(credit))}</span><span class="credit-label">${pending ? tr("用户提交额度 · 待核验", "Submitted credit · unverified") : "注册赠额"}</span><span class="rate">${esc(r.rate)}</span></div>
            <p class="signup-note">${r.unavailable ? "不可用 · 以下为历史记录" : esc(r.signup)}</p>
            <dl class="card-facts"><div><dt>工具接入</dt><dd>${esc(r.tools)}</dd></div><div><dt>注册条件</dt><dd>${esc(r.eligibility)}</dd></div></dl>
${[notes, tips].filter(Boolean).join("\n")}
            <details class="card-details"><summary>${disclosure}</summary><p>${esc(inviteText)}</p>${record}</details>
          </div>
          <footer class="foot"><div class="card-footer-row"><p class="meta">${recordMeta}<br>${paid ? "邀请链接 · 注册可能给邀请人带来额度" : "不含邀请参数"}</p>${cta}</div></footer>
        </li>`;
}

/* 首屏清单：落地第一眼就能看到有哪些站、送多少、点哪里注册。按折算额度排序，
   折算的前提写在清单底部；注册条件和「仅 Claude Code」这类硬限制跟着每一行走。 */
const claudeOnly = (r) => /不支持\s*Codex|只支持\s*Claude Code/.test([r.tools, ...(r.notes || [])].join(" "));
const needsProxy = (r) => (r.notes || []).some((note) => note.includes("科学上网"));

function pickRowHTML({ r, mult, credit }, i) {
  const tags = [
    ...r.models.map((m) => `<li class="tag">${esc(m)}</li>`),
    r.pendingVerification ? `<li class="tag tag-pending">${esc(tr("用户提交 · 待实测", "User-submitted · pending test"))}</li>` : "",
    r.newAccountOk ? `<li class="tag tag-ok">${esc(tr("新账号可用", "New accounts OK"))}</li>` : "",
    claudeOnly(r) ? `<li class="tag tag-warn">仅 Claude Code</li>` : "",
    needsProxy(r) ? `<li class="tag tag-warn">需科学上网</li>` : "",
  ].join("");
  const rate = r.pendingVerification ? tr("倍率待核验", "Rate unverified") : mult === null ? "倍率未记录" : `${mult}x 倍率`;
  const cta = credit === null ? "注册" : tr(`注册领 ${money(credit)}`, `Register for ${money(credit)}`);
  const rowCta = r.unavailable
    ? `<span class="pick-cta" aria-disabled="true">不可用</span>`
    : `<a class="pick-cta" ${registerAttrs(r, "pick")}>${esc(r.pendingVerification ? tr("查看注册页", "Open signup page") : cta)} <span aria-hidden="true">↗</span></a>`;
  const condition = r.unavailable
    ? "不可用 · 以下为历史记录"
    : r.pendingVerification
      ? tr("用户提供信息，尚未完成注册与调用实测", "User-submitted information; signup and API calls not tested")
      : r.fit || r.eligibility;
  return `          <li class="pick-row${r.unavailable ? " unavailable" : r.pendingVerification ? " pending" : r.id === "agentrouter" ? " featured" : ""}">
            <span class="pick-rank" aria-hidden="true">${i + 1}</span>
            <div class="pick-info">
              <h3 class="pick-name"><a href="#relay-${esc(r.id)}">${esc(shortName(r))}</a><span class="pick-host">${esc(r.host)}</span></h3>
              <ul class="pick-tags" aria-label="模型与限制">${tags}</ul>
              <p class="pick-cond">${esc(condition)}</p>
            </div>
            <p class="pick-credit"><strong class="numeric">${credit === null ? "—" : esc(money(credit))}</strong><span>${r.pendingVerification ? tr("用户提交额度 · 待核验", "Submitted credit · unverified") : `注册送 · ${esc(rate)}`}</span>${!r.pendingVerification && /邀请/.test(r.signup) ? `<span>需走邀请链接</span>` : ""}</p>
            ${rowCta}
          </li>`;
}

/* 可用的站排在前面，已不可用的收进折叠的「历史记录」，首屏只剩真正能点的选项。 */
function pickHTML() {
  const ranked = rankRelays();
  const live = ranked.filter((x) => !x.r.unavailable && !x.r.pendingVerification);
  const pending = ranked.filter((x) => x.r.pendingVerification);
  const gone = ranked.filter((x) => x.r.unavailable);
  const rows = (list, offset) => list.map((x, i) => pickRowHTML(x, offset + i)).join("\n");
  const pendingSection = pending.length
    ? `<div class="pick-pending"><h3 class="pick-pending-title">${esc(tr(`用户提交 · 待实测（${pending.length} 个）`, `User-submitted · pending test (${pending.length})`))}</h3><p class="pick-pending-lead">${esc(tr("以下注册链接可打开；额度、模型与使用条件尚未由本站独立核验。", "Signup links are available; credits, models and requirements have not been independently verified."))}</p><ol class="pick-rows">${rows(pending, live.length)}</ol></div>`
    : "";
  const history = gone.length
    ? `
        <details class="pick-history">
          <summary>${esc(tr(`历史记录（${gone.length} 个已不可用）`, `History (${gone.length} unavailable)`))}</summary>
          <ol class="pick-rows">
${rows(gone, live.length + pending.length)}
          </ol>
        </details>`
    : "";
  const paid = RELAYS.some((r) => isPaid(r.aff)) ? esc(tr("注册链接含邀请参数。", "Registration links include referral parameters.")) : "";
  return `        <div class="pick-head"><h2 class="pick-title" id="pick-title">${esc(tr(`${live.length} 个可用站点`, `${live.length} available stations`))}</h2></div>
        <ol class="pick-rows">
${rows(live, 0)}
        </ol>${pendingSection}${history}
        <p class="pick-foot">${paid}<a href="#stations">看每个站的详细条件 ↓</a></p>`;
}

/* 首屏主按钮：直达排第一的可用站。第一名对账号有门槛时，再给一个「新账号可用」的备选。 */
function heroCtaHTML() {
  const live = liveRelays;
  const main = live[0];
  if (!main) return "";
  const { credit } = relayCredit(main);
  const label = credit === null
    ? tr(`注册 ${shortName(main)}`, `Register ${shortName(main)}`)
    : tr(`领 ${money(credit)} 额度 · 注册 ${shortName(main)}`, `Get ${money(credit)} credit · Register ${shortName(main)}`);
  const alt = main.newAccountOk ? null : live.find((r) => r !== main && r.newAccountOk);
  const altLine = alt
    ? `
          <p class="hero-alt">${esc(tr("新注册的账号？", "New account?"))} <a ${registerAttrs(alt, "hero-alt")}>${esc(tr(`${shortName(alt)} 注册即可用`, `${shortName(alt)}: no account requirements`))} <span aria-hidden="true">↗</span></a></p>`
    : "";
  return `<div class="hero-cta">
          <a class="btn-hero" ${registerAttrs(main, "hero")}>${esc(label)} <span aria-hidden="true">↗</span></a>${altLine}
        </div>`;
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
      inLanguage: "zh-CN",
      publisher: { "@id": person["@id"] },
    },
    person,
    {
      "@type": "WebPage",
      "@id": SITE.url,
      url: SITE.url,
      name: SITE.title,
      description: SITE.description,
      inLanguage: "zh-CN",
      isPartOf: { "@id": SITE.url + "#website" },
      mainEntity: { "@id": SITE.url + "#relay-list" },
      datePublished: dPub,
      dateModified: dMod,
      author: { "@id": person["@id"] },
      publisher: { "@id": person["@id"] },
      primaryImageOfPage: { "@type": "ImageObject", url: img, width: 1200, height: 630 },
      keywords: SITE.keywords.join("，"),
      about: [
        { "@type": "Thing", name: "AI 公益站" },
        { "@type": "Thing", name: "AI 中转站" },
      ],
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
    {
      "@type": "FAQPage",
      mainEntity: FAQ.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    },
  ];

  return `<script type="application/ld+json">
${JSON.stringify({ "@context": "https://schema.org", "@graph": graph }, null, 2)}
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
<link rel="alternate" hreflang="x-default" href="${esc(SITE.url)}">${verify.length ? "\n" + verify.join("\n") : ""}
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(SITE.brand)}">
<meta property="og:locale" content="zh_CN">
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
    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE.url}"/>`;

const sitemap = () => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${[SITE.url, EN_URL].map((loc) => `  <url>
    <loc>${loc}</loc>
    <lastmod>${modified}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>${loc === SITE.url ? "1.0" : "0.9"}</priority>
${alternates}
  </url>`).join("\n")}
${PAGES.map((p) => `  <url>
    <loc>${SITE.url}${p.slug}</loc>
    <lastmod>${pageModified(p)}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
  </url>`).join("\n")}
</urlset>
`;

/* 不拦任何抓取器，包括 GPTBot / ClaudeBot / PerplexityBot ——
   这一页的目的就是被它们读到并引用。 */
const robots = () => `User-agent: *
Allow: /

Sitemap: ${SITE.url}sitemap.xml
`;

/* llms.txt：给大模型读的站点摘要（llmstxt.org 的约定）。抓取器拿它当索引，
   比让模型自己从 HTML 里猜要准。内容从同一份 data.js 出，不会和页面对不上。 */
const llmsTxt = () => `# ${SITE.brand}

> ${SITE.description}

页面地址：${SITE.url}
配置教程：${SITE.url}${GUIDE.slug}
公益站是什么（科普）：${SITE.url}${EXPLAINER.slug}
AgentRouter 与 artbloom 对比：${SITE.url}${COMPARISON.slug}
英文版：${EN_URL}
最近更新：${modified}

## 收录标准与免责

${RISKS.lead}

${RISKS.items.map((r) => `- **${r.head}**：${r.body}`).join("\n")}

部分注册链接含邀请参数，卡片页脚已标注。待实测条目的资料来源与状态会单独注明。

## 站点清单（共 ${RELAYS.length} 个）

${RELAYS.map((r) => `### ${r.name}

- 状态：${r.unavailable ? "不可用；以下为历史记录，不作为当前注册建议" : r.pendingVerification ? "待实测；推广信息来自用户提交或注册页提示，不作为本站实测结论" : "列入已实测清单；以实测日期与当前公告为准"}
- 域名：${r.host}
- 工具接入：${r.tools}
- 注册条件：${r.eligibility}
- 倍率：${r.rate}
- ${r.unavailable ? "历史赠额" : r.pendingVerification ? "用户提交的赠额/宣传" : "注册赠额"}：${r.signup}${r.invite ? `\n- 邀请奖励：${r.invite}` : ""}
- 记录中的模型：${r.models.join("、")}
- ${r.pendingVerification ? "收录说明" : "实测"}：${r.tested}
- ${r.pendingVerification ? "收录日期" : "实测日期"}：${r.pendingVerification ? r.recordedAt : r.verifiedAt}${r.notes?.length ? `\n- 须知：${r.notes.join("；")}` : ""}${
      r.tips?.length ? `\n- 使用提示：${r.tips.join("；")}` : ""
    }`).join("\n\n")}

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
`;
/* ---------- og.html ----------
   社交分享和部分 AI 抓取器要一张 1200x630 的预览图。这里生成的是那张图的
   HTML 源，内容跟着 data.js 走，所以站点增减之后图不会和页面对不上。
   转成 og.png 要跑一次截图命令（见 README），构建本身不依赖浏览器。 */
function ogHTML() {
  const latest = RELAYS.reduce((a, r) => (r.verifiedAt > a ? r.verifiedAt : a), "1970-01-01");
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
  .row { margin-top: 46px; display: flex; gap: 12px; flex-wrap: wrap; }
  .chip {
    padding: 9px 20px; border: 1px solid #d8dbd7; border-radius: 999px;
    font-size: 22px; color: #20344a; background: #fffefa;
  }
  .foot {
    margin-top: 52px; display: flex; justify-content: space-between;
    font-size: 22px; color: #5c6670;
  }
</style>
</head>
<body>
  <div class="og">
    <p class="eyebrow">${esc(SITE.brand)} · 实测清单</p>
    <h1>${esc(SITE.heroTitle)}</h1>
    <p class="lead">${esc(heroSub())}</p>
    <div class="row">${rankRelays().filter(({ r }) => !r.unavailable && !r.pendingVerification).map(({ r, credit }) => `<span class="chip">${esc(shortName(r))}${credit === null ? "" : ` · ${esc(money(credit))}`}</span>`).join("")}</div>
    <div class="foot">
      <span>${esc(SITE.url.replace(/^https?:\/\//, "").replace(/\/$/, ""))}</span>
      <span>实测于 ${esc(fmtDate(latest))}</span>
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
function comparisonHTML(ids) {
  const relays = ids.map((id) => {
    const relay = RELAYS.find((r) => r.id === id);
    if (!relay) throw new Error(`对比页引用了不存在的站点：${id}`);
    return relay;
  });
  const rows = [
    ["清单状态", (r) => r.unavailable ? "已不可用，仅保留历史记录" : "列入可用清单"],
    ["注册条件", (r) => r.eligibility],
    ["工具接入记录", (r) => r.tools],
    ["注册赠额记录", (r) => r.signup],
    ["模型记录", (r) => r.models.join("、")],
    ["最后实测 / 收录日期", (r) => r.pendingVerification ? `待实测 · 收录于 ${r.recordedAt}` : r.verifiedAt],
    ["实测 / 收录说明", (r) => r.tested],
  ];
  return `<p class="comparison-hint">左右滑动表格，查看两个站点的完整记录 →</p>
        <div class="comparison-scroll" role="region" aria-label="站点对照表，可横向滚动" tabindex="0">
        <table class="comparison-table"><caption>注册条件、工具支持与实测记录</caption>
          <thead><tr><th scope="col">对比项</th>${relays.map((r) => `<th scope="col"><a href="./#relay-${esc(r.id)}">${esc(shortName(r))}</a></th>`).join("")}</tr></thead>
          <tbody>${rows.map(([label, value]) => `<tr><th scope="row">${label}</th>${relays.map((r) => `<td>${esc(value(r))}</td>`).join("")}</tr>`).join("\n")}</tbody>
        </table></div>`;
}

function pageHTML(page, sharedStyle, bootstrap) {
  const url = SITE.url + page.slug;
  const img = SITE.url + "og.png";
  const dMod = pageModified(page);
  const dPub = page.published;
  const sectionId = (s, i) => s.id || `section-${i + 1}`;

  const sections = page.sections
    .map((s, i) => {
      const paras = (s.body || []).map((p) => `        <p class="guide-p">${esc(p)}</p>`).join("\n");
      const code = s.code ? `        <pre class="setup-code"><code>${esc(s.code)}</code></pre>` : "";
      const list = s.list
        ? `        <ul class="pick-list">\n${s.list.map((x) => `          <li>${esc(x)}</li>`).join("\n")}\n        </ul>`
        : "";
      const after = s.after ? `        <p class="guide-p">${esc(s.after)}</p>` : "";
      const table = s.compareRelays ? comparisonHTML(s.compareRelays) : "";
      const links = s.links ? `<ul class="pick-list">${s.links.map((link) => `<li><a href="${esc(link.href)}">${esc(link.text)}</a></li>`).join("")}</ul>` : "";
      return `      <section class="guide-sec" id="${esc(sectionId(s, i))}">\n        <h2 class="h2">${esc(s.h)}</h2>\n${[paras, table, code, list, after, links].filter(Boolean).join("\n")}\n      </section>`;
    })
    .join("\n");

  const howToSteps = page.sections
    .filter((s) => s.code)
    .map((s, i) => ({ "@type": "HowToStep", position: i + 1, name: s.h, text: [...(s.body || []), s.after].filter(Boolean).join(" ") }));

  const graph = [
    { "@type": "WebSite", "@id": SITE.url + "#website", url: SITE.url, name: SITE.brand, inLanguage: ["zh-CN", "en"] },
    {
      "@type": "WebPage", "@id": url, url, name: page.title,
      inLanguage: "zh-CN", isPartOf: { "@id": SITE.url + "#website" },
      mainEntity: { "@id": url + "#article" }, breadcrumb: { "@id": url + "#breadcrumb" },
    },
    {
      "@type": page.articleType || "TechArticle",
      "@id": url + "#article",
      headline: page.title,
      description: page.description,
      inLanguage: "zh-CN",
      datePublished: dPub,
      dateModified: dMod,
      author: { "@type": "Person", name: SITE.authorName, url: SITE.author },
      publisher: { "@type": "Person", name: SITE.authorName, url: SITE.author },
      image: img,
      mainEntityOfPage: { "@id": url },
      isPartOf: { "@id": SITE.url + "#website" },
    },
    ...(howToSteps.length
      ? [{ "@type": "HowTo", name: "在 Claude Code / Codex 中配置 AI 公益站", inLanguage: "zh-CN", step: howToSteps }]
      : []),
    {
      "@type": "BreadcrumbList",
      "@id": url + "#breadcrumb",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: SITE.brand, item: SITE.url },
        { "@type": "ListItem", position: 2, name: page.breadcrumb, item: url },
      ],
    },
  ];
  const ld = JSON.stringify({ "@context": "https://schema.org", "@graph": graph }, null, 2);

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(page.title)}</title>
<meta name="description" content="${esc(page.description)}">
<meta name="keywords" content="${esc(page.keywords.join("，"))}">
<meta name="author" content="${esc(SITE.authorName)}">
<meta name="theme-color" content="#f7f5ef">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">
<link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="${esc(SITE.brand)}">
<meta property="og:locale" content="zh_CN">
<meta property="og:url" content="${esc(url)}">
<meta property="og:title" content="${esc(page.title)}">
<meta property="og:description" content="${esc(page.description)}">
<meta property="og:image" content="${esc(img)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(SITE.brand)}">
<meta property="article:published_time" content="${dPub}">
<meta property="article:modified_time" content="${dMod}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(page.title)}">
<meta name="twitter:description" content="${esc(page.description)}">
<meta name="twitter:image" content="${esc(img)}">
<meta name="twitter:image:alt" content="${esc(SITE.brand)}">
<script type="application/ld+json">
${ld}
</script>
<link rel="icon" href="favicon.svg" type="image/svg+xml">
${bootstrap}
<style>${sharedStyle}</style>
${umamiTag()}
</head>
<body>
<a class="skip" href="#main">跳到主要内容</a>
<header class="topbar">
  <div class="wrap topbar-inner">
    <a class="brand" href="./">
      ${BRAND_MARK}
      ${esc(SITE.brand)}
    </a>
    <div class="topbar-right">
      <a class="nav-link" href="./">← 返回清单</a>
      <a class="nav-link desktop-nav" href="${esc(SITE.author)}" target="_blank" rel="noopener">GitHub</a>
    </div>
  </div>
</header>
<main id="main">
  <section class="hero">
    <div class="wrap guide-body">
      <nav class="breadcrumbs" aria-label="面包屑"><a href="./">${esc(SITE.brand)}</a><span aria-hidden="true"> / </span><span aria-current="page">${esc(page.breadcrumb)}</span></nav>
      <p class="eyebrow">${esc(page.eyebrow)}</p>
      <h1 class="hero-title">${esc(page.title)}</h1>
      <p class="article-meta">作者 <a href="${esc(SITE.author)}">${esc(SITE.authorName)}</a> · 发布于 <time datetime="${dPub}">${dPub}</time> · 内容更新于 <time datetime="${dMod}">${dMod}</time></p>
      <p class="hero-lead">${esc(page.intro)} <a href="./#stations">去看清单 →</a></p>
      <nav class="article-toc" aria-label="本文目录"><p class="block-head">本文目录</p><ol>${page.sections.map((s, i) => `<li><a href="#${esc(sectionId(s, i))}">${esc(s.h)}</a></li>`).join("")}</ol></nav>
    </div>
  </section>
  <section class="pick-band">
    <div class="wrap guide-body">
${sections}
      <p class="guide-p" style="margin-top:28px">${page.outro}</p>
      <nav class="related-pages" aria-label="相关阅读"><h2 class="h2">相关阅读</h2><ul class="pick-list">${PAGES.filter((p) => p !== page).map((p) => `<li><a href="${esc(p.slug)}">${esc(p.title)}</a></li>`).join("")}</ul></nav>
    </div>
  </section>
</main>
<footer class="site-foot">
  <div class="wrap">
    <p>本页仅汇总公开信息与个人实测结果，不代表任何形式的担保或推荐承诺。源码在 <a href="${esc(SITE.repo)}" target="_blank" rel="noopener">GitHub</a>。</p>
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
  EYEBROW: esc(tr(`实测更新于 ${latestDate}`, `Last tested ${latestDate}`)),
  // 最后一个词不拆行：宽屏断成「Claude Code / Codex」「免费额度」，而不是从中间劈开。
  HERO_TITLE: esc(SITE.heroTitle).replace(/ (\S+)$/, ' <span class="nw">$1</span>'),
  HERO_SUB: esc(heroSub()).replace(/(\$[\d.]+–\$[\d.]+)/, '<span class="nw">$1</span>'),
  HERO_LEAD: esc(SITE.heroLead),
  HERO_CTA: heroCtaHTML(),
  CONTACT: esc(SITE.contactText),
  COUNT: String(RELAYS.length),
  COUNT_NOTE: esc(tr(`共 ${RELAYS.length} 条站点记录 · 已实测站最近测试于 ${latestDate}`, `${RELAYS.length} station records · Latest verified test ${latestDate}`)),
  RESULT_ALL: esc(tr(`显示全部 ${RELAYS.length} 条记录`, `Showing all ${RELAYS.length} records`)),
  LATEST_DATE: esc(latestDate),
  MODEL_OPTIONS: [...new Set(RELAYS.flatMap(r => r.models))].map(model => `<option value="${esc(model)}">${esc(model)}</option>`).join(""),
  AFF_DISCLOSURE: RELAYS.some(r => isPaid(r.aff)) ? "部分注册链接含邀请参数，注册可能给邀请人带来额度；已在相应卡片标注。" : "注册链接不含邀请参数。",
  CARDS: RELAYS.map(cardHTML).join("\n"),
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

// Both languages are static, so content and switching work without JavaScript.
// 中文是根地址（搜索流量几乎都是中文关键词），英文放 index-en.html。
const translations = { ...JSON.parse(readFileSync("en.json", "utf8")), ...EXTRA };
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
for (const [zh, en] of Object.entries(translations).sort((a, b) => b[0].length - a[0].length)) {
  out = out.split(esc(zh)).join(esc(en));
}
out = out.replace('<html lang="zh-CN">', '<html lang="en">')
  .replace('href="index-en.html" lang="en">English', 'href="./" lang="zh-CN">中文')
  .replace('<a class="brand" href="./">', '<a class="brand" href="index-en.html">')
  .replace(`<link rel="canonical" href="${esc(SITE.url)}">`, `<link rel="canonical" href="${esc(EN_URL)}">`)
  .replace(`<meta property="og:url" content="${esc(SITE.url)}">`, `<meta property="og:url" content="${esc(EN_URL)}">`)
  .replaceAll('"inLanguage": "zh-CN"', '"inLanguage": "en"')
  .replace('content="zh_CN"', 'content="en_US"')
  .replace('`显示 ${count} / ${cards.length} 个站点`', '`Showing ${count} / ${cards.length} stations`')
  .replace('距上次实测已超过三个月，信息可能已变化，请以站点为准。', 'Last tested over three months ago. Information may have changed; check the station.')
  .replace('切换浅色模式', 'Switch to light mode')
  .replace('切换深色模式', 'Switch to dark mode');
// Translate structured data values separately, preserving valid JSON.
out = out.replace(/(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/, (_, open, json, close) => {
  const entries = Object.entries(translations).sort((a, b) => b[0].length - a[0].length);
  const localize = value => typeof value === "string"
    ? value === "zh-CN" ? "en" : translations[value] ?? entries.reduce((text, [zh, en]) => text.split(zh).join(en), value)
    : Array.isArray(value) ? value.map(localize)
    : value && typeof value === "object" ? Object.fromEntries(Object.entries(value).map(([key, val]) => [key, localize(val)])) : value;
  // 从中文原始 JSON 读取，避免 HTML 转义/替换影响结构化数据里的引号。
  const source = chinese.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1];
  const data = localize(JSON.parse(source));
  const webpage = data["@graph"].find((node) => node["@type"] === "WebPage");
  webpage["@id"] = EN_URL;
  webpage.url = EN_URL;
  webpage.mainEntity = { "@id": EN_URL + "#relay-list" };
  const list = data["@graph"].find((node) => node["@type"] === "ItemList");
  list["@id"] = EN_URL + "#relay-list";
  for (const item of list.itemListElement) item.url = item.url.replace(SITE.url + "#", EN_URL + "#");
  return open + JSON.stringify(data, null, 2) + close;
});
writeFileSync("index-en.html", out);
writeFileSync("sitemap.xml", sitemap());
writeFileSync("robots.txt", robots());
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
for (const page of PAGES) {
  writeFileSync(page.slug, pageHTML(page, styleMatch[1], bootMatch[0]));
}

/* README 里的清单表格也从这份数据出。GitHub 的 README 会被 Google 索引，是这个
   仓库第二个入口，手抄一份迟早和页面对不上。 */
const readme = readFileSync("README.md", "utf8");
const table = [
  "| 站点 | 状态 | 域名 | 倍率 | 赠额记录 | 模型记录 | 实测/收录日期 |",
  "| --- | --- | --- | --- | --- | --- | --- |",
  ...RELAYS.map((r) =>
    `| ${r.unavailable ? r.name : `[${r.name}](${r.aff})`} | ${r.unavailable ? "已不可用（历史记录）" : r.pendingVerification ? "待实测（用户提交信息）" : "列入已实测清单"} | \`${r.host}\` | ${r.rate} | ${r.signup} | ${r.models.join("、")} | ${r.pendingVerification ? `待实测 · ${r.recordedAt}` : r.verifiedAt} |`
  ),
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
console.log(`子页面        ${PAGES.map((p) => p.slug).join(" · ")}`);
console.log(`sitemap.xml   ${PAGES.length + 2} 条 URL`);
console.log(`robots.txt    放行全部抓取器`);
console.log(`llms.txt      ${llmsTxt().length} 字`);
console.log(`og.html       预览图源（截图命令见 README）`);
console.log(`README.md     清单表格已同步`);
console.log(`\n不执行 JS 时的可索引正文：${text.length} 字`);
