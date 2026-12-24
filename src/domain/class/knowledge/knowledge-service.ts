import {
  KNOWLEDGE_CATEGORIES,
  type KnowledgeCategory,
  type OwaspGroupFilter,
  type OwaspPlaybookCoordinates,
} from "../../model/knowledge.js";

const KNOWLEDGE_CATEGORY_SET: ReadonlySet<string> = new Set(KNOWLEDGE_CATEGORIES);
const OWASP_PLAYBOOK_SLUG_PATTERN = /^owasp-(\d{2})-(2\d{3})$/;
const OWASP_GROUP_ALL_ALIASES: ReadonlySet<string> = new Set([
  "owasp",
  "owasp-top-10",
  "owasp-top10",
  "owasp-all",
  "top10",
  "top-10",
]);
const OWASP_GROUP_YEAR_PATTERN = /^(?:owasp-(?:top-?10-)?|top-?10-)(2\d{3})$/;
const OWASP_ITEM_SHORTHAND_PATTERN = /^(?:owasp[-_:]?)?a?(\d{1,2})[-_:](2\d{3})$/;

const PLAYBOOK_GROUP_ALIASES: Readonly<Record<string, readonly string[]>> = {
  "ui-ux": ["ui-design-principles", "ux-engineering-and-usability", "design-system-context-engine"],
  uiux: ["ui-design-principles", "ux-engineering-and-usability", "design-system-context-engine"],
  "ui-and-ux": [
    "ui-design-principles",
    "ux-engineering-and-usability",
    "design-system-context-engine",
  ],
  "design-systems": ["ui-design-principles", "design-system-context-engine"],
  "arch-guild": [
    "architectural-styles",
    "domain-driven-design-and-boundaries",
    "architecture-governance-c4-and-fitness",
  ],
  "architecture-guild": [
    "architectural-styles",
    "domain-driven-design-and-boundaries",
    "architecture-governance-c4-and-fitness",
  ],
  "software-architecture-guild": [
    "architectural-styles",
    "domain-driven-design-and-boundaries",
    "architecture-governance-c4-and-fitness",
  ],
};

const PLAYBOOK_SLUG_ALIASES: Readonly<Record<string, string>> = {
  ts: "typescript-best-practices",
  typescript: "typescript-best-practices",
  html: "html-best-practices",
  html5: "html-best-practices",
  a11y: "html-best-practices",
  aria: "html-best-practices",
  java: "java-best-practices",
  py: "python-best-practices",
  python: "python-best-practices",
  go: "go-best-practices",
  golang: "go-best-practices",
  rs: "rust-best-practices",
  rust: "rust-best-practices",
  vue: "vue-best-practices",
  vue3: "vue-best-practices",
  nuxt: "vue-best-practices",
  vuejs: "vue-best-practices",
  pinia: "vue-best-practices",
  angular: "angular-best-practices",
  angularjs: "angular-best-practices",
  ng: "angular-best-practices",
  react: "react-nextjs-best-practices",
  next: "react-nextjs-best-practices",
  nextjs: "react-nextjs-best-practices",
  nest: "nestjs-best-practices",
  nestjs: "nestjs-best-practices",
  express: "express-hono-best-practices",
  hono: "express-hono-best-practices",
  spring: "spring-boot-best-practices",
  "spring-boot": "spring-boot-best-practices",
  fastapi: "fastapi-best-practices",
  "go-http": "go-http-frameworks-best-practices",
  gin: "go-http-frameworks-best-practices",
  naming: "naming-conventions",
  tdd: "tdd-and-testing",
  testing: "tdd-and-testing",
  git: "git-workflow",
  "clean-code": "clean-code-architecture",
  architecture: "clean-code-architecture",
  styles: "architectural-styles",
  microkernel: "architectural-styles",
  "plugin-architecture": "architectural-styles",
  "service-based": "architectural-styles",
  "space-based": "architectural-styles",
  "pipes-and-filters": "architectural-styles",
  "pipeline-architecture": "architectural-styles",
  ddd: "domain-driven-design-and-boundaries",
  "domain-driven-design": "domain-driven-design-and-boundaries",
  "bounded-context": "domain-driven-design-and-boundaries",
  "bounded-contexts": "domain-driven-design-and-boundaries",
  "context-map": "domain-driven-design-and-boundaries",
  acl: "domain-driven-design-and-boundaries",
  "anti-corruption-layer": "domain-driven-design-and-boundaries",
  "event-storming": "domain-driven-design-and-boundaries",
  aggregates: "domain-driven-design-and-boundaries",
  saga: "domain-driven-design-and-boundaries",
  sagas: "domain-driven-design-and-boundaries",
  outbox: "domain-driven-design-and-boundaries",
  "transactional-outbox": "domain-driven-design-and-boundaries",
  connascence: "domain-driven-design-and-boundaries",
  boundaries: "domain-driven-design-and-boundaries",
  c4: "architecture-governance-c4-and-fitness",
  "c4-model": "architecture-governance-c4-and-fitness",
  "4+1": "architecture-governance-c4-and-fitness",
  viewpoints: "architecture-governance-c4-and-fitness",
  atam: "architecture-governance-c4-and-fitness",
  fitness: "architecture-governance-c4-and-fitness",
  "fitness-functions": "architecture-governance-c4-and-fitness",
  "architecture-governance": "architecture-governance-c4-and-fitness",
  conway: "architecture-governance-c4-and-fitness",
  "conways-law": "architecture-governance-c4-and-fitness",
  "team-topologies": "architecture-governance-c4-and-fitness",
  mvc: "mvc-and-presentation-patterns",
  mvp: "mvc-and-presentation-patterns",
  mvvm: "mvc-and-presentation-patterns",
  mvt: "mvc-and-presentation-patterns",
  presentation: "mvc-and-presentation-patterns",
  "presentation-patterns": "mvc-and-presentation-patterns",
  "presentation-architecture": "mvc-and-presentation-patterns",
  viewmodel: "mvc-and-presentation-patterns",
  "view-model": "mvc-and-presentation-patterns",
  "action-domain-responder": "mvc-and-presentation-patterns",
  "fat-controller": "mvc-and-presentation-patterns",
  "thin-controller": "mvc-and-presentation-patterns",
  mvi: "mvc-and-presentation-patterns",
  mvu: "mvc-and-presentation-patterns",
  "mvvm-c": "mvc-and-presentation-patterns",
  mvvmc: "mvc-and-presentation-patterns",
  viper: "mvc-and-presentation-patterns",
  vip: "mvc-and-presentation-patterns",
  "clean-swift": "mvc-and-presentation-patterns",
  tca: "mvc-and-presentation-patterns",
  bloc: "mvc-and-presentation-patterns",
  "flutter-bloc": "mvc-and-presentation-patterns",
  bff: "mvc-and-presentation-patterns",
  "backend-for-frontend": "mvc-and-presentation-patterns",
  repr: "mvc-and-presentation-patterns",
  "enterprise-presentation": "mvc-and-presentation-patterns",
  "anti-slop": "anti-slop-guardrails",
  guardrails: "anti-slop-guardrails",
  patterns: "design-pattern-selector",
  gof: "design-pattern-selector",
  creational: "creational-patterns",
  structural: "structural-patterns",
  behavioral: "behavioral-patterns",
  principles: "engineering-principles",
  scaffolding: "project-bootstrap",
  bootstrap: "bootstrap-best-practices",
  bootstrap5: "bootstrap-best-practices",
  bootstrap4: "bootstrap-best-practices",
  bootstrap3: "bootstrap-best-practices",
  bs5: "bootstrap-best-practices",
  bs4: "bootstrap-best-practices",
  bs3: "bootstrap-best-practices",
  twbs: "bootstrap-best-practices",
  debt: "technical-debt-management",
  requirements: "requirements-and-sdlc",
  req: "requirements-and-sdlc",
  srs: "requirements-and-sdlc",
  sdlc: "requirements-and-sdlc",
  nfr: "requirements-and-sdlc",
  adr: "requirements-and-sdlc",
  design: "software-design-and-modeling",
  modeling: "software-design-and-modeling",
  dfd: "software-design-and-modeling",
  uml: "software-design-and-modeling",
  "class-diagram": "software-design-and-modeling",
  "class-diagrams": "software-design-and-modeling",
  "uml-class": "software-design-and-modeling",
  erd: "software-design-and-modeling",
  "er-diagram": "software-design-and-modeling",
  "domain-model": "software-design-and-modeling",
  "reverse-uml": "software-design-and-modeling",
  ui: "ui-design-principles",
  "ui-design": "ui-design-principles",
  "design-system": "ui-design-principles",
  figma: "ui-design-principles",
  hig: "ui-design-principles",
  "apple-hig": "ui-design-principles",
  ads: "design-system-context-engine",
  atlaskit: "design-system-context-engine",
  "ads-mcp": "design-system-context-engine",
  "context-engine": "design-system-context-engine",
  "ui-context-engine": "design-system-context-engine",
  "design-tokens": "design-system-context-engine",
  dtcg: "design-system-context-engine",
  xcss: "design-system-context-engine",
  "ui-styling-standard": "design-system-context-engine",
  "ui-slop": "design-system-context-engine",
  "figma-mcp": "design-system-context-engine",
  "trustworthy-ai": "trustworthy-and-responsible-ai",
  "responsible-ai": "trustworthy-and-responsible-ai",
  "ai-trust": "trustworthy-and-responsible-ai",
  "trust-score": "trustworthy-and-responsible-ai",
  explainability: "trustworthy-and-responsible-ai",
  veracity: "trustworthy-and-responsible-ai",
  controllability: "trustworthy-and-responsible-ai",
  "ai-governance": "trustworthy-and-responsible-ai",
  "ai-safety": "trustworthy-and-responsible-ai",
  "ai-fairness": "trustworthy-and-responsible-ai",
  ux: "ux-engineering-and-usability",
  "ux-engineering": "ux-engineering-and-usability",
  usability: "ux-engineering-and-usability",
  heuristics: "ux-engineering-and-usability",
  nielsen: "ux-engineering-and-usability",
  "laws-of-ux": "ux-engineering-and-usability",
  "ux-laws": "ux-engineering-and-usability",
  doherty: "ux-engineering-and-usability",
  tesler: "ux-engineering-and-usability",
  postel: "ux-engineering-and-usability",
  ia: "ux-engineering-and-usability",
  "information-architecture": "ux-engineering-and-usability",
  "user-flow": "ux-engineering-and-usability",
  "user-flows": "ux-engineering-and-usability",
  onboarding: "ux-engineering-and-usability",
  microcopy: "ux-engineering-and-usability",
  "ux-writing": "ux-engineering-and-usability",
  "form-ux": "ux-engineering-and-usability",
  "perceived-performance": "ux-engineering-and-usability",
  heart: "ux-engineering-and-usability",
  "ux-metrics": "ux-engineering-and-usability",
  coupling: "engineering-principles",
  cohesion: "engineering-principles",
  security: "secure-coding-and-metrics",
  "supply-chain": "owasp-03-2025",
  devsecops: "owasp-devsecops-guideline",
  "owasp-devsecops": "owasp-devsecops-guideline",
  secops: "owasp-devsecops-guideline",
  "cicd-security": "owasp-devsecops-guideline",
  "pipeline-security": "owasp-devsecops-guideline",
  wstg: "owasp-wstg-testing-guide",
  "owasp-wstg": "owasp-wstg-testing-guide",
  "web-security-testing": "owasp-wstg-testing-guide",
  "security-testing": "owasp-wstg-testing-guide",
  cheatsheet: "owasp-cheat-sheet-series",
  cheatsheets: "owasp-cheat-sheet-series",
  "cheat-sheet": "owasp-cheat-sheet-series",
  "owasp-cheatsheet": "owasp-cheat-sheet-series",
  "owasp-cheatsheets": "owasp-cheat-sheet-series",
  "prompt-injection": "owasp-cheat-sheet-series",
  oauth2: "owasp-cheat-sheet-series",
  csp: "owasp-cheat-sheet-series",
  asvs: "owasp-asvs-verification-standard",
  "owasp-asvs": "owasp-asvs-verification-standard",
  asvs5: "owasp-asvs-verification-standard",
  "asvs-5": "owasp-asvs-verification-standard",
  sri: "owasp-asvs-verification-standard",
  webrtc: "owasp-asvs-verification-standard",
  cybersecurity: "cybersecurity-and-appsec",
  appsec: "cybersecurity-and-appsec",
  "threat-modeling": "cybersecurity-and-appsec",
  "ethical-hacking": "cybersecurity-and-appsec",
  pentest: "cybersecurity-and-appsec",
  csrf: "cybersecurity-and-appsec",
  ssrf: "cybersecurity-and-appsec",
  hardening: "cybersecurity-and-appsec",
  isc2: "isc2-cybersecurity-fundamentals",
  "isc2-cc": "isc2-cybersecurity-fundamentals",
  cc: "isc2-cybersecurity-fundamentals",
  bcp: "isc2-cybersecurity-fundamentals",
  drp: "isc2-cybersecurity-fundamentals",
  irp: "isc2-cybersecurity-fundamentals",
  bia: "isc2-cybersecurity-fundamentals",
  cpted: "isc2-cybersecurity-fundamentals",
  rbac: "isc2-cybersecurity-fundamentals",
  abac: "isc2-cybersecurity-fundamentals",
  pam: "isc2-cybersecurity-fundamentals",
  siem: "isc2-cybersecurity-fundamentals",
  "zero-trust": "isc2-cybersecurity-fundamentals",
  "thai-law": "thai-cybersecurity-and-pdpa-compliance",
  "thai-cybersecurity": "thai-cybersecurity-and-pdpa-compliance",
  pdpa: "thai-cybersecurity-and-pdpa-compliance",
  pdpc: "thai-cybersecurity-and-pdpa-compliance",
  ncsa: "thai-cybersecurity-and-pdpa-compliance",
  thnca: "thai-cybersecurity-and-pdpa-compliance",
  cii: "thai-cybersecurity-and-pdpa-compliance",
  "nist-csf": "thai-cybersecurity-and-pdpa-compliance",
  csf2: "thai-cybersecurity-and-pdpa-compliance",
  "traffic-log": "thai-cybersecurity-and-pdpa-compliance",
  metrics: "secure-coding-and-metrics",
  complexity: "secure-coding-and-metrics",
  review: "secure-coding-and-metrics",
  "code-review": "secure-coding-and-metrics",
  ep: "software-testing-techniques",
  bva: "software-testing-techniques",
  "black-box": "software-testing-techniques",
  "white-box": "software-testing-techniques",
  coverage: "software-testing-techniques",
  qa: "software-testing-techniques",
  maintenance: "software-maintenance-and-scm",
  scm: "software-maintenance-and-scm",
  semver: "software-maintenance-and-scm",
  release: "software-maintenance-and-scm",
  "reverse-engineering": "software-maintenance-and-scm",
  legacy: "software-maintenance-and-scm",
  dsa: "data-structures-and-algorithms",
  algorithms: "data-structures-and-algorithms",
  algorithm: "data-structures-and-algorithms",
  "data-structures": "data-structures-and-algorithms",
  "big-o": "data-structures-and-algorithms",
  css: "css-styling-best-practices",
  css3: "css-styling-best-practices",
  rwd: "css-styling-best-practices",
  sass: "css-styling-best-practices",
  scss: "css-styling-best-practices",
  tailwind: "css-styling-best-practices",
  tailwindcss: "css-styling-best-practices",
  w3css: "css-styling-best-practices",
  js: "javascript-best-practices",
  javascript: "javascript-best-practices",
  es6: "javascript-best-practices",
  dom: "javascript-best-practices",
  bom: "javascript-best-practices",
  ajax: "javascript-best-practices",
  jquery: "javascript-best-practices",
  nodejs: "javascript-best-practices",
  node: "javascript-best-practices",
  sql: "database-sql-nosql-best-practices",
  mysql: "database-sql-nosql-best-practices",
  postgres: "postgresql-best-practices",
  postgresql: "postgresql-best-practices",
  pg: "postgresql-best-practices",
  psql: "postgresql-best-practices",
  pgadmin: "postgresql-best-practices",
  mongodb: "database-sql-nosql-best-practices",
  mongo: "database-sql-nosql-best-practices",
  nosql: "database-sql-nosql-best-practices",
  database: "database-sql-nosql-best-practices",
  db: "database-sql-nosql-best-practices",
  c: "c-cpp-best-practices",
  cpp: "c-cpp-best-practices",
  "c++": "c-cpp-best-practices",
  cs: "csharp-dotnet-best-practices",
  csharp: "csharp-dotnet-best-practices",
  "c#": "csharp-dotnet-best-practices",
  dotnet: "csharp-dotnet-best-practices",
  asp: "asp-aspnet-best-practices",
  "classic-asp": "asp-aspnet-best-practices",
  vbscript: "asp-aspnet-best-practices",
  aspnet: "asp-aspnet-best-practices",
  "asp.net": "asp-aspnet-best-practices",
  aspnetcore: "asp-aspnet-best-practices",
  "aspnet-core": "asp-aspnet-best-practices",
  razor: "asp-aspnet-best-practices",
  "razor-pages": "asp-aspnet-best-practices",
  webpages: "asp-aspnet-best-practices",
  "web-pages": "asp-aspnet-best-practices",
  webforms: "asp-aspnet-best-practices",
  "web-forms": "asp-aspnet-best-practices",
  blazor: "asp-aspnet-best-practices",
  netfx: "dotnet-framework-best-practices",
  netframework: "dotnet-framework-best-practices",
  "net-framework": "dotnet-framework-best-practices",
  "dotnet-framework": "dotnet-framework-best-practices",
  ".net-framework": "dotnet-framework-best-practices",
  net48: "dotnet-framework-best-practices",
  net472: "dotnet-framework-best-practices",
  wcf: "dotnet-framework-best-practices",
  ef6: "dotnet-framework-best-practices",
  winforms: "dotnet-framework-best-practices",
  wpf: "dotnet-framework-best-practices",
  php: "php-best-practices",
  pdo: "php-best-practices",
  kt: "kotlin-best-practices",
  kotlin: "kotlin-best-practices",
  coroutines: "kotlin-best-practices",
  django: "django-best-practices",
  drf: "django-best-practices",
  "data-science": "data-science-and-ai-engineering",
  datascience: "data-science-and-ai-engineering",
  numpy: "data-science-and-ai-engineering",
  pandas: "data-science-and-ai-engineering",
  scipy: "data-science-and-ai-engineering",
  matplotlib: "data-science-and-ai-engineering",
  statistics: "data-science-and-ai-engineering",
  stats: "data-science-and-ai-engineering",
  r: "data-science-and-ai-engineering",
  rlang: "data-science-and-ai-engineering",
  ai: "data-science-and-ai-engineering",
  ml: "data-science-and-ai-engineering",
  "machine-learning": "data-science-and-ai-engineering",
  genai: "data-science-and-ai-engineering",
  llm: "data-science-and-ai-engineering",
  rag: "data-science-and-ai-engineering",
  sh: "bash-shell-best-practices",
  bash: "bash-shell-best-practices",
  shell: "bash-shell-best-practices",
  zsh: "bash-shell-best-practices",
  aws: "cloud-aws-and-data-interchange",
  cloud: "cloud-aws-and-data-interchange",
  xml: "cloud-aws-and-data-interchange",
  xsd: "cloud-aws-and-data-interchange",
  xpath: "cloud-aws-and-data-interchange",
  xslt: "cloud-aws-and-data-interchange",
  json: "cloud-aws-and-data-interchange",
  howto: "ui-components-and-howto-recipes",
  "how-to": "ui-components-and-howto-recipes",
  "ui-components": "ui-components-and-howto-recipes",
  components: "ui-components-and-howto-recipes",
  widgets: "ui-components-and-howto-recipes",
  recipes: "ui-components-and-howto-recipes",
};

class KnowledgeService {
  public resolvePlaybookSlugAlias(rawSlug: string): string {
    const normalized = rawSlug.trim().toLowerCase();
    const mapped = PLAYBOOK_SLUG_ALIASES[normalized];
    if (mapped !== undefined) {
      return mapped;
    }
    const shorthandMatch = OWASP_ITEM_SHORTHAND_PATTERN.exec(normalized);
    if (shorthandMatch !== null) {
      const rank = Number.parseInt(shorthandMatch[1] ?? "0", 10);
      const year = shorthandMatch[2] ?? "";
      if (rank >= 1 && rank <= 99) {
        return `owasp-${String(rank).padStart(2, "0")}-${year}`;
      }
    }
    return normalized;
  }

  public parseOwaspPlaybookSlug(slug: string): OwaspPlaybookCoordinates | null {
    const match = OWASP_PLAYBOOK_SLUG_PATTERN.exec(slug.trim().toLowerCase());
    if (match === null) {
      return null;
    }
    const rank = Number.parseInt(match[1] ?? "0", 10);
    const year = Number.parseInt(match[2] ?? "0", 10);
    if (rank < 1) {
      return null;
    }
    return { rank, year };
  }

  public resolvePlaybookGroupSlugs(rawSlug: string): readonly string[] | null {
    const normalized = rawSlug.trim().toLowerCase();
    return PLAYBOOK_GROUP_ALIASES[normalized] ?? null;
  }

  public resolveOwaspGroupFilter(rawSlug: string): OwaspGroupFilter | null {
    const normalized = rawSlug.trim().toLowerCase();
    if (OWASP_GROUP_ALL_ALIASES.has(normalized)) {
      return {};
    }
    const yearMatch = OWASP_GROUP_YEAR_PATTERN.exec(normalized);
    if (yearMatch !== null) {
      return { year: Number.parseInt(yearMatch[1] ?? "0", 10) };
    }
    return null;
  }

  public compareOwaspSlugs(leftSlug: string, rightSlug: string): number {
    const left = this.parseOwaspPlaybookSlug(leftSlug);
    const right = this.parseOwaspPlaybookSlug(rightSlug);
    if (left !== null && right !== null) {
      if (left.year !== right.year) {
        return right.year - left.year;
      }
      return left.rank - right.rank;
    }
    if (left !== null) {
      return -1;
    }
    if (right !== null) {
      return 1;
    }
    return leftSlug.localeCompare(rightSlug);
  }

  public resolveActiveOwaspEditionYear(slugs: readonly string[]): number | null {
    const ranksByYear = new Map<number, Set<number>>();
    for (const slug of slugs) {
      const coords = this.parseOwaspPlaybookSlug(slug);
      if (coords === null) {
        continue;
      }
      const rankSet = ranksByYear.get(coords.year) ?? new Set<number>();
      rankSet.add(coords.rank);
      ranksByYear.set(coords.year, rankSet);
    }

    if (ranksByYear.size === 0) {
      return null;
    }

    let highestCompleteYear: number | null = null;
    let highestAnyYear: number | null = null;
    for (const [year, rankSet] of ranksByYear.entries()) {
      if (highestAnyYear === null || year > highestAnyYear) {
        highestAnyYear = year;
      }
      if (rankSet.size >= 10 && (highestCompleteYear === null || year > highestCompleteYear)) {
        highestCompleteYear = year;
      }
    }
    return highestCompleteYear ?? highestAnyYear;
  }

  public isOwaspSlugEligibleForRecommendation(
    slug: string,
    activeEditionYear: number | null,
    queryTokens: ReadonlySet<string>,
  ): boolean {
    const coords = this.parseOwaspPlaybookSlug(slug);
    if (coords === null || activeEditionYear === null || coords.year >= activeEditionYear) {
      return true;
    }
    return queryTokens.has(String(coords.year));
  }

  public isKnowledgeCategory(value: string): value is KnowledgeCategory {
    return KNOWLEDGE_CATEGORY_SET.has(value);
  }
}

export const knowledgeService = new KnowledgeService();
