# AI 公益站清单

实测可用的第三方 AI 公益站（中转站）清单，含倍率、注册即得额度、邀请规则与须知。
记录 Claude Code / Codex 接入支持、模型列表与实测日期；用户提交但尚未实测的站点单独标记，停用站点保留为历史记录。
和一般的白嫖导航不同：这里按**可用状态和维护者指定顺序**排序，而不是只看送多少，并写明每个站能接哪个工具、要什么账号。

**页面：https://jliushi.github.io/ai-relay/**
**配置教程（Claude Code / Codex 从拿 key 到跑通 + 避坑）：https://jliushi.github.io/ai-relay/guide.html**

**站点对比：https://jliushi.github.io/ai-relay/agentrouter-vs-artbloom.html**

零构建依赖、纯静态、无服务器。仿 [ijry/ai-switch](https://github.com/ijry/ai-switch)
的 relay 页用原生 HTML/CSS/JS 重写（原项目 MIT 许可）。

## 清单

<!-- RELAYS:START -->
| 站点 | 状态 | 域名 | 倍率 | 赠额记录 | 模型记录 | 实测/收录日期 |
| --- | --- | --- | --- | --- | --- | --- |
| [AgentRouter 公益站](https://agentrouter.org/register?aff=76NE) | 列入已实测清单 | `agentrouter.org` | 1x 倍率 | 注册即得 $100 额度 | gpt-6-astra、opus 5.5、deepseek v4.1 flash | 2026-10-10 |
| [artbloom 公益站](https://api.artbloom.tech/signup?ref=EK5LZ7OL5U) | 列入已实测清单 | `api.artbloom.tech` | 1x 倍率 | 注册即得 $100 额度 | opus 5.5、opus 5、glm 5.3、glm 5.3 flash、grok 4.7 | 2026-10-10 |
| [星驰 API 公益站](https://api.xingchiapi.com/register?aff=ZBUFQQYVDRGJ) | 待实测（用户提交信息） | `api.xingchiapi.com` | 倍率待核验 | 用户提交：注册送 $1000 额度；GPT-6.1 Sol 宣称无限使用。 | GPT-6.1 Sol | 待实测 · 2026-12-10 |
| [ChatflowsAI 公益站](https://ai.chatflowsai.com/register?aff=L9M8N99X747D) | 待实测（用户提交信息） | `ai.chatflowsai.com` | 倍率待核验 | 用户提交：注册送 $200 额度；GPT-6 Astra 宣称无限使用。 | GPT-6 Astra | 待实测 · 2026-12-10 |
| [OmniAI 公益站](https://sub.omniai.cc/register?aff=203500591097) | 待实测（用户提交信息） | `sub.omniai.cc` | 倍率待核验 | 注册页提示：有推荐人可获 $1000 额外额度；GPT-6.2 Astra 无限使用为用户提交信息。 | GPT-6.2 Astra | 待实测 · 2026-12-10 |
| justwoker 公益站 | 已不可用（历史记录） | `api.justwoker.icu` | 0.65x 倍率 | 通过邀请链接注册即得 $70 额度 | opus 4.8、opus 5 | 2026-10-10 |
| kktoken 公益站 | 已不可用（历史记录） | `kktoken.cc` | 1x 倍率 | 注册即得 $100 额度 | opus 5 | 2026-09-04 |
<!-- RELAYS:END -->

上面的表格由 `node build.mjs` 从 `data.js` 生成，不要手改。

## 用之前先知道

- 已实测条目只代表某个时间点的测试结果；待实测条目的额度和模型说明会标明来源，**都不构成担保或推荐承诺**。
- 额度、倍率、邀请规则随时会变，站点也可能限流、跑路或直接关停。
- 公益站能看到你发过去的全部请求内容。涉密代码、生产环境凭据、客户数据不要经
  第三方中转，这跟用哪一家无关。
- 页面内每条注册链接都含邀请参数（返利），卡片页脚已标注。
- 充值、封号、限流这类站点自身的问题只能找站点的支持渠道，本页只做信息汇总。

## 改数据

站点、文案、FAQ、风险提示、配置方法全部在 `data.js` 里，改完跑一次构建：

```bash
node build.mjs
git add -A && git commit -m "update: 实测数据" && git push
```

推上去 GitHub Pages 会自动重新发布，几分钟生效。

已实测站点直接往 `RELAYS` 里加一项；尚未完成测试的用户提交项设置 `pendingVerification: true` 和 `recordedAt`，不得填 `verifiedAt`。测试完成后再填写实测内容并移除待实测标记。`tools` 写实测能接的工具，`eligibility` 写实测注册用的账号条件。`aff` 整条贴站点给你的邀请链接——各站注册路径
不一样（`/register` 和 `/sign-up` 都有），照抄，别套用别家的。

`verifiedAt` 距今超过三个月，卡片会自动挂出「信息可能已变化」的提示。这条由浏览器
按访问当天的日期算，会自己越线。看到了就重新实测改日期，或者把该项删掉——不要
只改日期不实测。待实测条目使用独立的 `recordedAt` 收录日期，不计入可用站数量和推荐额度。

`aff=` 和 `ref=` 都作为邀请参数处理，并显示邀请披露。

## 重新生成预览图

改了标题或站点清单之后，社交分享用的 `og.png` 要重新截一次（`og.html` 已由构建
更新，只差转成图片）：

```bash
chrome --headless=new --window-size=1200,630 \
       --screenshot=og.png og.html
```

Windows 上把 `chrome` 换成 `"C:/Program Files/Google/Chrome/Application/chrome.exe"`。

## 目录

```
data.js         站点清单、配置方法、FAQ、风险提示、站点级文案 —— 唯一数据源，改这里
template.html   页面骨架：全部 CSS 和交互 JS，卡片位置是 {{CARDS}} 占位
build.mjs       node build.mjs
index.html      产物，卡片和 FAQ 已展开成静态标签
guide.html      产物，独立配置教程页（复用主页 CSS），吃「怎么配」长尾词
sitemap.xml     产物
robots.txt      产物，放行全部抓取器
llms.txt        产物，给大模型读的站点摘要
og.html         产物，og.png 的 HTML 源
og.png          社交分享预览图，1200x630
favicon.svg
```

`index.html` 是产物但要提交进仓库——GitHub Pages 直接服务它，Pages 侧没有构建步骤。

## 为什么要有构建这一步

卡片如果由浏览器端 JS 渲染，页面源码里就只有一个空 `<ul>`，四个站点的名字、
倍率、额度一个字都进不了 HTML。Google 会执行 JS 但优先级低且有渲染预算，百度基本
不执行，GPTBot / ClaudeBot / PerplexityBot 这类抓取器多数只读原始 HTML。

改成构建期展开之后，不执行 JS 时的可索引正文从 454 字变成 4200 字出头，四个站点的
倍率、赠额、邀请规则、须知，以及 Claude Code / Codex 的配置方法全部进入源码。
`build.mjs` 每次运行都会把这个字数打出来，掉下去了就是哪里出了问题。

同一份 `data.js` 还会生成 `llms.txt`（[llmstxt.org](https://llmstxt.org) 的约定，
给大模型读的纯文本摘要）和页面里的 JSON-LD 结构化数据（`WebPage` + `ItemList` +
`FAQPage`），所以页面正文、结构化数据和 LLM 摘要三者不会互相对不上。

## 许可

页面代码 MIT。清单内容是第三方服务的公开信息与个人实测记录，随时可能过期。

## 首页语言与状态

首页默认中文（根地址 `index.html`），英文版是 `index-en.html`，顶部链接可双向切换，无 JavaScript 也可使用。两页互相带 `hreflang`，英文页的 canonical 指向自己。旧地址 `index-zh.html` 只留一个跳转到根地址的页面。`en.json` 维护首页英文翻译；构建期才知道的文案（数量、金额、站名）在 `build.mjs` 里用 `tr(中文, 英文)` 登记。独立教程仍为中文。

清单顺序由 `RELAYS` 决定。`unavailable: true` 的站不进首屏清单，收进折叠的「历史记录」，并移除注册链接。`pendingVerification: true` 的站点入口单独放在待实测区，可以打开注册页，但不会计入首页已实测站数量、主推额度或 JSON-LD 推荐清单。首屏主按钮指向第一个已实测可用站；它对账号有门槛（没有 `newAccountOk: true`）时，下面会再给一个 `newAccountOk` 的备选。`fit` 是卡片和清单里「适合谁」的一句话。AgentRouter 单独高亮。历史实测日期不因状态调整而更改。

统计用 Umami Cloud：在 `data.js` 的 `SITE.umamiId` 填 website id 后才加载脚本。每个「注册」入口都带 `data-umami-event="register"`，并按 `site`（站点 id）和 `place`（hero / pick / hero-alt / card）拆分，可以看哪个位置的按钮被点得多。

`SITE.updated` 是首页内容有实质改动时手动改的日期。首页 `lastmod`、`llms.txt` 的更新日期和结构化数据的 `dateModified` 取它和各站实测日期中较晚的一个。教程与科普页分别使用自己的 `published` / `updated`；对比页同时考虑所引用数据的更新。日期按 Asia/Shanghai 日历记录，不随重复构建变化，也不代替 `verifiedAt`。

## SEO 检查与收录通知

```bash
node tests/build.mjs
node --test tests/seo.mjs tests/indexnow.mjs
```

检查包含 canonical、双语 hreflang、站点地图日期、内链与锚点、可用站点结构化数据和推送失败处理。GitHub Actions 会执行相同检查，并确认生成文件已提交。

`scripts/indexnow.mjs` 从站点地图读取全部公开页面，在部署后的 HTML、站点地图和密钥文件与本次提交一致后才通知 IndexNow；HTTP 200 / 202 表示提交被接受，不代表页面已收录。HTTP 4xx / 5xx 会让任务失败，可在 Pages 发布完成后手动重新运行 `IndexNow ping`。

Google Search Console 使用 URL 前缀资源 `https://jliushi.github.io/ai-relay/`，站点地图地址为 `https://jliushi.github.io/ai-relay/sitemap.xml`。首页保留所有权验证标签。IndexNow 不负责 Google 收录；需在已有 Search Console 资源中查看站点地图和页面索引报告。

这是 GitHub Pages 项目站，抓取器只在域名根路径 `/robots.txt` 读取 robots 规则，项目内 `/ai-relay/robots.txt` 不控制抓取。根路径返回 404 不会禁止抓取，因此不依赖这个文件发现站点地图。`_config.yml` 将模板、构建输入与测试排除出公开站点；`og.html` 保留 `noindex`，供生成分享预览图使用。
