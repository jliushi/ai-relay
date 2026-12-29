/* ===========================================================================
   自动生成的高意图长尾页面矩阵（全部提供 zh / en / ru 三语，互指 hreflang）：
   - 单站详情页：relay-<id>.html / -en.html / -ru.html（5 × 3 = 15 页）
   - 客户端接入页：client-<slug>.html / -en.html / -ru.html（4 × 3 = 12 页）
   - 模型可用对比页：model-<slug>.html / -en.html / -ru.html（3 × 3 = 9 页）
   全部从 data.js + status.json 自动派生，改站点数据或跑每日检测后会自动同步。
=========================================================================== */

// 首批详情、教程和对比页的上线日期，不随连通性检测变化。
const firstPublished = "2026-12-20";
const shortName = (r) => r.name.replace(/\s*公益站$/, "");
const apiBaseOf = (r) => r.id === "openminds" ? "https://openminds.one/v1" : `https://${r.host}/v1`;
const anthropicBaseOf = (r) => `https://${r.host}`;
const t = (dict, s) => (s && dict ? (dict[s] ?? s) : s);

function stationGroups(relays, health, modified, enDict, ruDict) {
  const active = relays.filter((r) => !r.unavailable);
  return active.map((r) => {
    const s = health?.stations?.[r.id];
    const nameZh = shortName(r);
    const nameEn = t(enDict, r.name);
    const nameRu = t(ruDict, r.name);
    const base = apiBaseOf(r);
    const anthBase = anthropicBaseOf(r);
    const modelFirst = r.models[0] || "gpt-6.1-sol";
    const statusZh = s ? (s.reachable ? `在线（HTTP ${s.httpStatus} · ${s.latencyMs} ms · 近 30 天在线率 ${s.uptime30d ?? 100}%）` : `异常（${s.httpStatus || s.error}）`) : "暂未检测";
    const statusEn = s ? (s.reachable ? `Online (HTTP ${s.httpStatus} · ${s.latencyMs} ms · 30d uptime ${s.uptime30d ?? 100}%)` : `Down (${s.httpStatus || s.error})`) : "Not checked yet";
    const statusRu = s ? (s.reachable ? `Онлайн (HTTP ${s.httpStatus} · ${s.latencyMs} ms · аптайм 30 дн. ${s.uptime30d ?? 100}%)` : `Сбой (${s.httpStatus || s.error})`) : "Ещё не проверялся";

    const histRows = (s?.history || []).slice(-10).reverse().map((h) => ({
      date: h.date,
      code: h.httpStatus ? `HTTP ${h.httpStatus}` : (h.reachable ? "OK" : "ERR"),
      ms: Number.isFinite(h.latencyMs) ? `${h.latencyMs} ms` : "—",
    }));
    const histLineZh = histRows.map((h) => `${h.date}：${h.code} · ${h.ms}`);
    const histLineEn = histRows.map((h) => `${h.date}: ${h.code} · ${h.ms}`);
    const histLineRu = histRows.map((h) => `${h.date}: ${h.code} · ${h.ms}`);

    const makeZh = {
      slug: `relay-${r.id}.html`,
      published: firstPublished,
      updated: modified,
      articleType: "Article",
      title: `${nameZh} 公益站：免费额度、注册条件、模型与可用状态（${modified}）`,
      description: `${nameZh}（${r.host}）最新可用状态、${r.signup}、支持模型（${r.models.join(" / ")}）、注册条件以及 Claude Code / Codex / Cline 接入配置示例。`,
      keywords: [nameZh, `${nameZh} 公益站`, `${nameZh} 注册`, `${nameZh} 免费额度`, `${nameZh} API`, `${nameZh} base_url`, `${nameZh} 可用吗`, r.host, ...r.models],
      eyebrow: "单站详情",
      breadcrumb: nameZh,
      intro: `${nameZh}（${r.host}）当前状态：${statusZh}。下方汇总注册条件、额度说明、模型清单、最近连通检测记录以及可直接复制的接入配置。`,
      outro: `需要和其他站点横向对比？返回<a href="./#stations">首页完整清单</a>或直接打开<a href="./#generator">一键配置生成器</a>；遇 401/404/429 可查<a href="troubleshooting.html">报错排查</a>。`,
      sections: [
        {
          h: `${nameZh} 核心信息一览`,
          list: [
            `域名：${r.host}`,
            `额度与活动：${r.signup}`,
            `记录中的模型：${r.models.join("、")}`,
            ...(r.rate ? [`倍率：${r.rate}`] : []),
            ...(r.tools ? [`工具接入：${r.tools}`] : []),
            ...(r.eligibility ? [`注册条件：${r.eligibility}`] : []),
            `最近检测：${statusZh}（检测日期：${health?.checkedDate || modified}）`,
            ...(r.verifiedAt ? [`历史实测日期：${r.verifiedAt}（${r.tested || ""}）`] : []),
          ],
          links: [{ href: r.aff, text: `前往 ${nameZh} 注册（新窗口，如含 aff/ref 参数可能给邀请人带来额度）`, external: true }],
        },
        {
          h: "使用条件、须知与提示",
          list: [...(r.notes || []), ...(r.tips || []), "涉密代码、生产凭据、客户数据不要经任何第三方中转发送。"],
        },
        {
          h: "Claude Code 与 Codex 接入示例",
          body: ["以下为最小可用配置（请以站点控制台显示的实际 Base URL 和模型 ID 为准）："],
          code:
            `# Claude Code\nexport ANTHROPIC_BASE_URL="${anthBase}"\nexport ANTHROPIC_AUTH_TOKEN="<YOUR_API_KEY>"\nexport ANTHROPIC_MODEL="${modelFirst}"\nclaude\n\n` +
            `# Codex (~/.codex/config.toml)\nmodel = "${modelFirst}"\nmodel_provider = "relay"\n\n[model_providers.relay]\nname = "relay"\nbase_url = "${base}"\nenv_key = "RELAY_API_KEY"\nwire_api = "chat"`,
          after: `更方便的 Windows PowerShell / Cline / OpenCode / Cursor / Gemini CLI 配置，请直接使用首页的「一键配置生成器」。`,
        },
        ...(histRows.length ? [{
          h: "近期自动连通检测记录",
          body: ["由 GitHub Actions 每日自动探测公开注册页与状态接口生成（仅记录真实返回码与延迟）："],
          list: histLineZh,
        }] : []),
        {
          h: `${nameZh} 常见问题`,
          faq: [
            { q: `${nameZh} 可用吗？`, a: `最近一次自动检测（${health?.checkedDate || modified}）结果为：${statusZh}。` },
            { q: `${nameZh} 支持哪些模型？`, a: `当前清单记录：${r.models.join("、")}。` },
            { q: "注册后余额为 0 怎么办？", a: "退出重新登录一次，或在后台手动点击「签到 / 每日领取」。" },
          ],
        },
      ],
    };

    const makeEn = {
      slug: `relay-${r.id}-en.html`,
      published: firstPublished,
      updated: modified,
      articleType: "Article",
      title: `${nameEn} Relay: Free Credits, Models, Signup & Live Status (${modified})`,
      description: `${nameEn} (${r.host}) live status, ${t(enDict, r.signup)}, models (${r.models.join(", ")}), signup requirements, and Claude Code / Codex setup snippets.`,
      keywords: [nameEn, `${nameEn} free API`, `${nameEn} signup`, `${nameEn} base url`, `${nameEn} status`, r.host, ...r.models],
      eyebrow: "Station Detail",
      breadcrumb: nameEn,
      intro: `${nameEn} (${r.host}) current check: ${statusEn}. Below are signup rules, credit notes, recorded models, automated uptime history, and ready-to-copy client configs.`,
      outro: `Compare all relays on the <a href="index-en.html#stations">directory page</a>, use the <a href="index-en.html#generator">config generator</a>, or check the <a href="troubleshooting-en.html">troubleshooting guide</a>.`,
      sections: [
        {
          h: `${nameEn} Overview`,
          list: [
            `Host: ${r.host}`,
            `Credits & check-in: ${t(enDict, r.signup)}`,
            `Recorded models: ${r.models.join(", ")}`,
            ...(r.rate ? [`Pricing: ${t(enDict, r.rate)}`] : []),
            ...(r.tools ? [`Supported tools: ${t(enDict, r.tools)}`] : []),
            ...(r.eligibility ? [`Signup requirements: ${t(enDict, r.eligibility)}`] : []),
            `Latest health check: ${statusEn} (${health?.checkedDate || modified})`,
            ...(r.verifiedAt ? [`Historical test date: ${r.verifiedAt}`] : []),
          ],
          links: [{ href: r.aff, text: `Register on ${nameEn} (new window; aff/ref links may reward the referrer)`, external: true }],
        },
        {
          h: "Requirements, notes & safety",
          list: [...(r.notes || []).map((x) => t(enDict, x)), ...(r.tips || []).map((x) => t(enDict, x)), "Never send confidential code, production credentials, or customer data through any third-party relay."],
        },
        {
          h: "Claude Code & Codex quick config",
          body: ["Minimal working examples (confirm exact Base URL and model ID in the station dashboard):"],
          code:
            `# Claude Code\nexport ANTHROPIC_BASE_URL="${anthBase}"\nexport ANTHROPIC_AUTH_TOKEN="<YOUR_API_KEY>"\nexport ANTHROPIC_MODEL="${modelFirst}"\nclaude\n\n` +
            `# Codex (~/.codex/config.toml)\nmodel = "${modelFirst}"\nmodel_provider = "relay"\n\n[model_providers.relay]\nname = "relay"\nbase_url = "${base}"\nenv_key = "RELAY_API_KEY"\nwire_api = "chat"`,
          after: "For Windows PowerShell, Cline, OpenCode, Cursor, or Gemini CLI, use the interactive config generator on the homepage.",
        },
        ...(histRows.length ? [{
          h: "Recent automated health checks",
          body: ["Generated daily by GitHub Actions against public endpoints (HTTP status and latency only):"],
          list: histLineEn,
        }] : []),
        {
          h: `${nameEn} FAQ`,
          faq: [
            { q: `Is ${nameEn} reachable?`, a: `Latest automated check (${health?.checkedDate || modified}): ${statusEn}.` },
            { q: `Which models are listed?`, a: `${r.models.join(", ")}.` },
            { q: "Balance shows $0 after signup?", a: "Sign out and sign back in, or click the daily check-in / claim button." },
          ],
        },
      ],
    };

    const makeRu = {
      slug: `relay-${r.id}-ru.html`,
      published: firstPublished,
      updated: modified,
      articleType: "Article",
      title: `${nameRu}: бесплатные кредиты, модели, регистрация и статус (${modified})`,
      description: `Статус ${nameRu} (${r.host}), ${t(ruDict, r.signup)}, модели (${r.models.join(", ")}), условия регистрации и примеры настройки Claude Code / Codex.`,
      keywords: [nameRu, `${nameRu} API`, `${nameRu} регистрация`, `${nameRu} бесплатно`, `${nameRu} статус`, r.host, ...r.models],
      eyebrow: "О сервисе",
      breadcrumb: nameRu,
      intro: `Текущий статус ${nameRu} (${r.host}): ${statusRu}. Ниже собраны условия регистрации, бонусы, список моделей, история автоматических проверок и готовые примеры конфигурации.`,
      outro: `Сравнить все сервисы можно в <a href="index-ru.html#stations">каталоге</a>, а сгенерировать конфиг — в <a href="index-ru.html#generator">генераторе конфигураций</a>. При ошибках откройте <a href="troubleshooting-ru.html">разбор 401/403/404/429</a>.`,
      sections: [
        {
          h: `Сводка по ${nameRu}`,
          list: [
            `Домен: ${r.host}`,
            `Бонусы и чек-ин: ${t(ruDict, r.signup)}`,
            `Указанные модели: ${r.models.join(", ")}`,
            ...(r.rate ? [`Тариф: ${t(ruDict, r.rate)}`] : []),
            ...(r.tools ? [`Поддерживаемые клиенты: ${t(ruDict, r.tools)}`] : []),
            ...(r.eligibility ? [`Условия регистрации: ${t(ruDict, r.eligibility)}`] : []),
            `Последняя проверка: ${statusRu} (${health?.checkedDate || modified})`,
            ...(r.verifiedAt ? [`Дата прошлой ручной проверки: ${r.verifiedAt}`] : []),
          ],
          links: [{ href: r.aff, text: `Перейти к регистрации в ${nameRu} (ссылки aff/ref могут давать бонус пригласившему)`, external: true }],
        },
        {
          h: "Ограничения, заметки и безопасность",
          list: [...(r.notes || []).map((x) => t(ruDict, x)), ...(r.tips || []).map((x) => t(ruDict, x)), "Не отправляйте конфиденциальный код, боевые ключи и клиентские данные через сторонние шлюзы."],
        },
        {
          h: "Примеры настройки Claude Code и Codex",
          body: ["Минимальные рабочие конфиги (точные Base URL и ID моделей сверяйте в панели сервиса):"],
          code:
            `# Claude Code\nexport ANTHROPIC_BASE_URL="${anthBase}"\nexport ANTHROPIC_AUTH_TOKEN="<YOUR_API_KEY>"\nexport ANTHROPIC_MODEL="${modelFirst}"\nclaude\n\n` +
            `# Codex (~/.codex/config.toml)\nmodel = "${modelFirst}"\nmodel_provider = "relay"\n\n[model_providers.relay]\nname = "relay"\nbase_url = "${base}"\nenv_key = "RELAY_API_KEY"\nwire_api = "chat"`,
          after: "Для Windows PowerShell, Cline, OpenCode, Cursor и Gemini CLI используйте генератор конфигураций на главной странице.",
        },
        ...(histRows.length ? [{
          h: "История автоматических проверок",
          body: ["Собирается ежедневно через GitHub Actions по публичным эндпоинтам (код ответа и задержка):"],
          list: histLineRu,
        }] : []),
        {
          h: `Частые вопросы по ${nameRu}`,
          faq: [
            { q: `Работает ли ${nameRu}?`, a: `Последняя проверка (${health?.checkedDate || modified}): ${statusRu}.` },
            { q: `Какие модели указаны?`, a: `${r.models.join(", ")}.` },
            { q: "После регистрации баланс $0?", a: "Выйдите и войдите снова или нажмите кнопку ежедневного чек-ина." },
          ],
        },
      ],
    };

    return { key: `relay-${r.id}`, kind: "relay", pages: { zh: makeZh, en: makeEn, ru: makeRu } };
  });
}

function clientGroups(modified) {
  const specs = [
    {
      slug: "cline",
      zh: {
        title: "Cline / Roo Code 接 AI 公益站配置教程：Base URL、模型名与 404 排查",
        description: "手把手教你把 AgentRouter、ChatflowsAI、OmniAI、12ZX API、OpenMinds 等 AI 公益站的免费 API 额度接入 VS Code 插件 Cline 和 Roo Code，附 OpenAI Compatible 设置和常见报错修复。",
        keywords: ["Cline 公益站", "Roo Code 中转站", "Cline 自定义 API", "Cline Base URL", "VS Code AI 免费 API"],
        eyebrow: "客户端接入",
        breadcrumb: "Cline / Roo Code",
        intro: "Cline 与 Roo Code 均原生支持 OpenAI Compatible 接口，填好 Base URL、API Key 和 Model ID 即可直接使用第三方 AI 公益站额度。",
        outro: '想快速生成某个站点的配置？打开<a href="./#generator">一键配置生成器</a>；更多站点见<a href="./#stations">公益站清单</a>。',
        sections: [
          { h: "一、Cline / Roo Code 填写位置", body: ["打开 VS Code → 进入 Cline 或 Roo Code 设置 → API Provider 选择 OpenAI Compatible，按下面三项填写："], list: ["Base URL：填站点 OpenAI 兼容端点，一般带 /v1（例如 https://openminds.one/v1）。", "API Key：填你在站点控制台新建的令牌（sk-...）。", "Model ID：从站点模型列表原样复制（例如 GPT-6.1 Sol 或站点实际 ID，大小写和连字符别改）。"] },
          { h: "二、JSON 参考配置", code: '{\n  "apiProvider": "openai",\n  "openAiBaseUrl": "https://<站点地址>/v1",\n  "openAiApiKey": "<YOUR_API_KEY>",\n  "openAiModelId": "<模型 ID>"\n}', after: "若提示 404，检查 Base URL 是否多加或少加了 /v1；若提示 401，检查 key 和余额。" },
          { h: "三、安全提示", body: ["插件会自动把工作区文件和终端输出作为上下文发给 API。只用于个人、开源或 demo 项目，不要在包含生产凭据或公司涉密代码的仓库中开启。"] },
        ],
      },
      en: {
        title: "Cline & Roo Code Relay Setup: Free API Base URL & Model ID Guide",
        description: "Connect third-party AI relays (OpenAI-compatible /v1 endpoints) to Cline and Roo Code in VS Code, including exact settings and quick 401/404 fixes.",
        keywords: ["Cline custom API", "Roo Code OpenAI compatible", "Cline free API relay", "VS Code AI relay setup"],
        eyebrow: "Client Setup",
        breadcrumb: "Cline / Roo Code",
        intro: "Both Cline and Roo Code support OpenAI Compatible endpoints natively. Set Base URL, API Key, and exact Model ID to connect a relay.",
        outro: 'Use the <a href="index-en.html#generator">config generator</a> on the homepage or browse the <a href="index-en.html#stations">relay directory</a>.',
        sections: [
          { h: "1. Where to enter settings", body: ["In VS Code, open Cline or Roo Code settings and select OpenAI Compatible as the API Provider:"], list: ["Base URL: include /v1 for OpenAI-compatible relays (e.g., https://openminds.one/v1).", "API Key: token generated in your relay dashboard.", "Model ID: copy the exact model string (case and hyphens matter)."] },
          { h: "2. Example JSON snippet", code: '{\n  "apiProvider": "openai",\n  "openAiBaseUrl": "https://<station-host>/v1",\n  "openAiApiKey": "<YOUR_API_KEY>",\n  "openAiModelId": "<MODEL_ID>"\n}', after: "404 usually means a wrong /v1 suffix; 401 points to key, quota, or model permissions." },
          { h: "3. Security reminder", body: ["Coding agents automatically attach files and terminal outputs as context. Never enable third-party relays inside confidential or production-secret repos."] },
        ],
      },
      ru: {
        title: "Настройка Cline и Roo Code через AI-прокси: Base URL и Model ID",
        description: "Как подключить бесплатные OpenAI-совместимые AI-прокси к расширениям Cline и Roo Code в VS Code и быстро исправить ошибки 401/404.",
        keywords: ["Cline настройка API", "Roo Code AI-прокси", "OpenAI Compatible VS Code", "бесплатный API для Cline"],
        eyebrow: "Клиенты",
        breadcrumb: "Cline / Roo Code",
        intro: "Cline и Roo Code поддерживают OpenAI Compatible API. Достаточно указать Base URL, API Key и точный Model ID.",
        outro: 'Сгенерировать конфиг можно в <a href="index-ru.html#generator">генераторе конфигураций</a>, а выбрать сервис — в <a href="index-ru.html#stations">каталоге</a>.',
        sections: [
          { h: "1. Куда вводить параметры", body: ["В VS Code откройте настройки Cline или Roo Code и выберите провайдера OpenAI Compatible:"], list: ["Base URL: обычно с /v1 (например, https://openminds.one/v1).", "API Key: ключ из панели сервиса.", "Model ID: точное имя модели с учётом регистра и дефисов."] },
          { h: "2. Пример JSON", code: '{\n  "apiProvider": "openai",\n  "openAiBaseUrl": "https://<station-host>/v1",\n  "openAiApiKey": "<YOUR_API_KEY>",\n  "openAiModelId": "<MODEL_ID>"\n}', after: "404 обычно означает проблему с /v1; 401 — ошибку ключа, баланса или модели." },
          { h: "3. Безопасность", body: ["Расширения автоматически отправляют файлы проекта в контекст. Не используйте сторонние шлюзы в рабочих репозиториях с секретами."] },
        ],
      },
    },
    {
      slug: "opencode",
      zh: {
        title: "OpenCode 接 AI 公益站配置教程：opencode.json 与环境变量",
        description: "通过 opencode.json 自定义 OpenAI / Anthropic 兼容 provider，将 AI 公益站免费 API 额度接入 OpenCode 终端编程工具，附最小示例与报错排查。",
        keywords: ["OpenCode 公益站", "OpenCode 自定义 API", "opencode.json 中转", "OpenCode 免费额度"],
        eyebrow: "客户端接入",
        breadcrumb: "OpenCode",
        intro: "OpenCode 支持在 opencode.json 中声明自定义 OpenAI 兼容或 Anthropic 兼容 provider，适合搭配公益站免费额度进行开源项目开发。",
        outro: '可直接在首页<a href="./#generator">一键配置生成器</a>选择 OpenCode 生成代码，或回<a href="troubleshooting.html">报错排查</a>。',
        sections: [
          { h: "一、最小 opencode.json 配置", body: ["在项目根目录或 ~/.config/opencode/opencode.json 中添加自定义 provider，并通过环境变量引用 API Key："], code: '{\n  "$schema": "https://opencode.ai/config.json",\n  "provider": {\n    "relay": {\n      "npm": "@ai-sdk/openai-compatible",\n      "name": "Relay",\n      "options": {\n        "baseURL": "https://<站点地址>/v1",\n        "apiKey": "{env:RELAY_API_KEY}"\n      },\n      "models": {\n        "<模型 ID>": { "name": "<模型 ID>" }\n      }\n    }\n  }\n}', after: "启动前先执行 export RELAY_API_KEY=\"<YOUR_API_KEY>\"（Windows PowerShell 用 $env:RELAY_API_KEY）。" },
          { h: "二、常见问题", list: ["models 键名必须和站点真实模型 ID 一致，拉不到列表时手动填。", "切勿把真实 API Key 硬编码进会提交 Git 的 opencode.json。"] },
        ],
      },
      en: {
        title: "OpenCode Custom Relay Setup: opencode.json & Environment Variables",
        description: "Configure a custom OpenAI-compatible provider inside opencode.json to connect third-party AI relays to OpenCode without committing API keys.",
        keywords: ["OpenCode custom provider", "opencode.json baseURL", "OpenCode free API relay"],
        eyebrow: "Client Setup",
        breadcrumb: "OpenCode",
        intro: "OpenCode supports custom providers in opencode.json using environment variable interpolation so API keys stay out of Git.",
        outro: 'Generate a ready snippet with the <a href="index-en.html#generator">config generator</a> or check <a href="troubleshooting-en.html">troubleshooting</a>.',
        sections: [
          { h: "1. Minimal opencode.json", body: ["Place this in ~/.config/opencode/opencode.json or your project root:"], code: '{\n  "$schema": "https://opencode.ai/config.json",\n  "provider": {\n    "relay": {\n      "npm": "@ai-sdk/openai-compatible",\n      "name": "Relay",\n      "options": {\n        "baseURL": "https://<station-host>/v1",\n        "apiKey": "{env:RELAY_API_KEY}"\n      },\n      "models": {\n        "<MODEL_ID>": { "name": "<MODEL_ID>" }\n      }\n    }\n  }\n}', after: 'Then run export RELAY_API_KEY="<YOUR_API_KEY>" (or $env:RELAY_API_KEY on PowerShell).' },
          { h: "2. Common checks", list: ["Match the model key exactly to the station's model ID.", "Never hardcode API keys into committed config files."] },
        ],
      },
      ru: {
        title: "Настройка OpenCode через AI-прокси: opencode.json и переменные среды",
        description: "Подключение пользовательского OpenAI-совместимого провайдера в opencode.json без хранения API-ключей в репозитории.",
        keywords: ["OpenCode настройка API", "opencode.json прокси", "OpenCode бесплатные кредиты"],
        eyebrow: "Клиенты",
        breadcrumb: "OpenCode",
        intro: "OpenCode позволяет объявить собственного провайдера в opencode.json и подставлять ключ из переменной окружения.",
        outro: 'Используйте <a href="index-ru.html#generator">генератор конфигураций</a> или откройте <a href="troubleshooting-ru.html">разбор ошибок</a>.',
        sections: [
          { h: "1. Минимальный opencode.json", body: ["Сохраните конфиг в ~/.config/opencode/opencode.json или корне проекта:"], code: '{\n  "$schema": "https://opencode.ai/config.json",\n  "provider": {\n    "relay": {\n      "npm": "@ai-sdk/openai-compatible",\n      "name": "Relay",\n      "options": {\n        "baseURL": "https://<station-host>/v1",\n        "apiKey": "{env:RELAY_API_KEY}"\n      },\n      "models": {\n        "<MODEL_ID>": { "name": "<MODEL_ID>" }\n      }\n    }\n  }\n}', after: 'Затем задайте export RELAY_API_KEY="<YOUR_API_KEY>" (в PowerShell — $env:RELAY_API_KEY).' },
          { h: "2. Частые проверки", list: ["Ключ в блоке models должен точно совпадать с ID модели сервиса.", "Не храните ключи в отслеживаемых файлах Git."] },
        ],
      },
    },
    {
      slug: "cursor",
      zh: {
        title: "Cursor 自定义 OpenAI Base URL 接 AI 公益站设置说明",
        description: "在 Cursor 设置中开启 Override OpenAI Base URL，接入支持 OpenAI 兼容协议的 AI 公益站，附自定义模型名填写与常见限制说明。",
        keywords: ["Cursor 自定义 API", "Cursor Override OpenAI Base URL", "Cursor 公益站", "Cursor 免费 API"],
        eyebrow: "客户端接入",
        breadcrumb: "Cursor",
        intro: "Cursor 支持在 Models 设置里覆盖 OpenAI Base URL 并填写自定义模型名，适用于 OpenAI 兼容的第三方中转站。",
        outro: '需要其它客户端配置？打开<a href="./#generator">一键配置生成器</a>或返回<a href="./#stations">站点清单</a>。',
        sections: [
          { h: "一、设置步骤", list: ["打开 Cursor Settings → Models。", "添加自定义模型名（与站点控制台显示的模型 ID 完全一致）。", "填入 API Key，开启 Override OpenAI Base URL，填写 https://<站点地址>/v1。", "点击 Verify 测试连通性；如验证失败，检查是否漏了 /v1 或站点是否要求特定客户端头。"] },
          { h: "二、注意事项", list: ["部分 Cursor 专属功能（如 Tab 补全）不走自定义 OpenAI Key，只有 Chat / Agent 支持。", "AgentRouter 公告注明支持 cursor；其他站点兼容性以实际测试为准。", "不要在涉密仓库中使用第三方中转。"] },
        ],
      },
      en: {
        title: "Cursor Custom OpenAI Base URL: Connecting Third-Party AI Relays",
        description: "Step-by-step instructions to enable Override OpenAI Base URL in Cursor and connect an OpenAI-compatible AI relay safely.",
        keywords: ["Cursor Override OpenAI Base URL", "Cursor custom API relay", "Cursor free API key"],
        eyebrow: "Client Setup",
        breadcrumb: "Cursor",
        intro: "Cursor lets you override the OpenAI Base URL under Models settings to route Chat/Agent requests through an OpenAI-compatible relay.",
        outro: 'Build configs quickly with the <a href="index-en.html#generator">config generator</a> or check the <a href="index-en.html#stations">relay directory</a>.',
        sections: [
          { h: "1. Setup steps", list: ["Open Cursor Settings → Models.", "Add your exact custom model ID from the relay dashboard.", "Paste your API Key, enable Override OpenAI Base URL, and enter https://<station-host>/v1.", "Click Verify; if it fails, double-check the /v1 suffix and model permissions."] },
          { h: "2. Notes", list: ["Custom keys cover Chat/Agent flows, not built-in Tab autocomplete.", "AgentRouter lists cursor among its supported clients; test other relays individually.", "Keep confidential repos off third-party relays."] },
        ],
      },
      ru: {
        title: "Cursor: как задать свой OpenAI Base URL и подключить AI-прокси",
        description: "Пошаговая настройка Override OpenAI Base URL в Cursor для подключения OpenAI-совместимых AI-прокси и частые ограничения.",
        keywords: ["Cursor Override OpenAI Base URL", "Cursor свой API ключ", "Cursor AI-прокси"],
        eyebrow: "Клиенты",
        breadcrumb: "Cursor",
        intro: "В настройках Cursor можно переопределить OpenAI Base URL и отправлять запросы Chat/Agent через сторонний OpenAI-совместимый шлюз.",
        outro: 'Соберите конфиг в <a href="index-ru.html#generator">генераторе</a> или выберите сервис в <a href="index-ru.html#stations">каталоге</a>.',
        sections: [
          { h: "1. Шаги настройки", list: ["Откройте Cursor Settings → Models.", "Добавьте точный ID модели из панели сервиса.", "Вставьте API Key, включите Override OpenAI Base URL и укажите https://<station-host>/v1.", "Нажмите Verify; при ошибке проверьте суффикс /v1 и права ключа."] },
          { h: "2. Важно знать", list: ["Свой ключ работает для Chat/Agent, но не для встроенного Tab-автодополнения.", "AgentRouter указывает cursor среди поддерживаемых клиентов; остальные сервисы проверяйте отдельно.", "Не подключайте приватные рабочие репозитории к сторонним прокси."] },
        ],
      },
    },
    {
      slug: "gemini-cli",
      zh: {
        title: "Gemini CLI 接第三方 AI 中转站配置教程（环境变量与 Base URL）",
        description: "说明如何通过 GOOGLE_GEMINI_BASE_URL 与 GEMINI_API_KEY 将支持 Gemini 协议的 AI 公益站接入 Gemini CLI，附 macOS / Linux / Windows 示例。",
        keywords: ["Gemini CLI 中转站", "GOOGLE_GEMINI_BASE_URL", "Gemini CLI 免费 API", "GEMINI_API_KEY"],
        eyebrow: "客户端接入",
        breadcrumb: "Gemini CLI",
        intro: "对于提供 Gemini 兼容端点的站点，可以通过环境变量 GOOGLE_GEMINI_BASE_URL 和 GEMINI_API_KEY 接入 Gemini CLI。",
        outro: '可直接在首页<a href="./#generator">一键配置生成器</a>选择 Gemini CLI 复制命令，或查看<a href="troubleshooting.html">报错排查</a>。',
        sections: [
          { h: "一、环境变量配置", code: '# macOS / Linux\nexport GOOGLE_GEMINI_BASE_URL="https://<站点地址>"\nexport GEMINI_API_KEY="<YOUR_API_KEY>"\ngemini\n\n# Windows PowerShell\n$env:GOOGLE_GEMINI_BASE_URL="https://<站点地址>"\n$env:GEMINI_API_KEY="<YOUR_API_KEY>"\ngemini', after: "具体是否需要额外路径后缀，以站点文档的 Gemini 端点说明为准。" },
          { h: "二、注意事项", list: ["只支持 OpenAI / Anthropic 协议的站点不能直接给 Gemini CLI 用。", "官方 Google AI Studio 也提供免费 Gemini API 额度，可作备用入口。"] },
        ],
      },
      en: {
        title: "Gemini CLI Custom Relay Setup: GOOGLE_GEMINI_BASE_URL & API Key",
        description: "Configure GOOGLE_GEMINI_BASE_URL and GEMINI_API_KEY on macOS, Linux, or Windows PowerShell to connect Gemini-compatible relays to Gemini CLI.",
        keywords: ["Gemini CLI custom endpoint", "GOOGLE_GEMINI_BASE_URL", "GEMINI_API_KEY relay"],
        eyebrow: "Client Setup",
        breadcrumb: "Gemini CLI",
        intro: "When a relay exposes a Gemini-compatible endpoint, configure Gemini CLI using GOOGLE_GEMINI_BASE_URL and GEMINI_API_KEY.",
        outro: 'Grab OS-specific commands from the <a href="index-en.html#generator">config generator</a> or read the <a href="troubleshooting-en.html">troubleshooting guide</a>.',
        sections: [
          { h: "1. Environment variables", code: '# macOS / Linux\nexport GOOGLE_GEMINI_BASE_URL="https://<station-host>"\nexport GEMINI_API_KEY="<YOUR_API_KEY>"\ngemini\n\n# Windows PowerShell\n$env:GOOGLE_GEMINI_BASE_URL="https://<station-host>"\n$env:GEMINI_API_KEY="<YOUR_API_KEY>"\ngemini', after: "Check the station docs for whether a custom path suffix is required." },
          { h: "2. Notes", list: ["Stations exposing only OpenAI or Anthropic endpoints cannot drive Gemini CLI directly.", "Google AI Studio also offers an official free tier as a backup."] },
        ],
      },
      ru: {
        title: "Настройка Gemini CLI через AI-прокси: GOOGLE_GEMINI_BASE_URL",
        description: "Переменные окружения GOOGLE_GEMINI_BASE_URL и GEMINI_API_KEY для подключения Gemini-совместимых прокси в macOS, Linux и Windows PowerShell.",
        keywords: ["Gemini CLI свой API", "GOOGLE_GEMINI_BASE_URL", "GEMINI_API_KEY прокси"],
        eyebrow: "Клиенты",
        breadcrumb: "Gemini CLI",
        intro: "Если сервис отдаёт Gemini-совместимый API, его можно подключить к Gemini CLI через две переменные окружения.",
        outro: 'Скопируйте команды в <a href="index-ru.html#generator">генераторе конфигураций</a> или посмотрите <a href="troubleshooting-ru.html">разбор ошибок</a>.',
        sections: [
          { h: "1. Переменные окружения", code: '# macOS / Linux\nexport GOOGLE_GEMINI_BASE_URL="https://<station-host>"\nexport GEMINI_API_KEY="<YOUR_API_KEY>"\ngemini\n\n# Windows PowerShell\n$env:GOOGLE_GEMINI_BASE_URL="https://<station-host>"\n$env:GEMINI_API_KEY="<YOUR_API_KEY>"\ngemini', after: "Уточните в документации сервиса, нужен ли дополнительный префикс пути." },
          { h: "2. Примечания", list: ["Сервисы только с OpenAI/Anthropic API не подойдут для Gemini CLI.", "Как запасной вариант доступен официальный бесплатный уровень Google AI Studio."] },
        ],
      },
    },
  ];
  return specs.map((s) => ({
    key: `client-${s.slug}`,
    kind: "client",
    pages: {
      zh: { slug: `client-${s.slug}.html`, published: firstPublished, updated: modified, articleType: "TechArticle", ...s.zh },
      en: { slug: `client-${s.slug}-en.html`, published: firstPublished, updated: modified, articleType: "TechArticle", ...s.en },
      ru: { slug: `client-${s.slug}-ru.html`, published: firstPublished, updated: modified, articleType: "TechArticle", ...s.ru },
    },
  }));
}

function modelGroups(relays, health, modified, enDict, ruDict) {
  const active = relays.filter((r) => !r.unavailable);
  const specs = [
    { slug: "gpt-6-1-sol", label: "GPT-6.1 Sol", match: (m) => /6\.1\s*sol/i.test(m) },
    { slug: "gpt-6-3-astra", label: "GPT-6.3 Astra", match: (m) => /6\.3\s*astra/i.test(m) },
    { slug: "deepseek-v4-1-flash", label: "DeepSeek V4.1 Flash / Opus 5.5", match: (m) => /deepseek|opus\s*5\.5|gpt-6-astra/i.test(m) },
  ];
  return specs.map((sp) => {
    const matched = active.filter((r) => r.models.some(sp.match));
    const listZh = matched.map((r) => {
      const s = health?.stations?.[r.id];
      const st = s?.reachable ? `HTTP ${s.httpStatus} · ${s.latencyMs} ms` : "待检测";
      return `${shortName(r)}（${r.host}）：${r.signup}；注册条件：${r.eligibility || "见站内"}；连通：${st}`;
    });
    const listEn = matched.map((r) => {
      const s = health?.stations?.[r.id];
      const st = s?.reachable ? `HTTP ${s.httpStatus} · ${s.latencyMs} ms` : "pending";
      return `${t(enDict, r.name)} (${r.host}): ${t(enDict, r.signup)}; signup: ${t(enDict, r.eligibility || "check site")}; status: ${st}`;
    });
    const listRu = matched.map((r) => {
      const s = health?.stations?.[r.id];
      const st = s?.reachable ? `HTTP ${s.httpStatus} · ${s.latencyMs} ms` : "ожидает проверки";
      return `${t(ruDict, r.name)} (${r.host}): ${t(ruDict, r.signup)}; регистрация: ${t(ruDict, r.eligibility || "см. сайт")}; статус: ${st}`;
    });
    const linksZh = matched.map((r) => ({ href: `relay-${r.id}.html`, text: `查看 ${shortName(r)} 详情与配置示例` }));
    const linksEn = matched.map((r) => ({ href: `relay-${r.id}-en.html`, text: `${t(enDict, r.name)} details & setup` }));
    const linksRu = matched.map((r) => ({ href: `relay-${r.id}-ru.html`, text: `${t(ruDict, r.name)}: детали и настройка` }));
    return {
      key: `model-${sp.slug}`,
      kind: "model",
      pages: {
        zh: {
          slug: `model-${sp.slug}.html`,
          published: firstPublished,
          updated: modified,
          articleType: "Article",
          title: `${sp.label} 免费 API 公益站清单与对比（${modified}）`,
          description: `汇总当前支持 ${sp.label} 的 ${matched.length} 个 AI 公益站：免费额度、每日签到、注册条件与最新自动连通检测状态，附配置生成器入口。`,
          keywords: [sp.label, `${sp.label} 免费`, `${sp.label} API`, `${sp.label} 公益站`, `${sp.label} 中转站`],
          eyebrow: "模型对比",
          breadcrumb: sp.label,
          intro: `截至 ${modified}，清单中有 ${matched.length} 个活跃站点标注支持 ${sp.label}。实际模型 ID 与可用配额以各站控制台显示为准。`,
          outro: '想直接复制配置？打开<a href="./#generator">一键配置生成器</a>或返回<a href="./#stations">全部公益站对比</a>。',
          sections: [
            { h: `支持 ${sp.label} 的站点`, list: listZh, links: linksZh },
            { h: "接入提醒", list: ["从站点控制台的模型列表复制原始字符串手填，大小写和连字符不要改。", "拉取模型列表失败时，在 Claude Code 里手动设置 ANTHROPIC_MODEL，或在 Codex config.toml 里手填 model。", "不要向第三方中转发送涉密代码或生产凭据。"] },
          ],
        },
        en: {
          slug: `model-${sp.slug}-en.html`,
          published: firstPublished,
          updated: modified,
          articleType: "Article",
          title: `Free ${sp.label} API Relays Compared (${modified})`,
          description: `Compare ${matched.length} AI relays listing ${sp.label}: signup credits, daily check-in, eligibility, and latest automated HTTP status checks.`,
          keywords: [sp.label, `${sp.label} free API`, `${sp.label} relay`, `${sp.label} Claude Code Codex`],
          eyebrow: "Model Index",
          breadcrumb: sp.label,
          intro: `As of ${modified}, ${matched.length} active relays in this directory list ${sp.label}. Confirm exact model IDs and current quotas inside each station dashboard.`,
          outro: 'Generate ready configs with the <a href="index-en.html#generator">config generator</a> or return to the <a href="index-en.html#stations">full directory</a>.',
          sections: [
            { h: `Relays listing ${sp.label}`, list: listEn, links: linksEn },
            { h: "Setup tips", list: ["Copy the exact model ID string from the station dashboard (case and hyphens matter).", "If model discovery fails, set ANTHROPIC_MODEL or Codex model manually.", "Never send confidential code or production credentials through third-party relays."] },
          ],
        },
        ru: {
          slug: `model-${sp.slug}-ru.html`,
          published: firstPublished,
          updated: modified,
          articleType: "Article",
          title: `Бесплатные AI-прокси с ${sp.label} — сравнение (${modified})`,
          description: `Сравнение ${matched.length} AI-прокси с поддержкой ${sp.label}: стартовые кредиты, ежедневный чек-ин, условия регистрации и статус проверки.`,
          keywords: [sp.label, `${sp.label} бесплатно`, `${sp.label} API`, `${sp.label} AI-прокси`],
          eyebrow: "Модели",
          breadcrumb: sp.label,
          intro: `На ${modified} в каталоге ${matched.length} активных сервисов с поддержкой ${sp.label}. Точные ID моделей и лимиты проверяйте в панели сервиса.`,
          outro: 'Соберите конфиг в <a href="index-ru.html#generator">генераторе</a> или вернитесь в <a href="index-ru.html#stations">полный каталог</a>.',
          sections: [
            { h: `Сервисы с ${sp.label}`, list: listRu, links: linksRu },
            { h: "Советы по подключению", list: ["Копируйте ID модели точно как в панели сервиса (с учётом регистра и дефисов).", "Если список моделей не загружается, задайте ANTHROPIC_MODEL или model вручную.", "Не отправляйте конфиденциальный код и боевые ключи через сторонние шлюзы."] },
          ],
        },
      },
    };
  });
}

export function buildGeneratedGroups(relays, health, modified, enDict, ruDict) {
  return [
    ...stationGroups(relays, health, modified, enDict, ruDict),
    ...clientGroups(firstPublished),
    ...modelGroups(relays, health, modified, enDict, ruDict),
  ];
}
