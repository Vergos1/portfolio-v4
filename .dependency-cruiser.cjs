const GROUP_ROOT = '^(src/(?:components/sections/[^/]+|components/[^/]+|[^/]+))(?:/|$)';
const IN_GROUP = '^src/(?:components/sections/[^/]+|components/[^/]+|hooks|lib|server|config|constants|types|content|i18n)/.';
const GROUP_INDEX = '^src/(?:components/sections/[^/]+|components/[^/]+|hooks|lib|server|config|constants|types)/index\\.ts$';

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      comment:
        'Circular dependency. Import the module that actually exports the thing (e.g. ../book-face), ' +
        'not the barrel of your own group, and move shared code down a layer.',
      severity: 'error',
      from: {},
      to: { circular: true },
    },

    {
      name: 'layer-app-is-top',
      comment: 'Routes (src/app) and src/proxy.ts sit on top: no other module imports them.',
      severity: 'error',
      from: { pathNot: '^src/(?:app/|proxy\\.ts$)' },
      to: { path: '^src/(?:app/|proxy\\.ts$)' },
    },
    {
      name: 'layer-hooks',
      comment: 'hooks/ may use lib/ and config/constants/types/content/i18n, never components/ or app/.',
      severity: 'error',
      from: { path: '^src/hooks/' },
      to: { path: '^src/(?:app|components)/' },
    },
    {
      name: 'layer-lib',
      comment: 'lib/ may use config/constants/types/content/i18n only, never hooks/, components/ or app/.',
      severity: 'error',
      from: { path: '^src/lib/' },
      to: { path: '^src/(?:app|components|hooks)/' },
    },
    {
      name: 'layer-server',
      comment: 'server/ (route logic behind src/app/api, server-only) may use config/constants/types/content only: never lib/ (client), hooks/ or components/.',
      severity: 'error',
      from: { path: '^src/server/' },
      to: { path: '^src/(?:app|components|hooks|lib|i18n)/' },
    },
    {
      name: 'server-only-from-routes',
      comment: 'Only route handlers (src/app) import server/: it holds secrets and must never reach a client bundle.',
      severity: 'error',
      from: { pathNot: '^src/(?:app|server)/' },
      to: { path: '^src/server/' },
    },
    {
      name: 'layer-base',
      comment: 'config, constants, types, content and i18n are the base layer: they import nothing above them.',
      severity: 'error',
      from: { path: '^src/(?:config|constants|types|content|i18n)/' },
      to: { path: '^src/(?:app|components|hooks|lib|server)/' },
    },

    {
      name: 'sections-not-to-other-pages',
      comment: 'Sections of one page never import sections of another page. Shared code lives in components/ui, hooks or lib.',
      severity: 'error',
      from: { path: '^src/components/sections/([^/]+)/' },
      to: { path: '^src/components/sections/', pathNot: '^src/components/sections/$1/' },
    },
    {
      name: 'shared-components-not-to-sections',
      comment: 'ui, layout, cats and forms are shared by many pages, so they never depend on the sections of one page.',
      severity: 'error',
      from: { path: '^src/components/', pathNot: '^src/components/sections/' },
      to: { path: '^src/components/sections/' },
    },
    {
      name: 'no-deep-imports',
      comment:
        "Import another group only through its index.ts: '@/components/ui', '@/components/sections/home', '@/hooks', '@/lib'. " +
        "Exceptions: '@/config/fonts' (next/font stays out of the @/config barrel), '@/constants/press-boot' and " +
        "'@/constants/press-glyphs' (the press boot script is server only, its glyph table a lazy chunk), '@/constants/brief.phone' (the numbering plans: server, and a lazy chunk of the form), '@/lib/gsap', '@/lib/zine', '@/lib/scroll-motion' and '@/hooks/use-press-reveal' (motion code stays out of the barrels so it " +
        "never joins the first load), '@/i18n/*' (next-intl wiring, " +
        "no barrel by design) and '@/content/*' (no barrel yet). Inside one group relative imports are free.",
      severity: 'error',
      from: { path: GROUP_ROOT },
      to: {
        path: IN_GROUP,
        pathNot: [
          '^$1/',
          GROUP_INDEX,
          '^src/config/fonts\\.ts$',
          '^src/constants/(?:press-(?:boot|glyphs)|brief\.phone)\\.ts$',
          '^src/lib/(?:gsap|zine|scroll-motion)\\.ts$',
          '^src/hooks/use-press-reveal\\.ts$',
          '^src/i18n/',
          // TODO: drop once src/content/index.ts exists (audit step 2)
          '^src/content/',
        ],
      },
    },
    {
      name: 'no-sibling-internals',
      comment:
        "Inside a group, a component uses another component only through that component's index.ts ('../book-face'). " +
        "Dotted helpers stay private: next to the component ('./works-wall.layout') or shared by the group ('../case.shared').",
      severity: 'error',
      from: { path: '^(src/components/sections/[^/]+|src/components/(?!sections/)[^/]+)/([^/]+)/' },
      to: { path: '^$1/[^/]+/.', pathNot: ['^$1/$2/', '^$1/[^/]+/index\\.ts$'] },
    },

    {
      name: 'not-to-unresolvable',
      comment: 'Import that cannot be resolved. If an alias stops resolving, every rule above would pass silently.',
      severity: 'error',
      from: {},
      to: { couldNotResolve: true },
    },
  ],
  options: {
    doNotFollow: { path: ['node_modules'] },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
      mainFields: ['module', 'main', 'types', 'typings'],
    },
    skipAnalysisNotInRules: true,
  },
};
