import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { RELAYS, SETUP, GUIDE, EXPLAINER, FAQ, SITE } from "../data.js";
import { SUBPAGE_GROUPS } from "../subpages.js";

const root = fileURLToPath(new URL("../", import.meta.url));
execFileSync(process.execPath, ["build.mjs"], { cwd: root, stdio: "inherit" });
const read = name => readFileSync(new URL("../" + name, import.meta.url), "utf8");
const esc = value => String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
const html = read("index.html");
const htmlEn = read("index-en.html");
const htmlRu = read("index-ru.html");
const graph = source => JSON.parse(source.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])["@graph"];
for (const name of ["index.html", GUIDE.slug, EXPLAINER.slug]) {
  const source = read(name);
  assert.ok(!/\{\{[A-Z_]+\}\}/.test(source), `${name}: unresolved placeholder`);
  assert.equal((source.match(/<h1\b/g) || []).length, 1, `${name}: one h1`);
  assert.ok(source.includes('<html lang="zh-CN">'));
  assert.ok(source.includes('<link rel="canonical"'));
  assert.ok(graph(source).length > 0);
}
assert.ok(htmlEn.includes('<html lang="en">'));
assert.ok(htmlEn.includes(`<link rel="canonical" href="${SITE.url}index-en.html">`), "English page has its own canonical");
assert.ok(htmlRu.includes('<html lang="ru">'));
assert.ok(htmlRu.includes(`<link rel="canonical" href="${SITE.url}index-ru.html">`), "Russian page has its own canonical");
for (const lang of ["zh-CN", "en", "ru", "x-default"]) {
  assert.ok(html.includes(`hreflang="${lang}"`), `zh hreflang ${lang}`);
  assert.ok(htmlEn.includes(`hreflang="${lang}"`), `en hreflang ${lang}`);
  assert.ok(htmlRu.includes(`hreflang="${lang}"`), `ru hreflang ${lang}`);
}
assert.ok(read("index-zh.html").includes('http-equiv="refresh"'), "old zh URL redirects to root");

// 首屏主按钮直达第一个可用站，且带统计属性
const live = RELAYS.filter(relay => !relay.unavailable && Boolean(relay.verifiedAt));
const hero = html.match(/<a class="btn-hero"[^>]*>/)?.[0] ?? "";
assert.ok(hero.includes(`href="${esc(live[0].aff)}"`), "hero button points at first live relay");
assert.ok(hero.includes('data-umami-event="register"'));
// 第一个站对账号有门槛时，必须给出新账号可用的备选
if (!live[0].newAccountOk) {
  const alt = RELAYS.find(relay => !relay.unavailable && relay !== live[0] && relay.newAccountOk);
  assert.ok(alt, "need a new-account-friendly alternative");
  assert.ok(/<p class="hero-alt">[\s\S]*?<\/p>/.exec(html)[0].includes(esc(alt.aff)));
}
// 不可用的站收进折叠的历史记录，不占清单主体
const mainList = html.match(/<ol class="pick-rows">([\s\S]*?)<\/ol>/)[1];
for (const relay of RELAYS.filter(relay => relay.unavailable)) assert.ok(!mainList.includes(esc(relay.host)), `${relay.id} not in main pick list`);
const listed = RELAYS.filter(relay => !relay.unavailable);
for (const relay of listed) assert.ok(mainList.includes(esc(relay.host)), `${relay.id} appears in the directory list`);
assert.ok(html.includes(`${listed.length} 个公益站`), "directory count includes all listed stations");
if (RELAYS.some(relay => relay.unavailable)) assert.ok(html.includes('class="pick-history"'));
else assert.ok(!html.includes('class="pick-history"'));
// 倍率解释已删除
for (const gone of ["倍率是什么", "等效额度", "等效可用量"]) for (const [name, source] of [["index", html], ["llms", read("llms.txt")]]) assert.ok(!source.includes(gone), `${name}: ${gone}`);
assert.ok(!FAQ.some(item => item.q.includes("倍率")));
// 统计 id 配了之后脚本必须出现
if (SITE.umamiId) assert.ok(html.includes(`data-website-id="${esc(SITE.umamiId)}"`));
const sitemap = read("sitemap.xml");
assert.deepEqual(graph(html).map(node => node["@type"]), ["WebSite", "Person", "Organization", "WebPage", "HowTo", "ItemList", "FAQPage", "WebApplication"]);
const itemList = graph(html).find(node => node["@type"] === "ItemList");
assert.equal(itemList.numberOfItems, live.length, "recommendation schema counts verified, available relays only");
assert.deepEqual(itemList.itemListElement.map(item => item.url), live.map(relay => `${SITE.url}#relay-${relay.id}`));
const checkedDate = JSON.parse(read("status.json")).checkedDate;
const latest = [SITE.updated, checkedDate, ...RELAYS.flatMap(r => [r.verifiedAt || "", r.updatedAt || ""])].sort().at(-1);
assert.ok(html.includes(`共 ${RELAYS.length} 个站点 · 更新于 ${latest}`), "inventory shows latest content or health date");
assert.equal(graph(html).find(n => n["@type"] === "WebPage").dateModified, latest);
assert.ok(!html.includes('class="pick-pending"'), "directory has no separate status section");
const removedCopy = [
  "用户提交 · 待实测",
  "待实测",
  "用户提供信息，尚未完成注册与调用实测",
  "用户提交额度 · 待核验",
  "倍率待核验",
  "尚未由本站独立核验",
  "User-submitted · pending test",
  "Pending test",
  "Submitted credit · unverified",
  "not been independently verified",
];
for (const source of [html, htmlEn, htmlRu]) {
  for (const phrase of removedCopy) assert.ok(!source.includes(phrase), `removed copy is absent: ${phrase}`);
}
for (const relay of listed.filter(relay => !relay.verifiedAt)) {
  assert.ok(mainList.includes(`href="${esc(relay.aff)}"`), `${relay.id}: signup link is in the main list`);
  assert.ok(html.includes(esc(relay.signup)), `${relay.id}: requested promotional text is shown`);
  assert.ok(htmlEn.includes(esc(relay.aff)), `${relay.id}: English signup link is retained`);
  assert.ok(htmlRu.includes(esc(relay.aff)), `${relay.id}: Russian signup link is retained`);
}
const englishClaims = {
  chatflowsai: "$200 signup credit · Free community relay, $100 daily check-in credit",
  omniai: "$1,000 signup credit · Free community relay, $100 daily check-in credit",
  "12zx": "Free community relay · $100 daily check-in credit",
  openminds: "Free community relay · $100 daily check-in credit",
};
const russianClaims = {
  chatflowsai: "$200 при регистрации · Бесплатный сервис, $100 за ежедневный чек-ин",
  omniai: "$1,000 при регистрации · Бесплатный сервис, $100 за ежедневный чек-ин",
  "12zx": "Бесплатный сервис · $100 за ежедневный чек-ин",
  openminds: "Бесплатный сервис · $100 за ежедневный чек-ин",
};
for (const relay of listed.filter(relay => !relay.verifiedAt)) {
  assert.ok(htmlEn.includes(englishClaims[relay.id]), `${relay.id}: English promotional text is shown`);
  assert.ok(htmlRu.includes(russianClaims[relay.id]), `${relay.id}: Russian promotional text is shown`);
}
assert.equal(graph(html).find(node => node["@type"] === "FAQPage").mainEntity.length, FAQ.length);
assert.ok(!html.includes("<dialog"), "No forced risk popup");
assert.ok(!html.includes('class="risk-strip"'), "No defensive strip on first screen");
assert.ok(html.includes(esc(SITE.googleVerification)), "Retain site verification");
for (const hedge of ["待核对", "未确认", "曾通过", "请向站点确认"]) assert.ok(!html.includes(hedge), `No hedge wording: ${hedge}`);
assert.ok(!html.includes("可以确认不存在掺水"));
for (const relay of RELAYS) {
  assert.ok(html.includes(`id="relay-${esc(relay.id)}"`));
  assert.equal(html.includes(`href="${esc(relay.aff)}"`), !relay.unavailable, `${relay.id}: preserve full invitation URL`);
  for (const text of [relay.name, relay.tested, relay.tools, relay.eligibility, ...(relay.unavailable ? [] : [relay.signup]), ...(relay.notes || []), ...(relay.tips || [])].filter(Boolean)) {
    assert.ok(html.includes(esc(text)), `${relay.id}: static content missing: ${text}`);
  }
  for (const model of relay.models) {
    assert.ok(html.includes(`<option value="${esc(model)}">`));
  }
  if (relay.updatedAt) {
    assert.ok(html.includes(`datetime="${relay.updatedAt}"`));
  }
  if (relay.verifiedAt) {
    assert.ok(html.includes(relay.verifiedAt));
  } else if (!relay.unavailable) {
    const idIndex = html.indexOf(`id="relay-${relay.id}"`);
    const cardStart = html.lastIndexOf('<li class="card', idIndex);
    const nextCard = html.indexOf('\n        <li class="card', idIndex + 1);
    const listEnd = html.indexOf('\n      </ul>', idIndex);
    const card = html.slice(cardStart, nextCard === -1 ? listEnd : nextCard);
    assert.ok(card.includes('data-verified=""'), `${relay.id}: no fabricated test date`);
    assert.ok(!card.includes('待实测') && !card.includes('pending test'), `${relay.id}: no added test-status copy`);
  }
}
for (const step of SETUP.steps) assert.ok(html.includes(esc(step.code)), "Preserve API setup code verbatim");
for (const section of GUIDE.sections.filter(section => section.code)) assert.ok(read(GUIDE.slug).includes(esc(section.code)));
assert.equal((sitemap.match(/<loc>/g) || []).length, 48);
assert.ok(read("feed.xml").includes("<rss version=\"2.0\""), "RSS feed generated");
for (const g of SUBPAGE_GROUPS) {
  for (const [lang, page] of Object.entries(g.pages)) {
    const src = read(page.slug);
    assert.ok(src.includes(`<link rel="canonical" href="${SITE.url}${page.slug}">`), `${page.slug}: canonical`);
    assert.ok(src.includes(`<html lang="${lang === "zh" ? "zh-CN" : lang}">`), `${page.slug}: html lang`);
    for (const code of ["zh-CN", "en", "ru", "x-default"]) assert.ok(src.includes(`hreflang="${code}"`), `${page.slug}: hreflang ${code}`);
  }
}
assert.ok(sitemap.includes("hreflang"), "sitemap carries hreflang alternates");
assert.ok(read("robots.txt").includes("Allow: /"));
console.log("PASS: static content, invitation URLs, model options, API code, all schemas, verification and sitemap.");
