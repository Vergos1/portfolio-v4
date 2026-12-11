import type { Locale } from '@/i18n/routing';
import type { Project, ProjectData } from '@/types';

export const PROJECTS: ProjectData[] = [
  {
    "slug": "ionov",
    "type": "shop",
    "year": 2026,
    "accent": "#F5A623",
    "cover": "/img/cover-ionov.jpg",
    "shots": [
      "/img/ionov-1.jpg",
      "/img/ionov-2.jpg",
      "/img/ionov-3.jpg",
      "/img/ionov-4.jpg"
    ],
    "video": {
      "webm": "/video/ionov-card.webm",
      "mp4": "/video/ionov-card.mp4"
    },
    "film": {
      "webm": "/video/ionov-film.webm",
      "mp4": "/video/ionov-film.mp4",
      "poster": "/img/ionov-film.jpg",
      "small": { "webm": "/video/ionov-film-720.webm", "mp4": "/video/ionov-film-720.mp4" }
    },
    "stack": "Shopify Hydrogen, React Router 7, TypeScript, Tailwind CSS 4",
    "uk": {
      "title": "Ionov Store",
      "client": "Магазин техніки, Вінниця",
      "role": "Розробка магазину на Shopify",
      "term": "3 дні",
      "short": "Магазин техніки Apple з Вінниці: нові й вживані iPhone, Mac та iPad, порівняння моделей, кошик і кабінет покупця.",
      "task": "Магазин техніки продає нові й вживані iPhone, Mac, iPad, годинники й навушники, а вживані пристрої ще й різняться станом. Потрібна була вітрина, де модель легко знайти й порівняти з телефона, а банери, знижки й добірки команда змінює сама в адмінці Shopify, без програміста.",
      "did": [
        "Каталог на 100 товарів у 9 розділах: фільтри, сортування й сторінки, а в кожного вживаного пристрою видно оцінку стану.",
        "Пошук підказує товари, поки ви друкуєте. Пристрої можна порівняти по четверо поруч і зберегти в обране.",
        "Кошик виїжджає збоку й не забирає зі сторінки, оплата через Shop Pay і оформлення Shopify. Покупець входить без пароля, бачить свої замовлення, доставку й повернення і повторює замовлення однією кнопкою.",
        "Пошук, фільтри й кнопка «Купити» працюють, навіть якщо скрипти сторінки не завантажилися: кожну сторінку збирає сервер."
      ],
      "rLead": "Магазин новий, тож замірів «до і після» немає. Ось що перевірено.",
      "sLead": "Кадри з відеоогляду магазину.",
      "result": {
        "big": "1 000+",
        "label": "автотестів перевіряють кошик, пошук, фільтри й кабінет"
      },
      "result2": {
        "big": "15",
        "label": "сторінок перевірено на доступність на комп’ютері й телефоні"
      },
      "quote": null
    },
    "en": {
      "media": {
        "cover": "/img/cover-ionov-en.jpg",
        "shots": [
          "/img/ionov-en-1.jpg",
          "/img/ionov-en-2.jpg",
          "/img/ionov-en-3.jpg",
          "/img/ionov-en-4.jpg"
        ],
        "video": {
          "webm": "/video/ionov-en-card.webm",
          "mp4": "/video/ionov-en-card.mp4"
        },
        "film": {
          "webm": "/video/ionov-en-film.webm",
          "mp4": "/video/ionov-en-film.mp4",
          "poster": "/img/ionov-en-film.jpg",
          "small": {
            "webm": "/video/ionov-en-film-720.webm",
            "mp4": "/video/ionov-en-film-720.mp4"
          }
        }
      },
      "title": "Ionov Store",
      "client": "Electronics store, Vinnytsia",
      "role": "Shopify store build",
      "term": "3 days",
      "short": "An Apple electronics store from Vinnytsia: new and used iPhone, Mac and iPad, side-by-side comparison, a cart and a customer account.",
      "task": "The electronics store sells new and used iPhones, Macs, iPads, watches and headphones, and used devices also differ in condition. It needed a storefront where a model is easy to find and compare on a phone, and where the team changes banners, discounts and collections in the Shopify admin on its own, without a developer.",
      "did": [
        "A 100-product catalogue in 9 sections: filters, sorting and pages, and every used device shows its condition grade.",
        "Search suggests products as you type. Devices can be compared four at a time and saved to a wishlist.",
        "The cart slides in from the side and keeps you on the page, with Shop Pay and Shopify checkout. Customers sign in without a password, see their orders, deliveries and refunds, and repeat an order in one click.",
        "Search, filters and the Buy button work even when the page’s scripts haven’t loaded: the server builds every page."
      ],
      "rLead": "It’s a new store, so there’s no before and after to measure. Here’s what is checked instead.",
      "sLead": "Frames from the store’s video tour.",
      "result": {
        "big": "1,000+",
        "label": "automated tests check the cart, search, filters and account"
      },
      "result2": {
        "big": "15",
        "label": "pages checked for accessibility on desktop and phone"
      },
      "quote": null
    }
  },
  {
    "slug": "vault",
    "type": "app",
    "year": 2026,
    "accent": "#D4F542",
    "cover": "/img/cover-vault.jpg",
    "shots": [
      "/img/vault-1.jpg",
      "/img/vault-2.jpg",
      "/img/vault-3.jpg",
      "/img/vault-4.jpg"
    ],
    "video": {
      "webm": "/video/vault-card.webm",
      "mp4": "/video/vault-card.mp4"
    },
    "film": {
      "webm": "/video/vault-film.webm",
      "mp4": "/video/vault-film.mp4",
      "poster": "/img/vault-film.jpg",
      "small": {
        "webm": "/video/vault-film-720.webm",
        "mp4": "/video/vault-film-720.mp4"
      }
    },
    "stack": "Electron, React 19, TypeScript, SQLite, Drizzle ORM, Tailwind CSS",
      "stackMore": "shadcn/ui, PWA, Cloudflare Workers, Zustand, TanStack Query, Zod, Recharts, dnd-kit, cmdk, Sonner, CodeMirror, xterm.js, rehype-highlight, Sucrase, qrcode, jsQR, electron-updater, Storybook, Wrangler, Playwright",
    "uk": {
      "title": "Vault",
      "client": "Власний продукт, Windows",
      "role": "Розробка десктопного застосунку",
      "term": "в роботі",
      "short": "Особиста база знань розробника для Windows: нотатки, сніпети, дошки, фінанси й пошук роботи в одному застосунку.",
      "task": "Фрілансеру-розробнику потрібне одне місце для всього, що розсипане по закладках, нотатках і таблицях: код і фікси, клієнти й проєкти, гроші та пошук роботи. Дані мають лишатися на комп’ютері, а потрібний запис знаходитись за секунду, тож це застосунок для Windows із локальною базою.",
      "did": [
        "Пошук по всьому одразу (Ctrl+K): нотатки, сніпети, фікси, закладки й навіть вміст PDF, без інтернету.",
        "Розділи під роботу фрілансера: дошки з чек-листами й таймером, шаблони з версіями, клієнти й проєкти, пошук роботи, фінанси з доходами, боргами та планами.",
        "ШІ-чат (Ctrl+J) і підказки міток: 10 провайдерів на вибір, від безкоштовного Gemini до локальних Ollama й LM Studio; ключ шифрується ключем Windows.",
        "Інструменти розробника всередині: запуск проєктів, вбудований термінал, GitHub, сніпети з підсвіткою коду, галереї, англійська зі словником.",
        "Додавати можна звідусіль: розширення Chrome, Telegram-бот, глобальна Ctrl+Shift+Space. Телефонний PWA показує нотатки й чек-листи, навіть коли комп’ютер вимкнено: копія шифрується ще на ПК, а Cloudflare бачить лише шифр.",
        "Дані не замкнені: щоденний автобекап у файл .vaultbak, експорт у Markdown, JSON і календар .ics, імпорт із JSON, CSV та Anki, у тому числі згенерованого ШІ. Застосунок оновлюється сам."
      ],
      "rLead": "Це мій власний продукт, тож замірів «до і після» немає. Ось що вимірюється.",
      "sLead": "Екрани застосунку з відеоогляду.",
      "result": { "big": "34", "label": "розділи в меню: від дошок і фінансів до пошуку роботи й англійської" },
      "result2": { "big": "10", "label": "ШІ-провайдерів на вибір, ключ шифрується ключем Windows" },
      "quote": null
    },
    "en": {
      "media": {
        "cover": "/img/cover-vault-en.jpg",
        "shots": [
          "/img/vault-en-1.jpg",
          "/img/vault-en-2.jpg",
          "/img/vault-en-3.jpg",
          "/img/vault-en-4.jpg"
        ],
        "video": {
          "webm": "/video/vault-en-card.webm",
          "mp4": "/video/vault-en-card.mp4"
        },
        "film": {
          "webm": "/video/vault-en-film.webm",
          "mp4": "/video/vault-en-film.mp4",
          "poster": "/img/vault-en-film.jpg",
          "small": {
            "webm": "/video/vault-en-film-720.webm",
            "mp4": "/video/vault-en-film-720.mp4"
          }
        }
      },
      "title": "Vault",
      "client": "Own product, Windows",
      "role": "Desktop app build",
      "term": "ongoing",
      "short": "A developer’s personal knowledge base for Windows: notes, snippets, boards, finances and a job search in one app.",
      "task": "A freelance developer needs one place for everything that is scattered across bookmarks, notes and spreadsheets: code and fixes, clients and projects, money and the job search. The data has to stay on the computer and a record has to be found in a second, so it is a Windows app with a local database.",
      "did": [
        "One search for everything (Ctrl+K): notes, snippets, fixes, bookmarks and even the text inside PDFs, with no internet needed.",
        "Sections for a freelancer’s work: boards with checklists and a timer, versioned templates, clients and projects, a job search, finances with income, debts and plans.",
        "An AI chat (Ctrl+J) and tag suggestions: 10 providers to choose from, from the free Gemini to local Ollama and LM Studio; the key is encrypted with the Windows key.",
        "Developer tools built in: launching projects, an embedded terminal, GitHub, snippets with code highlighting, galleries, English with a vocabulary.",
        "Notes come in from anywhere: a Chrome extension, a Telegram bot, a global Ctrl+Shift+Space. A phone PWA shows notes and checklists even when the computer is off: the copy is encrypted on the PC and Cloudflare sees only ciphertext.",
        "The data is never locked in: a daily .vaultbak backup, export to Markdown, JSON and a .ics calendar, import from JSON, CSV and Anki, including AI-generated files. The app updates itself."
      ],
      "rLead": "It’s my own product, so there is no before and after to measure. Here’s what is measured instead.",
      "sLead": "Screens of the app from the video tour.",
      "result": { "big": "34", "label": "sections in the menu: from boards and finances to a job search and English" },
      "result2": { "big": "10", "label": "AI providers to choose from, the key is encrypted with the Windows key" },
      "quote": null
    }
  },
  {
    "slug": "tesma",
    "type": "shop",
    "year": 2025,
    "accent": "#8E2B17",
    "cover": "/img/cover-tesma.jpg",
    "shots": [
      "/img/tesma-1.jpg",
      "/img/tesma-2.jpg"
    ],
    "stack": "Nuxt, Medusa, LiqPay, Nova Poshta API",
    "uk": {
      "title": "Тесьма",
      "client": "Бренд одягу, Київ",
      "role": "Розробка магазину й підбору розміру",
      "term": "10 тижнів",
      "short": "Магазин київської марки одягу. Покупець один раз вводить мірки, і сайт радить розмір під кожну модель.",
      "task": "Марка шиє в Києві малими партіями, і третина замовлень поверталася через розмір. Таблиці розмірів ніхто не читав, а менеджерка щодня відповідала в Instagram на «а мені M чи L?».",
      "did": [
        "Каталог на 3 000 позицій на Nuxt і Medusa: фільтри працюють без перезавантаження навіть на слабкому телефоні.",
        "Підбір розміру: покупець вводить чотири мірки один раз, і на кожній картці бачить свій розмір з поясненням, як сяде.",
        "Оплата через LiqPay, доставка через API Нової пошти з вибором відділення на мапі.",
        "Пошиття під замовлення для вишиванок: окремий сценарій з термінами й передоплатою."
      ],
      "result": {
        "big": "−31%",
        "label": "повернень через розмір за перші 3 місяці"
      },
      "result2": {
        "big": "1,4 с",
        "label": "перший екран каталогу на 4G"
      },
      "quote": null
    },
    "en": {
      "title": "Tesma",
      "client": "Clothing brand, Kyiv",
      "role": "Shop build and size advisor",
      "term": "10 weeks",
      "short": "A shop for a Kyiv clothing brand. Buyers enter their measurements once and the site suggests a size for every model.",
      "task": "The brand sews small batches in Kyiv, and a third of the orders came back because of the size. Nobody read the size charts, and the manager spent every day answering “am I an M or an L?” in Instagram DMs.",
      "did": [
        "A 3,000-item catalogue on Nuxt and Medusa: filters work without reloads even on a weak phone.",
        "Size advisor: buyers enter four measurements once and see their size on every product card, with a note on how it will fit.",
        "Payments via LiqPay, delivery via the Nova Poshta API with a branch picker on the map.",
        "Made-to-order embroidered shirts: a separate flow with timing and a prepayment."
      ],
      "result": {
        "big": "−31%",
        "label": "size-related returns in the first 3 months"
      },
      "result2": {
        "big": "1.4 s",
        "label": "first screen of the catalogue on 4G"
      },
      "quote": null
    }
  },
  {
    "slug": "zerno",
    "type": "shop",
    "year": 2025,
    "accent": "#E5622D",
    "cover": "/img/cover-zerno.jpg",
    "shots": [
      "/img/zerno-1.jpg",
      "/img/zerno-2.jpg"
    ],
    "stack": "Next.js, Shopify Storefront API, Stripe Billing, Nova Poshta API",
    "uk": {
      "title": "Зерно",
      "client": "Обсмажувальня кави, Львів",
      "role": "Магазин і кабінет підписки",
      "term": "8 тижнів",
      "short": "Магазин львівської обсмажувальні з підпискою: пауза, пропуск чи зміна сорту в один дотик.",
      "task": "Підписку вели в Google-таблиці, а щоб пропустити поставку, клієнт мав написати в Telegram. Половина відписок траплялася саме через те, що «незручно поставити на паузу».",
      "did": [
        "Магазин на Next.js із каталогом сортів, профілем смаку й підбором під спосіб заварювання.",
        "Кабінет підписки: календар поставок, пропуск, пауза, зміна сорту й адреси без дзвінків.",
        "Трекінг замовлення від обсмаження до відділення Нової пошти.",
        "Запис на суботній каппінг прямо з сайту."
      ],
      "result": {
        "big": "−44%",
        "label": "відписок за пів року після запуску"
      },
      "result2": {
        "big": "2×",
        "label": "більше активних підписок за рік"
      },
      "quote": null
    },
    "en": {
      "title": "Zerno",
      "client": "Coffee roastery, Lviv",
      "role": "Shop and subscription dashboard",
      "term": "8 weeks",
      "short": "A shop for a Lviv roastery with a subscription you can pause, skip or switch in one tap.",
      "task": "Subscriptions lived in a Google Sheet, and to skip a delivery a customer had to message them on Telegram. Half of the cancellations happened because pausing was “too awkward”.",
      "did": [
        "A Next.js shop with a coffee catalogue, taste profiles and a picker based on how you brew.",
        "Subscription dashboard: a delivery calendar, skip, pause, switch coffee or address, no calls needed.",
        "Order tracking from the roast to the Nova Poshta branch.",
        "Booking for the Saturday cupping right on the site."
      ],
      "result": {
        "big": "−44%",
        "label": "cancellations in the six months after launch"
      },
      "result2": {
        "big": "2×",
        "label": "more active subscriptions within a year"
      },
      "quote": null
    }
  },
  {
    "slug": "orthogon",
    "type": "site",
    "year": 2026,
    "accent": "#111211",
    "cover": "/img/cover-orthogon.jpg",
    "shots": [
      "/img/orthogon-1.jpg",
      "/img/orthogon-2.jpg"
    ],
    "stack": "Astro, Three.js, GSAP, Directus",
    "uk": {
      "title": "Ортогон",
      "client": "Архітектурне бюро, Львів",
      "role": "Сайт бюро з 3D-галереєю",
      "term": "9 тижнів",
      "short": "Сайт архбюро зі Львова: моделі будівель можна покрутити, і вони вантажаться, тільки коли до них догорнули.",
      "task": "Бюро хотіло показувати будівлі так, як їх бачить замовник на макеті. Старий сайт вантажив сорок мегабайт рендерів на першому екрані й відкривався на телефоні майже п’ять секунд.",
      "did": [
        "Переніс об’єкти в glTF, стиснув у шість разів і вантажу модель тільки тоді, коли до неї доходить прокрутка.",
        "3D-перегляд із режимами «поверхи», «розріз» і «світло о 18:00» на Three.js.",
        "Усе інше зібрано статикою на Astro, контент у Directus, бюро додає проєкти саме.",
        "Галерея проєктів з плавними переходами на GSAP без втрати швидкості."
      ],
      "result": {
        "big": "1,2 с",
        "label": "перший екран на телефоні з 4G, було 4,8 с"
      },
      "result2": {
        "big": "6×",
        "label": "легші 3D-моделі після стиснення"
      },
      "quote": null
    },
    "en": {
      "title": "Orthogon",
      "client": "Architecture bureau, Lviv",
      "role": "Bureau website with a 3D gallery",
      "term": "9 weeks",
      "short": "A site for a Lviv architecture bureau: building models you can spin, which load only when you scroll to them.",
      "task": "The bureau wanted to show buildings the way a client sees them on a model. The old site loaded forty megabytes of renders on the first screen and took almost five seconds to open on a phone.",
      "did": [
        "Moved the buildings to glTF, compressed them six times and load each model only when the scroll reaches it.",
        "A Three.js 3D viewer with “floors”, “section” and “light at 6 pm” modes.",
        "Everything else is static on Astro, the content is in Directus and the bureau adds projects on its own.",
        "A project gallery with smooth GSAP transitions that cost nothing in speed."
      ],
      "result": {
        "big": "1.2 s",
        "label": "first screen on a 4G phone, was 4.8 s"
      },
      "result2": {
        "big": "6×",
        "label": "lighter 3D models after compression"
      },
      "quote": null
    }
  },
  {
    "slug": "polaris",
    "type": "cabinet",
    "year": 2025,
    "accent": "#2F6FEB",
    "cover": "/img/cover-polaris.jpg",
    "shots": [
      "/img/polaris-1.jpg",
      "/img/polaris-2.jpg"
    ],
    "stack": "Next.js, React Query, Mapbox, Node.js, PostgreSQL, Vchasno API",
    "uk": {
      "title": "Полярис",
      "client": "Логістична компанія, Одеса",
      "role": "CRM і кабінет перевізника",
      "term": "5 місяців",
      "short": "CRM логістичної компанії: заявка, рейси на мапі й документи в одному вікні замість трьох систем і Excel.",
      "task": "Диспетчери вели заявки у трьох системах і Excel, а щоб дізнатися, де вантаж, кілька разів на день дзвонили водіям. Нова заявка займала дев’ять кроків у трьох вкладках.",
      "did": [
        "Кабінет на Next.js: заявки, рейси, водії, клієнти й звіти в одному інтерфейсі.",
        "Мапа рейсів у реальному часі з попередженнями про затримки, без дзвінків водіям.",
        "Документи з підписом КЕП через Вчасно: ТТН, CMR, акти й рахунки.",
        "Шар, який зводить статуси з трьох старих систем до одного вигляду, щоб перехід був поступовим."
      ],
      "result": {
        "big": "9 → 3",
        "label": "кроки у створенні заявки"
      },
      "result2": {
        "big": "−70%",
        "label": "дзвінків водіям за тиждень"
      },
      "quote": null
    },
    "en": {
      "title": "Polaris",
      "client": "Logistics company, Odesa",
      "role": "Carrier CRM and dashboard",
      "term": "5 months",
      "short": "A logistics CRM: orders, live trips on a map and documents in one window instead of three systems and Excel.",
      "task": "Dispatchers kept orders in three systems and Excel and called drivers several times a day to find out where the cargo was. A new order took nine steps across three tabs.",
      "did": [
        "A Next.js dashboard: orders, trips, drivers, clients and reports in one interface.",
        "A live trip map with delay alerts, so nobody has to call the drivers.",
        "Documents signed with a qualified e-signature via Vchasno: waybills, CMRs, acts and invoices.",
        "A layer that maps statuses from three legacy systems into one view, so the switch could be gradual."
      ],
      "result": {
        "big": "9 → 3",
        "label": "steps to create an order"
      },
      "result2": {
        "big": "−70%",
        "label": "calls to drivers per week"
      },
      "quote": null
    }
  },
  {
    "slug": "kvarta",
    "type": "cabinet",
    "year": 2023,
    "accent": "#5B3DF5",
    "cover": "/img/cover-kvarta.jpg",
    "shots": [
      "/img/kvarta-1.jpg",
      "/img/kvarta-2.jpg"
    ],
    "stack": "React, D3, TypeScript, Node.js, PostgreSQL, monobank API",
    "uk": {
      "title": "Кварта",
      "client": "Сервіс для ФОП, Київ",
      "role": "Фінансовий дашборд",
      "term": "4 місяці",
      "short": "Дашборд для ФОП третьої групи: виручка, єдиний податок і касові розриви на одному екрані.",
      "task": "Сервіс показував ФОПам виручку з банків, але квартальний звіт рахувався в браузері шість секунд і підвішував вкладку. Касові розриви користувачі бачили, тільки коли вже не вистачало грошей на податок.",
      "did": [
        "Переніс агрегацію звітів із браузера в SQL: звіт рахується на сервері й приходить готовим.",
        "Графіки на D3 з підказкою, коли й чому буде касовий розрив.",
        "Синхронізація з monobank і ПриватБанком, чеки з ПРРО.",
        "Нагадування про ліміт третьої групи й про дати сплати податків."
      ],
      "result": {
        "big": "0,8 с",
        "label": "квартальний звіт, було 6 с"
      },
      "result2": {
        "big": "3 418",
        "label": "операцій у звіті без гальм"
      },
      "quote": null
    },
    "en": {
      "title": "Kvarta",
      "client": "A service for sole traders, Kyiv",
      "role": "Finance dashboard",
      "term": "4 months",
      "short": "A dashboard for Ukrainian sole traders: revenue, single tax and cash gaps on one screen.",
      "task": "The service showed sole traders their bank revenue, but the quarterly report was calculated in the browser for six seconds and froze the tab. Users only noticed a cash gap when there wasn’t enough money left for the tax.",
      "did": [
        "Moved report aggregation from the browser into SQL: the report is calculated on the server and arrives ready.",
        "D3 charts with a hint about when and why a cash gap will happen.",
        "Sync with monobank and PrivatBank, plus receipts from the cash register.",
        "Reminders about the tax group limit and payment dates."
      ],
      "result": {
        "big": "0.8 s",
        "label": "quarterly report, was 6 s"
      },
      "result2": {
        "big": "3,418",
        "label": "transactions in a report, no lag"
      },
      "quote": null
    }
  },
  {
    "slug": "arena",
    "type": "cabinet",
    "year": 2024,
    "accent": "#FF2E63",
    "cover": "/img/cover-arena.jpg",
    "shots": [
      "/img/arena-1.jpg",
      "/img/arena-2.jpg"
    ],
    "stack": "TypeScript, Canvas, Node.js, Redis",
    "uk": {
      "title": "Арена 24",
      "client": "Квитковий сервіс, Київ",
      "role": "Схема залу й оформлення квитка",
      "term": "3 місяці",
      "short": "Продаж квитків зі схемою залу на 12 000 місць: наближаєте пальцем і обираєте конкретне крісло.",
      "task": "Схема залу була зібрана з 12 000 DOM-елементів і на слабких телефонах просто не відкривалася. Майже половина покупців приходить саме з таких телефонів, і вони йшли до конкурентів.",
      "did": [
        "Переписав схему на Canvas: масштаб, перетягування й вибір місця працюють плавно навіть на телефоні за $100.",
        "Резерв місць на 10 хвилин через Redis, щоб двоє людей не купили одне крісло.",
        "Фото виду з ряду, щоб не купувати кота в мішку.",
        "Квиток, який відкривається без інтернету, якщо на арені поганий зв’язок."
      ],
      "result": {
        "big": "60 fps",
        "label": "схема залу на слабкому Android"
      },
      "result2": {
        "big": "+27%",
        "label": "покупок з мобільних"
      },
      "quote": null
    },
    "en": {
      "title": "Arena 24",
      "client": "Ticketing service, Kyiv",
      "role": "Seat map and checkout",
      "term": "3 months",
      "short": "Ticket sales with a 12,000-seat hall map: pinch to zoom and pick the exact seat.",
      "task": "The seat map was built from 12,000 DOM elements and simply didn’t open on weak phones. Almost half of the buyers come from exactly those phones, and they went to competitors.",
      "did": [
        "Rewrote the map on Canvas: zoom, drag and seat picking stay smooth even on a $100 phone.",
        "A 10-minute seat hold with Redis, so two people can’t buy the same seat.",
        "A photo of the view from each row, so nobody buys blind.",
        "A ticket that opens offline when the arena has bad signal."
      ],
      "result": {
        "big": "60 fps",
        "label": "seat map on a weak Android"
      },
      "result2": {
        "big": "+27%",
        "label": "purchases from mobile"
      },
      "quote": null
    }
  },
  {
    "slug": "seasons",
    "type": "motion",
    "year": 2024,
    "accent": "#6E7B3A",
    "cover": "/img/cover-seasons.jpg",
    "shots": [
      "/img/seasons-1.jpg",
      "/img/seasons-2.jpg"
    ],
    "stack": "Astro, GSAP, Lenis",
    "uk": {
      "title": "Сезони",
      "client": "Сироварня під Вінницею",
      "role": "Промосторінка зі scroll-історією",
      "term": "5 тижнів",
      "short": "Промосторінка сироварні: прокрутка йде порами року, від травневого молока до лютневої дегустації.",
      "task": "Сироварня продавала дегустації, але на старому сайті був прайс і три фото. Пояснити, чому сир витримують дев’ять місяців і чому він стільки коштує, не вдавалося.",
      "did": [
        "Scroll-історія з чотирьох розділів на GSAP: кожен розділ відповідає порі року й місяцю виробництва.",
        "Усе на Astro, анімація вантажиться після першого екрана, тому сторінка відкривається швидко.",
        "Запис на дегустацію з вибором суботи.",
        "Карта «де купити» з ринками й крамницями."
      ],
      "result": {
        "big": "3:40",
        "label": "середній час на сторінці"
      },
      "result2": {
        "big": "2×",
        "label": "більше записів на дегустації"
      },
      "quote": null
    },
    "en": {
      "title": "Seasons",
      "client": "Cheese dairy near Vinnytsia",
      "role": "Promo page with a scroll story",
      "term": "5 weeks",
      "short": "A promo page for a cheese dairy: the scroll moves through the seasons, from May milk to a February tasting.",
      "task": "The dairy sold tastings, but the old site had a price list and three photos. It couldn’t explain why the cheese ages for nine months and why it costs what it does.",
      "did": [
        "A four-chapter GSAP scroll story: each chapter is a season and a month of production.",
        "Everything on Astro, the animation loads after the first screen, so the page opens fast.",
        "Tasting booking with a Saturday picker.",
        "A “where to buy” map with markets and shops."
      ],
      "result": {
        "big": "3:40",
        "label": "average time on page"
      },
      "result2": {
        "big": "2×",
        "label": "more tasting bookings"
      },
      "quote": null
    }
  },
  {
    "slug": "bot",
    "type": "bot",
    "year": 2025,
    "accent": "#F0B43C",
    "cover": "/img/cover-bot.jpg",
    "shots": [
      "/img/bot-1.jpg",
      "/img/bot-2.jpg"
    ],
    "nda": "/img/bot-nda.jpg",
    "stack": "Node.js, grammY, PostgreSQL, Redis, React admin",
    "uk": {
      "title": "Нагадайко",
      "client": "Мережа барбершопів «Борода», Київ",
      "role": "Telegram-бот запису й адмінка",
      "term": "6 тижнів",
      "short": "Telegram-бот запису для мережі з шести барбершопів: вільні слоти, нагадування за 2 години, перенесення в один дотик.",
      "task": "Записували через дзвінки й Instagram, адміністратори вели розклад у паперовому журналі. Кожен п’ятий клієнт не приходив, а майстри дізнавалися про це вже в кріслі.",
      "did": [
        "Бот запису на grammY: майстер, послуга, вільний слот, підтвердження, без застосунків і реєстрацій.",
        "Нагадування за 2 години з кнопками «Буду», «Запізнюсь», «Перенести».",
        "Окремий бот для майстрів із розкладом на день і можливістю закрити слот.",
        "Адмінка на React для мережі: розклад шести точок, неявки, повторні візити."
      ],
      "result": {
        "big": "−62%",
        "label": "неявок після нагадувань"
      },
      "result2": {
        "big": "84%",
        "label": "записів іде через бота"
      },
      "quote": null,
      "ndaNote": "Як показати проєкт, де нема що показувати або не можна: головна обкладинка — телефон зі справжнім сценарієм діалогу, а для закритої адмінки — обкладинка «Під NDA» з розмитим інтерфейсом і двома цифрами. Деталі показую наживо на дзвінку, з дозволу замовника."
    },
    "en": {
      "title": "Nahadaiko",
      "client": "Boroda barbershop chain, Kyiv",
      "role": "Telegram booking bot and admin",
      "term": "6 weeks",
      "short": "A Telegram booking bot for a chain of six barbershops: free slots, a reminder 2 hours ahead, rescheduling in one tap.",
      "task": "Bookings came by phone and Instagram, and the admins kept the schedule in a paper notebook. One client in five didn’t show up, and the barbers found out with an empty chair.",
      "did": [
        "A booking bot on grammY: barber, service, free slot, confirmation, no apps or sign-ups.",
        "A reminder 2 hours ahead with “Coming”, “Running late” and “Reschedule” buttons.",
        "A separate bot for barbers with their day’s schedule and an option to close a slot.",
        "A React admin for the chain: the schedule of six shops, no-shows, repeat visits."
      ],
      "result": {
        "big": "−62%",
        "label": "no-shows after reminders"
      },
      "result2": {
        "big": "84%",
        "label": "of bookings come through the bot"
      },
      "quote": null,
      "ndaNote": "How to show a project with nothing to show, or one you’re not allowed to show: the main cover is a phone with the real dialogue flow, and for the private admin there’s an “Under NDA” cover with a blurred interface and two numbers. The details I show live on a call, with the client’s permission."
    }
  }
];

export const projectsFor = (locale: Locale): Project[] =>
  PROJECTS.map(({ uk, en, ...rest }) => {
    const { media, ...text } = locale === 'en' ? en : uk;
    return { ...rest, ...media, ...text };
  });

export const projectFor = (locale: Locale, slug: string): Project | undefined =>
  projectsFor(locale).find(p => p.slug === slug);
