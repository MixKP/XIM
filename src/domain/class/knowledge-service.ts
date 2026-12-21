import { KNOWLEDGE_CATEGORIES, type KnowledgeCategory } from "../model/knowledge.js";

const KNOWLEDGE_CATEGORY_SET: ReadonlySet<string> = new Set(KNOWLEDGE_CATEGORIES);

const PLAYBOOK_SLUG_ALIASES: Readonly<Record<string, string>> = {
  ts: "typescript-best-practices",
  typescript: "typescript-best-practices",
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
  "anti-slop": "anti-slop-guardrails",
  guardrails: "anti-slop-guardrails",
  patterns: "design-pattern-selector",
  gof: "design-pattern-selector",
  creational: "creational-patterns",
  structural: "structural-patterns",
  behavioral: "behavioral-patterns",
  principles: "engineering-principles",
  bootstrap: "project-bootstrap",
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
  "ui-design": "software-design-and-modeling",
  coupling: "engineering-principles",
  cohesion: "engineering-principles",
  security: "secure-coding-and-metrics",
  owasp: "secure-coding-and-metrics",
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
};

class KnowledgeService {
  public resolvePlaybookSlugAlias(rawSlug: string): string {
    const normalized = rawSlug.trim().toLowerCase();
    return PLAYBOOK_SLUG_ALIASES[normalized] ?? normalized;
  }

  public isKnowledgeCategory(value: string): value is KnowledgeCategory {
    return KNOWLEDGE_CATEGORY_SET.has(value);
  }
}

export const knowledgeService = new KnowledgeService();
