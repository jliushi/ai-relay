import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync, existsSync } from "node:fs";
import { SITE, RELAYS } from "../data.js";

const read = (name) => readFileSync(new URL("../" + name, import.meta.url), "utf8");
const sitemap = read("sitemap.xml");
const entries = [...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((match) => ({
  url: match[1].match(/<loc>(.*?)<\/loc>/)[1],
  modified: match[1].match(/<lastmod>(.*?)<\/lastmod>/)[1],
}));
const fileFor = (url) => new URL(url).pathname.slice(new URL(SITE.url).pathname.length) || "index.html";
const pages = entries.map((entry) => ({ ...entry, html: read(fileFor(entry.url)) }));
const schema = (html) => JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])["@graph"];

test("every sitemap page has a unique title, correct canonical and matching dates", () => {
  const titles = new Set();
  const descriptions = new Set();
  for (const { url, html, modified } of pages) {
    assert.equal((html.match(/<link rel="canonical"/g) || []).length, 1);
    assert.ok(html.includes(`<link rel="canonical" href="${url}">`));
    assert.ok(html.includes(`<meta property="og:url" content="${url}">`));
    assert.ok(!/noindex/.test(html), `${url}: indexable`);
    const title = html.match(/<title>(.*?)<\/title>/)[1];
    const description = html.match(/<meta name="description" content="(.*?)"/)[1];
    assert.ok(title && !titles.has(title), `${url}: unique title`);
    assert.ok(description && !descriptions.has(description), `${url}: unique description`);
    titles.add(title);
    descriptions.add(description);
    const graph = schema(html);
    assert.equal(graph.find((node) => node["@type"] === "WebPage").url, url);
    const dated = graph.find((node) => node.dateModified);
    assert.equal(dated.dateModified, modified);
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
    assert.ok(dated.datePublished <= modified && modified <= today, `${url}: dates follow the site's Asia/Shanghai calendar`);
  }
});

test("all internal links and fragment targets resolve without JavaScript", () => {
  for (const { url, html } of pages) {
    const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
    assert.equal(new Set(ids).size, ids.length, `${url}: unique IDs`);
    for (const [, href] of html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)) {
      const target = new URL(href.replaceAll("&amp;", "&"), url);
      if (!target.href.startsWith(SITE.url)) continue;
      const file = fileFor(target);
      assert.ok(existsSync(new URL("../" + file, import.meta.url)), `${url} links to missing ${file}`);
      if (target.hash) assert.ok(read(file).includes(`id="${decodeURIComponent(target.hash.slice(1))}"`), `${url}: broken ${href}`);
    }
  }
});

test("language variants self-canonicalize and reference each other", () => {
  const variants = [
    ["index.html", SITE.url, "zh-CN"],
    ["index-en.html", SITE.url + "index-en.html", "en"],
    ["index-ru.html", SITE.url + "index-ru.html", "ru"],
  ];
  for (const [name, url, langCode] of variants) {
    const html = read(name);
    for (const [lang, href] of [["zh-CN", SITE.url], ["en", SITE.url + "index-en.html"], ["ru", SITE.url + "index-ru.html"], ["x-default", SITE.url]]) {
      assert.ok(html.includes(`hreflang="${lang}" href="${href}"`), `${name}: hreflang ${lang}`);
    }
    const graph = schema(html);
    assert.equal(graph.find((node) => node["@type"] === "WebPage")["@id"], url);
    assert.equal(graph.find((node) => node["@type"] === "WebPage").inLanguage, langCode);
    if (name !== "index.html") {
      assert.ok(!/[\u4e00-\u9fff]/.test(html.match(/<title>(.*?)<\/title>/)[1]), `${name}: translated title`);
    }
  }
  assert.ok(!entries.some((entry) => /index-zh|template|og\.html/.test(entry.url)));
});

test("search and machine summaries recommend only verified, available relays", () => {
  const live = RELAYS.filter((relay) => !relay.unavailable && Boolean(relay.verifiedAt));
  for (const name of ["index.html", "index-en.html", "index-ru.html"]) {
    const list = schema(read(name)).find((node) => node["@type"] === "ItemList");
    assert.equal(list.numberOfItems, live.length);
    assert.deepEqual(list.itemListElement.map((item) => new URL(item.url).hash), live.map((r) => "#relay-" + r.id));
  }
  for (const relay of RELAYS.filter((r) => r.unavailable)) {
    const summary = read("llms.txt").split(`### ${relay.name}\n`)[1].split("\n###")[0];
    assert.ok(summary.includes("状态：不可用"));
    assert.ok(!read("README.md").includes(`](${relay.aff})`));
  }
  for (const relay of RELAYS.filter((r) => !r.unavailable && !r.verifiedAt)) {
    const summary = read("llms.txt").split(`### ${relay.name}\n`)[1].split("\n###")[0];
    assert.ok(summary.includes("列入站点清单"));
    assert.ok(summary.includes(relay.signup));
    assert.ok(!summary.includes("待实测") && !summary.includes("用户提交"));
    assert.ok(read("README.md").includes(`](${relay.aff})`));
  }
});

test("GEO summary, comparison table and multilingual metadata stay aligned", () => {
  const llms = read("llms.txt");
  assert.ok(llms.includes("## English Summary") && llms.includes("## Краткое описание (RU)"));
  assert.ok(llms.includes("| 站点 | 域名 | 额度与签到 | 记录中的模型 | 注册条件 | 连通检测 | 更新日期 |"));
  assert.ok(llms.includes(`${SITE.url}status.json`), "llms.txt links health check JSON");
  assert.ok(llms.includes(`${SITE.url}feed.xml`), "llms.txt links RSS feed");
  for (const [name, expectedLocale, altLocales] of [
    ["index.html", "zh_CN", ["en_US", "ru_RU"]],
    ["index-en.html", "en_US", ["zh_CN", "ru_RU"]],
    ["index-ru.html", "ru_RU", ["zh_CN", "en_US"]],
  ]) {
    const html = read(name);
    assert.ok(html.includes(`type="text/plain" href="${SITE.url}llms.txt"`), `${name}: llms.txt discovery`);
    assert.ok(html.includes(`type="application/rss+xml" href="${SITE.url}feed.xml"`), `${name}: RSS discovery`);
    assert.ok(html.includes('id="generator"'), `${name}: config generator`);
    assert.ok(html.includes(`<meta property="og:locale" content="${expectedLocale}">`), `${name}: og:locale`);
    for (const loc of altLocales) {
      assert.ok(html.includes(`<meta property="og:locale:alternate" content="${loc}">`), `${name}: og:locale:alternate ${loc}`);
    }
    assert.ok(html.includes('<table class="comparison-table">'), `${name}: semantic comparison table`);
    const wp = schema(html).find((node) => node["@type"] === "WebPage");
    assert.ok(wp.lastReviewed === SITE.updated, `${name}: lastReviewed matches update date`);
    if (name === "index.html") assert.equal(wp.workTranslation.length, 2);
    else assert.equal(wp.translationOfWork["@id"], SITE.url);
    assert.deepEqual(schema(html).find((node) => node["@type"] === "WebSite").inLanguage, ["zh-CN", "en", "ru"]);
  }
  assert.equal(entries.length, 48, "sitemap has all 48 multilingual pages");
});

test("article navigation is visible and template files stay excluded", () => {
  for (const { html, url } of pages.filter((p) => !/index|\/$/.test(p.url))) {
    const labels = /-en\.html$/.test(url)
      ? ["Breadcrumb", "Contents", "Related reading"]
      : /-ru\.html$/.test(url)
        ? ["Навигационная цепочка", "Содержание", "По теме"]
        : ["面包屑", "本文目录", "相关阅读"];
    for (const label of labels) assert.ok(html.includes(`aria-label="${label}"`), `${url}: ${label}`);
    for (const code of ["zh-CN", "en", "ru", "x-default"]) assert.ok(html.includes(`hreflang="${code}"`), `${url}: hreflang ${code}`);
  }
  assert.ok(read("_config.yml").includes("- template.html"), "exclude source template from Pages");
  assert.ok(read("_config.yml").includes("- subpages.js"), "exclude subpages source from Pages");
});

test("crawlable HTML contains the named publisher, free generator, FAQs and tutorial steps", () => {
  for (const { html, url } of pages) {
    const body = html.split("<body>")[1].split("</body>")[0].replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
    const plain = body.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")
      .replaceAll("&quot;", '"').replaceAll("&#39;", "'").replaceAll("&gt;", ">").replaceAll("&lt;", "<").replaceAll("&amp;", "&");
    const graph = schema(html);
    const get = (type) => graph.find((node) => node["@type"] === type);
    assert.equal((body.match(/<h1\b/g) || []).length, 1, url);
    assert.ok(plain.length > 250 && body.includes('class="hero-lead"'), url);
    assert.equal(get("Organization").url, SITE.url);
    assert.equal(get("WebSite").publisher["@id"], get("Organization")["@id"]);
    const home = /(?:\/|\/index-(en|ru)\.html)$/.test(url);
    if (home) {
      const tool = get("WebApplication");
      assert.equal(tool.url, url + "#generator");
      assert.ok(get("WebPage").hasPart.some((ref) => ref["@id"] === tool.url));
      assert.equal(tool.inLanguage, get("WebPage").inLanguage);
      assert.deepEqual(tool.offers, { "@type": "Offer", price: 0, priceCurrency: "USD", url: tool.url });
      assert.ok(plain.includes(tool.name) && plain.includes(tool.description), url);
      assert.doesNotMatch(body.match(/<section[^>]*id="generator"[^>]*>/)[0], /\bhidden\b/);
    } else {
      assert.ok(get("Article") || get("TechArticle"), url);
    }
    if (home || /\/(relay-|what-is-ai-relay)/.test(url)) {
      const faq = get("FAQPage");
      assert.equal(faq.url, url + "#faq");
      assert.ok(body.includes('id="faq"') && faq.mainEntity.length > 0);
      for (const question of faq.mainEntity) {
        assert.ok(plain.includes(question.name), url + " question " + question.name);
        assert.ok(plain.includes(question.acceptedAnswer.text), url + " answer " + question.name);
      }
    }
    if (/\/(guide|client-)/.test(url)) {
      const how = get("HowTo");
      assert.ok(how.step.length > 0);
      for (const step of how.step) {
        assert.ok(step.text.trim() && body.includes(`id="${new URL(step.url).hash.slice(1)}"`), url);
      }
    }
  }
});

test("bot rules and machine-readable links cover the published directory", () => {
  const robots = read("robots.txt");
  for (const bot of ["OAI-SearchBot", "ChatGPT-User", "GPTBot", "ClaudeBot", "Claude-SearchBot",
    "Claude-User", "PerplexityBot", "Perplexity-User", "DuckAssistBot", "Applebot"]) {
    assert.ok(robots.split("\n\n").some((group) => group.includes("User-agent: " + bot + "\n") &&
      group.includes("Allow: " + new URL(SITE.url).pathname)), bot);
  }
  assert.ok(robots.includes("Sitemap: " + SITE.url + "sitemap.xml"));
  const text = read("llms.txt");
  assert.ok(text.includes("免费") && text.includes(SITE.url + "#generator"));
  assert.deepEqual([...text.matchAll(/^## (.+)$/gm)].slice(0, 5).map(m => m[1]),
    ["怎么用", "价格", "和主要替代品的区别", "核心页面", "工具与接入教程"]);
  for (const [, href] of text.matchAll(/\]\((https?:\/\/[^)]+)\)/g)) {
    const link = new URL(href);
    if (!link.href.startsWith(SITE.url)) continue;
    const file = fileFor(link);
    assert.ok(existsSync(new URL("../" + file, import.meta.url)), href);
    if (link.hash) assert.ok(read(file).includes(`id="${link.hash.slice(1)}"`), href);
  }
});
