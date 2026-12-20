/* ===========================================================================
   多语言子页面内容（配置教程、概念科普、报错排查）。
   每个页面组都有 zh / en / ru 三个静态页面，互指 hreflang 并各自 canonical。
   中文版 GUIDE 与 EXPLAINER 仍从 data.js 导入，避免重复维护两份中文原文。
=========================================================================== */

import { GUIDE, EXPLAINER } from "./data.js";

export const TROUBLESHOOTING = {
  slug: "troubleshooting.html",
  published: "2026-12-20",
  updated: "2026-12-20",
  articleType: "TechArticle",
  title: "Claude Code / Codex 报错排查：401、403、404、429 与 content blocked",
  description:
    "按 HTTP 状态码一次排查 Claude Code 和 Codex 接第三方 API 公益站时的常见报错：401/403 鉴权失败、404（/v1 后缀错误）、429 限流、400 content blocked、注册后余额为 0、模型拉取失败以及如何切回官方订阅。",
  keywords: [
    "Claude Code 401",
    "Claude Code 404",
    "Claude Code 429",
    "Codex 报错排查",
    "content blocked",
    "ANTHROPIC_BASE_URL /v1",
    "公益站余额为 0",
  ],
  eyebrow: "报错排查",
  breadcrumb: "常见报错排查",
  intro:
    "接第三方 AI 公益站时，90% 的报错都能直接从 HTTP 状态码判断原因。先按下面的顺序排查，通常一两分钟就能定位到是 key、地址后缀、模型名还是站点限流。",
  outro:
    '排查完还是连不上，回<a href="./#stations">首页清单</a>换一个可用站点测试；如果是首次配置，先对照<a href="guide.html">配置教程</a>检查环境变量和 config.toml。',
  sections: [
    {
      h: "一、404 Not Found：先查 base_url 要不要加 /v1",
      body: [
        "404 说明请求路径根本没打到正确端点，和 key 对不对无关。最常见原因是 /v1 后缀写反了：",
      ],
      list: [
        "Claude Code（Anthropic 兼容端点）：ANTHROPIC_BASE_URL 一般不带 /v1，因为客户端会自动拼接 /v1/messages。",
        "Codex（OpenAI 兼容端点）：config.toml 里的 base_url 一般需要带 /v1（例如 https://openminds.one/v1）。",
        "检查有没有多余的斜杠或把注册页地址（/register）误填成了 API 地址。",
      ],
    },
    {
      h: "二、401 / 403：鉴权、额度或模型名问题",
      body: [
        "401 和 403 代表请求已经到达网关，但被拒绝放行。按下面顺序逐项核对：",
      ],
      list: [
        "确认 API Key 复制完整，首尾没有多出空格、换行或少了末尾字符。",
        "检查后台剩余额度是不是已经用完，以及这个 Key 是否被限制了可用分组或模型。",
        "确认模型 ID 与站点模型列表完全一致（大小写、连字符不能改）。",
        "Claude Code 默认用 ANTHROPIC_AUTH_TOKEN（Bearer 头）；极少数站只认 x-api-key（ANTHROPIC_API_KEY），遇到 401 可以互换测试。",
      ],
    },
    {
      h: "三、429 Too Many Requests：站点限流",
      body: [
        "429 不是本地配置错误，而是站点或上游在限流（并发上限、RPM/TPM 达到阈值或当日额度池耗尽）。不要用脚本死循环重试，直接换一个清单里的备用站点，或等几分钟再发。",
      ],
    },
    {
      h: "四、400 / content blocked：上游风控或参数不兼容",
      body: [
        "400 有两类常见来源：一是上游的内容或语言风控拦截（常见提示 content blocked）；二是请求体使用了站点不支持的接口格式。",
      ],
      list: [
        "触发风控时，把提示词语言统一成纯中文或纯英文，删掉敏感或容易误判的片段后重试；反复触发就直接换站。",
        "Codex 报错提示不支持 Responses 接口时，在 config.toml 里把 wire_api 改成 \"chat\" 再试。",
      ],
    },
    {
      h: "五、注册后余额显示 $0 / 拉不到模型列表",
      body: [
        "这两个现象经常让人误以为站挂了，但大多能直接解决：",
      ],
      list: [
        "余额显示 $0：很多中转站在登录那一刻才结算赠额，先退出再重新登录一次；部分站点还要在控制台手动点「每日签到」或「每日领取」。",
        "拉取模型列表失败：客户端调 /models 失败很常见，直接从站点的模型页面复制原始模型 ID 手动填入 ANTHROPIC_MODEL 或 config.toml。",
      ],
    },
    {
      h: "六、怎么切回官方 Claude 订阅",
      body: [
        "在 Claude Code 里，环境变量优先级高于订阅登录。只要环境变量还在，请求就会一直走中转站。执行下面命令并重开终端即可切回官方：",
      ],
      code: "unset ANTHROPIC_BASE_URL ANTHROPIC_AUTH_TOKEN ANTHROPIC_API_KEY ANTHROPIC_MODEL",
      after:
        "如果之前写进了 ~/.bashrc、~/.zshrc 或 ~/.claude/settings.json 的 env 块，记得同步删掉对应行，否则下次打开终端又会生效。",
    },
  ],
};

export const GUIDE_EN = {
  slug: "guide-en.html",
  published: "2026-09-28",
  updated: "2026-12-20",
  articleType: "TechArticle",
  title: "Claude Code & Codex Relay Setup Guide: API Key, Base URL & Fixes",
  description:
    "Step-by-step guide to connecting third-party AI relays to Claude Code and Codex using environment variables, settings.json, and config.toml, with quick fixes for 401/404/429 errors.",
  keywords: [
    "Claude Code relay setup",
    "ANTHROPIC_BASE_URL",
    "Claude Code custom endpoint",
    "Codex config.toml relay",
    "Claude Code 401 fix",
    "free API credits Claude Code",
  ],
  eyebrow: "Setup Guide",
  breadcrumb: "Setup Guide",
  intro:
    "This page walks through connecting a third-party AI relay API key to Claude Code and Codex from scratch, including minimal working configs and common gotchas. Need a key first? Check the station list on the English homepage.",
  outro:
    'Once configured, pick a station from the <a href="index-en.html#stations">relay directory</a>. Hit an error? Jump straight to the <a href="troubleshooting-en.html">401/403/404/429 troubleshooting guide</a>.',
  sections: [
    {
      h: "1. Understand the basics and security boundaries first",
      body: [
        "An AI relay sits between your client and upstream model providers, often offering free signup or daily check-in credits without requiring an overseas payment card. Operators control pricing, limits, and uptime—any station can change rules, rate-limit, or shut down without notice.",
        "Always treat relays as untrusted intermediaries: they can read every request payload. Use them for personal experiments, demos, or public repositories—never send confidential code, production credentials, or customer data.",
      ],
    },
    {
      h: "2. Create an API key and note the Base URL",
      body: [
        "Pick an active relay from the directory, sign up, and generate an API key under the Tokens / API Keys page. Copy the exact Base URL shown in the dashboard.",
        "Seeing a $0 balance right after signup is common. Sign out and back in once, or click the daily check-in/claim button if the site requires manual activation.",
      ],
    },
    {
      h: "3. Configure Claude Code",
      body: [
        "Claude Code reads two environment variables: ANTHROPIC_BASE_URL for the Anthropic-compatible endpoint (usually without /v1) and ANTHROPIC_AUTH_TOKEN for the key (sent as a Bearer token, which most relays expect).",
      ],
      code:
        'export ANTHROPIC_BASE_URL="https://<station-endpoint>"\n' +
        'export ANTHROPIC_AUTH_TOKEN="<station-key>"\n' +
        'export ANTHROPIC_MODEL="claude-opus-5"   # Set manually if discovery fails\n\n' +
        "claude",
      after:
        "To persist the setup, put these variables in your shell profile or inside the env block of ~/.claude/settings.json. Never commit API keys to Git.",
    },
    {
      h: "4. Configure Codex",
      body: [
        "Codex supports custom providers inside ~/.codex/config.toml. Reference your key through env_key instead of writing the secret directly into the file.",
      ],
      code:
        'model = "gpt-5.6"\n' +
        'model_provider = "relay"\n\n' +
        "[model_providers.relay]\n" +
        'name = "relay"\n' +
        'base_url = "https://<station-endpoint>/v1"\n' +
        'env_key = "RELAY_API_KEY"\n' +
        'wire_api = "chat"',
      after:
        'Then run export RELAY_API_KEY="<station-key>". Try wire_api = "chat" first because many relays only expose chat completions rather than Responses. Do not connect Codex to stations marked Claude Code only.',
    },
    {
      h: "5. Smoke-test in a fresh terminal",
      body: [
        "Open a new terminal so your environment variables load, enter a project directory, and send a short prompt like \"hello\". If it fails, check the HTTP status code below before retrying.",
      ],
    },
    {
      h: "6. Quick error checklist",
      list: [
        "401 Unauthorized: check the full key, remaining credit, exact model ID, and whether the relay expects Bearer vs x-api-key.",
        "404 Not Found: check the /v1 suffix—Anthropic-compatible endpoints usually omit /v1, OpenAI-compatible endpoints usually require /v1.",
        "400 / content blocked: upstream content/language filter or unsupported wire_api. Rephrase cleanly or try wire_api = \"chat\".",
        "429 Too Many Requests: rate-limited. Wait or switch to a backup station.",
        "Back to official Claude subscription: unset ANTHROPIC_BASE_URL ANTHROPIC_AUTH_TOKEN ANTHROPIC_API_KEY ANTHROPIC_MODEL and open a new terminal.",
      ],
    },
  ],
};

export const GUIDE_RU = {
  slug: "guide-ru.html",
  published: "2026-09-28",
  updated: "2026-12-20",
  articleType: "TechArticle",
  title: "Настройка Claude Code и Codex через AI-прокси: API Key, Base URL и ошибки",
  description:
    "Пошаговая инструкция по подключению сторонних AI-прокси к Claude Code и Codex: переменные окружения, settings.json, config.toml и быстрое решение ошибок 401/404/429.",
  keywords: [
    "настройка Claude Code API",
    "ANTHROPIC_BASE_URL",
    "Codex config.toml",
    "AI-прокси для Codex",
    "ошибка 401 Claude Code",
    "бесплатные API кредиты",
  ],
  eyebrow: "Инструкция",
  breadcrumb: "Инструкция по настройке",
  intro:
    "Здесь пошагово показано, как подключить ключ стороннего AI-прокси к Claude Code и Codex: минимальные конфиги, проверка работы и частые ошибки. Если ключа ещё нет, сначала выберите сервис в русском каталоге.",
  outro:
    'После настройки вернитесь в <a href="index-ru.html#stations">каталог AI-прокси</a>. Если появилась ошибка, откройте <a href="troubleshooting-ru.html">разбор 401 / 403 / 404 / 429</a>.',
  sections: [
    {
      h: "1. Сначала о правилах и безопасности",
      body: [
        "AI-прокси — это сторонний API-шлюз между вашим клиентом и провайдерами моделей. Обычно он даёт бесплатные кредиты при регистрации или ежедневный чек-ин без зарубежной карты, но владелец может менять тарифы, лимиты или закрыть сервис в любой момент.",
        "Помните, что шлюз видит весь текст ваших запросов. Используйте такие сервисы для личных проектов, тестов и открытого кода; не отправляйте секреты, боевые ключи, клиентские данные и закрытый корпоративный код.",
      ],
    },
    {
      h: "2. Получите API-ключ и Base URL",
      body: [
        "Выберите доступный сервис в каталоге, зарегистрируйтесь и создайте ключ в разделе API Keys / Tokens. Обязательно скопируйте Base URL из панели сервиса.",
        "Нулевой баланс сразу после регистрации — обычное дело: выйдите и войдите снова либо нажмите кнопку ежедневного чек-ина / получения бонуса.",
      ],
    },
    {
      h: "3. Настройка Claude Code",
      body: [
        "Для Claude Code нужны две переменные окружения: ANTHROPIC_BASE_URL (обычно без /v1) и ANTHROPIC_AUTH_TOKEN (отправляется как Bearer-токен, его обычно ждут большинство шлюзов).",
      ],
      code:
        'export ANTHROPIC_BASE_URL="https://<адрес-сервиса>"\n' +
        'export ANTHROPIC_AUTH_TOKEN="<ваш-ключ>"\n' +
        'export ANTHROPIC_MODEL="claude-opus-5"   # Укажите вручную, если список не грузится\n\n' +
        "claude",
      after:
        "Чтобы настройки сохранялись, добавьте их в конфиг оболочки или в блок env файла ~/.claude/settings.json. Никогда не коммитьте ключи в Git.",
    },
    {
      h: "4. Настройка Codex",
      body: [
        "Codex использует пользовательского провайдера в ~/.codex/config.toml. Ключ передаётся через имя переменной окружения в env_key, а не пишется открытым текстом в файле.",
      ],
      code:
        'model = "gpt-5.6"\n' +
        'model_provider = "relay"\n\n' +
        "[model_providers.relay]\n" +
        'name = "relay"\n' +
        'base_url = "https://<адрес-сервиса>/v1"\n' +
        'env_key = "RELAY_API_KEY"\n' +
        'wire_api = "chat"',
      after:
        'Затем выполните export RELAY_API_KEY="<ваш-ключ>". Сначала пробуйте wire_api = "chat", так как многие прокси поддерживают только chat completions. Не подключайте Codex к сервисам с пометкой «только Claude Code».',
    },
    {
      h: "5. Проверьте подключение в новом терминале",
      body: [
        "Откройте новое окно терминала, чтобы переменные окружения подхватились, и отправьте короткий запрос вроде «привет». При ошибке ориентируйтесь на код ответа HTTP ниже.",
      ],
    },
    {
      h: "6. Короткий чек-лист ошибок",
      list: [
        "401 Unauthorized: проверьте, весь ли ключ скопирован, есть ли баланс, точный ли ID модели и какой заголовок нужен (Bearer или x-api-key).",
        "404 Not Found: проверьте /v1 в конце base_url (для Anthropic обычно без /v1, для OpenAI обычно с /v1).",
        "400 / content blocked: сработал фильтр контента или не подходит wire_api. Упростите формулировку или задайте wire_api = \"chat\".",
        "429 Too Many Requests: лимит запросов. Подождите или переключитесь на запасной сервис.",
        "Возврат к официальной подписке Claude: выполните unset ANTHROPIC_BASE_URL ANTHROPIC_AUTH_TOKEN ANTHROPIC_API_KEY ANTHROPIC_MODEL и откройте новый терминал.",
      ],
    },
  ],
};

export const EXPLAINER_EN = {
  slug: "what-is-ai-relay-en.html",
  published: "2026-09-28",
  updated: "2026-12-20",
  articleType: "Article",
  title: "What Is an AI Relay? Differences vs Official API & Safety Risks",
  description:
    "Plain-language overview of third-party AI API relays, how they differ from official APIs and reverse proxies, how long free credits last, and what not to send through them.",
  keywords: [
    "what is AI relay",
    "AI API relay vs official API",
    "are AI relays safe",
    "Claude Code third-party API",
  ],
  eyebrow: "Explainer",
  breadcrumb: "What Is an AI Relay?",
  intro:
    "This short guide explains what third-party AI relays are, how they compare to official APIs, and what risks matter before you send code through them. Looking for setup commands? Open the setup guide instead.",
  outro:
    'Ready to try one? Browse the <a href="index-en.html#stations">relay directory</a> and follow the <a href="guide-en.html">setup guide</a>. Always keep a backup endpoint or official free tier handy.',
  sections: [
    {
      h: "What is an AI API relay?",
      body: [
        "An AI relay is a third-party gateway that receives requests from your coding tool, forwards them to upstream LLM APIs (such as Claude or GPT), and returns the response. Operators commonly offer free starter balances or daily check-in credits without needing overseas payment cards.",
        "Because it is not an official provider channel, the operator controls available models, rate limits, credit rules, and service longevity. Shutdowns and sudden rule changes are common.",
      ],
    },
    {
      h: "Relay vs official API vs mirror",
      body: [
        "Official APIs connect straight to the model vendor with official pricing, published data policies, and higher reliability. A mirror typically reverse-proxies the official endpoint to solve connectivity while keeping official billing. A relay adds its own account system, credit balance, and routing layer.",
      ],
    },
    {
      h: "How long do free credits last, and are relays safe?",
      body: [
        "Credits are metered by tokens. Long-context sessions in Claude Code can consume tens of dollars in a few days; daily check-ins help extend light personal use.",
        "Security rule of thumb: assume every relay operator can inspect your prompts and code. Never send confidential repositories, API secrets, passwords, or customer data through third-party relays.",
      ],
    },
    {
      h: "How to judge a relay before using it",
      list: [
        "Clear rules for signup, daily check-in, and supported clients rather than vague rumors.",
        "Verify recent availability checks instead of trusting outdated posts.",
        "Read the station's terms—some free relays explicitly permit training on authorized requests.",
        "Never rely on a single relay as your only path; keep alternatives ready.",
      ],
    },
  ],
};

export const EXPLAINER_RU = {
  slug: "what-is-ai-relay-ru.html",
  published: "2026-09-28",
  updated: "2026-12-20",
  articleType: "Article",
  title: "Что такое AI-прокси? Отличия от официального API и риски",
  description:
    "Простое объяснение, как работают сторонние AI API-прокси, чем они отличаются от официального API и зеркал, на сколько хватает бесплатных кредитов и какие данные нельзя через них отправлять.",
  keywords: [
    "что такое AI-прокси",
    "API шлюз против официального API",
    "безопасны ли AI-прокси",
    "Claude Code сторонний API",
  ],
  eyebrow: "Разбор",
  breadcrumb: "Что такое AI-прокси?",
  intro:
    "Короткий обзор без сложных команд: что такое сторонние AI-прокси, зачем ими пользуются, на сколько хватает кредитов и о каких рисках нужно помнить заранее. Команды подключения — в инструкции по настройке.",
  outro:
    'Готовы попробовать? Откройте <a href="index-ru.html#stations">каталог AI-прокси</a> и следуйте <a href="guide-ru.html">инструкции по настройке</a>. Всегда держите запасной вариант.',
  sections: [
    {
      h: "Что такое сторонний AI API-прокси?",
      body: [
        "Это промежуточный шлюз, который принимает запросы от вашего редактора или CLI, пересылает их к моделям вроде Claude и GPT и возвращает ответ. Такие площадки часто дают бесплатные стартовые кредиты или ежедневный бонус без зарубежной банковской карты.",
        "Так как это неофициальный канал, владелец сам задаёт список моделей, лимиты, правила бонусов и может в любой момент ограничить доступ или закрыть проект.",
      ],
    },
    {
      h: "Отличие от официального API и обычного зеркала",
      body: [
        "Официальный API идёт напрямую к разработчику модели со стабильной политикой данных и прямой оплатой. Зеркало обычно просто проксирует официальный адрес для обхода сетевых ограничений, оставляя официальную оплату. AI-прокси добавляет собственную систему аккаунтов, балансов и маршрутизации.",
      ],
    },
    {
      h: "На сколько хватает кредитов и безопасно ли это?",
      body: [
        "Расход считается в токенах. Длинные сессии Claude Code могут за пару дней израсходовать десятки долларов; ежедневные бонусы помогают продлить личную разработку и тесты.",
        "Главное правило безопасности: считайте, что оператор прокси видит все ваши промпты и файлы. Не отправляйте коммерческий код, пароли, ключи и персональные данные.",
      ],
    },
    {
      h: "На что смотреть перед регистрацией",
      list: [
        "Понятные правила регистрации, чек-ина и списка поддерживаемых клиентов.",
        "Свежая дата автоматической проверки доступности.",
        "Условия использования: некоторые бесплатные сервисы прямо разрешают обучение моделей на ваших запросах.",
        "Всегда имейте 1–2 запасных сервиса или официальный бесплатный тариф.",
      ],
    },
  ],
};

export const TROUBLESHOOTING_EN = {
  slug: "troubleshooting-en.html",
  published: "2026-12-20",
  updated: "2026-12-20",
  articleType: "TechArticle",
  title: "Claude Code & Codex Relay Troubleshooting: 401, 403, 404, 429 & 400",
  description:
    "Fix common errors when connecting Claude Code or Codex to third-party AI relays: 404 (/v1 mismatch), 401/403 auth errors, 429 rate limits, 400 content blocked, $0 balances, and switching back to Claude subscription.",
  keywords: [
    "Claude Code 401 unauthorized",
    "Claude Code 404 /v1",
    "Claude Code 429 rate limit",
    "Codex wire_api chat",
    "content blocked API relay",
  ],
  eyebrow: "Troubleshooting",
  breadcrumb: "Troubleshooting",
  intro:
    "Most relay errors map directly to the HTTP status code. Walk through these six quick checks to separate a wrong Base URL from an invalid key, missing model ID, or rate limit.",
  outro:
    'Still failing? Switch to another station in the <a href="index-en.html#stations">relay directory</a> or double-check your minimal config in the <a href="guide-en.html">setup guide</a>.',
  sections: [
    {
      h: "1. 404 Not Found: check the /v1 suffix",
      body: [
        "A 404 means the URL path is wrong—not your API key. The #1 cause is a mismatched /v1 suffix:",
      ],
      list: [
        "Claude Code (Anthropic-compatible): usually omit /v1 from ANTHROPIC_BASE_URL because Claude Code appends /v1/messages.",
        "Codex (OpenAI-compatible): usually include /v1 in base_url (for example, https://openminds.one/v1).",
        "Make sure you did not paste the signup URL (/register) as the API endpoint.",
      ],
    },
    {
      h: "2. 401 / 403: key, balance, model ID, or auth header",
      body: [
        "The request reached the gateway, but authorization failed. Check in order:",
      ],
      list: [
        "Verify the entire API key was copied with no trailing spaces or missing characters.",
        "Check remaining balance and whether your key group allows the model you requested.",
        "Match the exact model ID string (case and hyphens matter).",
        "Claude Code sends ANTHROPIC_AUTH_TOKEN as Bearer. If a relay expects x-api-key, try ANTHROPIC_API_KEY instead.",
      ],
    },
    {
      h: "3. 429 Too Many Requests: rate limited",
      body: [
        "429 is throttling on the relay or upstream side—not a local bug. Avoid tight retry loops; pause briefly or switch to another station in the directory.",
      ],
    },
    {
      h: "4. 400 / content blocked: filters or incompatible payload",
      body: [
        "400 usually means either upstream moderation/language filtering or an unsupported request format:",
      ],
      list: [
        "Keep the prompt in one language (e.g., plain English or Chinese) and rephrase flagged text; if it repeats, try another relay.",
        "If Codex complains about the Responses API, set wire_api = \"chat\" in ~/.codex/config.toml.",
      ],
    },
    {
      h: "5. $0 balance after signup or empty model list",
      body: [
        "Neither usually means the station is broken:",
      ],
      list: [
        "$0 balance: sign out and sign back in—many relays grant signup credits at login, or require clicking a daily check-in/claim button.",
        "Model discovery failure: copy the raw model ID from the station's model page and set ANTHROPIC_MODEL or model manually.",
      ],
    },
    {
      h: "6. Switch back to your official Claude subscription",
      body: [
        "Environment variables override subscription login in Claude Code. Unset them and open a fresh terminal:",
      ],
      code: "unset ANTHROPIC_BASE_URL ANTHROPIC_AUTH_TOKEN ANTHROPIC_API_KEY ANTHROPIC_MODEL",
      after:
        "If you also saved them in ~/.bashrc, ~/.zshrc, or ~/.claude/settings.json, delete those entries so they do not return in new shells.",
    },
  ],
};

export const TROUBLESHOOTING_RU = {
  slug: "troubleshooting-ru.html",
  published: "2026-12-20",
  updated: "2026-12-20",
  articleType: "TechArticle",
  title: "Ошибки Claude Code и Codex через AI-прокси: 401, 403, 404, 429 и 400",
  description:
    "Быстрый разбор ошибок при подключении Claude Code и Codex к сторонним AI-прокси: 404 (ошибка с /v1), 401/403 авторизация, 429 лимит запросов, 400 content blocked, баланс $0 и возврат к официальной подписке.",
  keywords: [
    "ошибка 401 Claude Code",
    "ошибка 404 ANTHROPIC_BASE_URL",
    "ошибка 429 AI-прокси",
    "Codex wire_api chat",
    "content blocked Claude Code",
  ],
  eyebrow: "Ошибки",
  breadcrumb: "Разбор ошибок",
  intro:
    "Почти любую проблему со сторонним AI-прокси можно понять сразу по HTTP-коду ответа. Пройдите шесть пунктов ниже — обычно причина находится за пару минут.",
  outro:
    'Если ошибка остаётся, попробуйте другой сервис в <a href="index-ru.html#stations">каталоге AI-прокси</a> или сверьтесь с минимальным конфигом в <a href="guide-ru.html">инструкции по настройке</a>.',
  sections: [
    {
      h: "1. 404 Not Found: проверьте суффикс /v1",
      body: [
        "404 означает неверный путь к API, а не ошибку в ключе. Чаще всего проблема в /v1:",
      ],
      list: [
        "Claude Code (Anthropic-совместимый API): обычно без /v1 в ANTHROPIC_BASE_URL (клиент сам добавляет /v1/messages).",
        "Codex (OpenAI-совместимый API): обычно с /v1 в base_url (например, https://openminds.one/v1).",
        "Убедитесь, что случайно не вставили страницу регистрации (/register) вместо адреса API.",
      ],
    },
    {
      h: "2. 401 / 403: ключ, баланс, ID модели или заголовок",
      body: [
        "Запрос дошёл до шлюза, но не прошёл авторизацию. Проверьте по порядку:",
      ],
      list: [
        "Скопирован ли API-ключ целиком, без пробелов и обрезанных символов.",
        "Остался ли баланс и разрешена ли выбранная модель для группы вашего ключа.",
        "Совпадает ли ID модели символ в символ (регистр и дефисы важны).",
        "Claude Code отправляет ANTHROPIC_AUTH_TOKEN как Bearer. Если сервис ждёт x-api-key, попробуйте ANTHROPIC_API_KEY.",
      ],
    },
    {
      h: "3. 429 Too Many Requests: лимит запросов",
      body: [
        "429 — это ограничение частоты на стороне шлюза или апстрима, а не ошибка конфига. Не зацикливайте повторы: подождите или переключитесь на запасной сервис.",
      ],
    },
    {
      h: "4. 400 / content blocked: фильтр или несовместимый формат",
      body: [
        "400 обычно вызван либо фильтром контента/языка, либо неподдерживаемым форматом API:",
      ],
      list: [
        "Пишите промпт на одном языке и переформулируйте спорные фрагменты; если повторяется — смените сервис.",
        "Если Codex ругается на отсутствие Responses API, поставьте wire_api = \"chat\" в ~/.codex/config.toml.",
      ],
    },
    {
      h: "5. Баланс $0 после регистрации или пустой список моделей",
      body: [
        "Чаще всего сервис работает, просто нужна одна из проверок ниже:",
      ],
      list: [
        "Баланс $0: выйдите и войдите заново — бонус часто начисляется при входе или после нажатия кнопки чек-ина.",
        "Не грузится список моделей: скопируйте точный ID модели со страницы сервиса и укажите его вручную в ANTHROPIC_MODEL или config.toml.",
      ],
    },
    {
      h: "6. Как вернуться к официальной подписке Claude",
      body: [
        "Переменные окружения имеют приоритет над входом по подписке. Сбросьте их и откройте новый терминал:",
      ],
      code: "unset ANTHROPIC_BASE_URL ANTHROPIC_AUTH_TOKEN ANTHROPIC_API_KEY ANTHROPIC_MODEL",
      after:
        "Если они сохранены в ~/.bashrc, ~/.zshrc или ~/.claude/settings.json, удалите строки и оттуда, иначе они вернутся после перезапуска оболочки.",
    },
  ],
};

export const SUBPAGE_GROUPS = [
  { key: "guide", pages: { zh: GUIDE, en: GUIDE_EN, ru: GUIDE_RU } },
  { key: "explainer", pages: { zh: EXPLAINER, en: EXPLAINER_EN, ru: EXPLAINER_RU } },
  { key: "troubleshooting", pages: { zh: TROUBLESHOOTING, en: TROUBLESHOOTING_EN, ru: TROUBLESHOOTING_RU } },
];
