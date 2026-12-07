# Portfolio v4

Personal portfolio website in a hand-made zine style, built with Next.js 16, GSAP, Matter.js and Three.js. Fast by design: the site sells "websites that don't lag", so speed is part of the product.

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat&logo=typescript&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js_16-000000?style=flat&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React_19-61DAFB?style=flat&logo=react&logoColor=black)
![GSAP](https://img.shields.io/badge/GSAP-88CE02?style=flat&logo=greensock&logoColor=black)
![Three.js](https://img.shields.io/badge/Three.js-000000?style=flat&logo=threedotjs&logoColor=white)
![Playwright](https://img.shields.io/badge/Playwright-2EAD33?style=flat&logo=playwright&logoColor=white)

## About

Fourth version of my personal portfolio. A print zine on the web: cut-out letters, two-colour misregistered print, paper textures, stamps and reaction cats. Built with the Next.js App Router and server components by default, with GSAP animations, Matter.js physics, WebGL demos and Lenis smooth scrolling loaded only where they are needed.

Two languages: Ukrainian by default (`/…`) and English (`/en/…`).

🔗 **Live:** [yanchuk.dev](https://yanchuk.dev/)

## Pages

| Page | Route | Description |
| --- | --- | --- |
| **Home** | `/` | Hero, selected works, services, contact call |
| **Works** | `/works` | All projects with a filter |
| **Case** | `/works/[slug]` | Project case study with a transition to the next case |
| **About** | `/about` | Who I am and how I work |
| **Lab** | `/lab` | Live demos: animation, physics, shaders and page-speed experiments |
| **Contact** | `/contact` | Brief form with steps, sent to Telegram |
| **CV** | `/cv` | Printable résumé |
| **Privacy** | `/privacy` | Privacy policy and image credits |
| **404** | — | Themed not-found page |

## Features

- **"Imprint" preloader and page transitions** — a sheet prints the page in two inks with an offset, the inks align once the page is ready and the sheet drops into a tray. Honest: first visit per session only, holds until the page is really ready, shows the real build time, never blocks without JS
- **GSAP** — `useGSAP` from `@gsap/react`, SplitText, Flip and ScrollTrigger, loaded lazily so they stay out of the first bundle
- **Lenis** — smooth scrolling
- **Matter.js** — physics with real HTML elements (falling labels, cat drop)
- **Three.js** — WebGL lab demos, paused off-screen and in background tabs
- **Lab** — a registry of demos with one contract, lazy loading and pausing via IntersectionObserver
- **Reaction cats** — memes that react to actions and easter eggs, switchable with the "cats" toggle
- **Brief form** — multi-step brief sent to Telegram, protected by ALTCHA proof of work, rate limits and origin checks
- **i18n** — next-intl with `localePrefix: 'as-needed'` and hreflang on every page
- **SEO** — metadata, JSON-LD, sitemap, robots, OG images per page and `llms.txt`
- **Security** — strict CSP and security headers on every response, nothing loads from other origins
- **Accessibility** — keyboard focus, contrast on every interaction state, `prefers-reduced-motion` support, axe checks in tests
- **Responsive** — tuned for 1440 and 390 px, no horizontal scroll on mobile

## Tech Stack

| Technology | Purpose |
| --- | --- |
| Next.js 16 | React framework (App Router, server components) |
| React 19 | UI |
| TypeScript | Type safety |
| next-intl | Localisation (uk / en) |
| GSAP + @gsap/react | Animations, SplitText, Flip, ScrollTrigger |
| Lenis | Smooth scrolling |
| Matter.js | 2D physics |
| Three.js | WebGL demos |
| ALTCHA | Spam protection without captchas or cookies |
| Vercel Web Analytics | Cookieless visit statistics, only on Vercel deployments |
| Upstash Redis + Ratelimit | Shared rate limits for the brief form |
| next/font | Local fonts with only the needed subsets |
| Playwright + axe-core | End-to-end, visual and accessibility tests |
| ESLint + dependency-cruiser | Linting and layer rules |

## Performance targets

Lighthouse Performance ≥ 95 on mobile, LCP < 2 s, CLS < 0.05, INP < 200 ms, no long tasks over 200 ms during load. Animations use only `transform`, `opacity` and `filter`. Every ticker, observer and ScrollTrigger is cleaned up on unmount. Run `npm run speed` to measure.

## Project structure

```text
design/          approved prototype, research and source assets (not part of the app)
src/
  app/           routes only: metadata, JSON-LD and the list of sections
  components/    ui, layout, cats, forms, sections/<page>
  hooks/         one hook per file: use-*.ts
  lib/           client utilities (gsap, lenis, zine effects, cats, nav)
  server/        brief API: ALTCHA, rate limits, Telegram
  config/        site, metadata, fonts
  constants/     motion, cats, storage, media
  content/       projects and credits
  i18n/          next-intl routing and request config
  styles/        global and per-page styles
messages/        uk.json, en.json
tests/           e2e (Playwright) and unit tests
```

Layers depend only downwards: `app → components → hooks → lib → config/constants/types`. `npm run check:deps` enforces it.

## Getting Started

Requires Node.js 20 or newer.

```bash
# Install dependencies
npm install

# Copy environment variables and fill them in
cp .env.example .env.local

# Start development server
npm run dev

# Build for production
npm run build
npm start
```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server on port 3000 |
| `npm run build` | Production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript for the app and the tests |
| `npm run check:deps` | Checks layer rules and import cycles |
| `npm run test:unit` | Unit tests (Node test runner) |
| `npm run test:e2e` | Builds, then runs Playwright tests on port 3400 |
| `npm run test:e2e:only` | Runs Playwright tests on the existing build |
| `npm run verify` | Lint, types, deps, unit and e2e in one go |
| `npm run speed` | Measures page speed |
| `npm run glyphs:press` | Regenerates the press glyphs |

Playwright settings: `E2E_PORT` (default 3400) and `E2E_WORKERS` (for example `E2E_WORKERS=2`).

## Brief form → Telegram

The brief from `/contact` arrives as a Telegram message. All variables are server-only: never prefix them with `NEXT_PUBLIC_`.

1. **`TELEGRAM_BOT_TOKEN`** — open [@BotFather](https://t.me/BotFather), send `/newbot`, follow the steps and copy the token (`123456789:AAH…`).
2. **`TELEGRAM_CHAT_ID`** — who receives the briefs:
   - yourself: send any message to your bot, then open `https://api.telegram.org/bot<TOKEN>/getUpdates` and copy `message.chat.id`;
   - a group or channel: add the bot there (as an admin for a channel), post a message and take the id the same way (starts with `-100…`).
3. **`ALTCHA_HMAC_KEY`** — a secret of at least 32 characters that signs ALTCHA challenges: `openssl rand -hex 32`.

Optional: `TELEGRAM_API_BASE` changes the Bot API address (https only; http is allowed for localhost, which the e2e tests use for a local mock).

Without these variables the form answers 503 and the rest of the site works as usual.

## Hosting and multiple instances

The form keeps its rate limits (5 briefs and 30 challenges per 10 minutes per visitor) and used ALTCHA challenges in a store:

- **Upstash Redis** — set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` (Upstash console → your database → REST API); the `KV_REST_API_URL` and `KV_REST_API_TOKEN` that the Vercel Marketplace integration creates work too. **Required on Vercel**, where functions run in several instances and start cold.
- **Process memory** — used when Upstash is not set. Fine for `next dev`, the e2e server and a single `next start`.

Visitor addresses are never stored, only a keyed one-way hash of them.

Which visitor address the server trusts:

- **Vercel** — nothing to set, the platform's own headers are used.
- **Your own reverse proxy** (nginx, Caddy, a CDN) — set `TRUSTED_PROXY_HOPS` to the number of proxies that append to `X-Forwarded-For`, usually `1`.
- **Bare `next start`** — no header is trusted and every visitor shares one rate limit. The server log warns about it once.

Also set `NEXT_PUBLIC_SITE_URL` (no trailing slash) in production once the domain is ready: it is used for canonical links, hreflang, the sitemap, JSON-LD and `llms.txt`.

## Author

Designed and developed by **Ihor Yanchuk**
[GitHub](https://github.com/Vergos1)
