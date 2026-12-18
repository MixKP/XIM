export const ARCHITECTURE_NODE_KINDS = [
  "frontend",
  "gateway",
  "api",
  "domain",
  "queue",
  "cache",
  "database",
  "adapter",
  "infra",
  "external",
  "module",
] as const;

export type ArchitectureNodeKind = (typeof ARCHITECTURE_NODE_KINDS)[number];

export const ARCHITECTURE_TECH_SLUGS = [
  "docker",
  "kubernetes",
  "nginx",
  "gateway",
  "go",
  "rust",
  "python",
  "java",
  "typescript",
  "javascript",
  "nodejs",
  "react",
  "nextjs",
  "vue",
  "angular",
  "nestjs",
  "spring-boot",
  "fastapi",
  "hono",
  "postgresql",
  "mysql",
  "mongodb",
  "redis",
  "kafka",
  "rabbitmq",
  "graphql",
  "grpc",
  "s3",
  "auth",
] as const;

export type ArchitectureTechSlug = (typeof ARCHITECTURE_TECH_SLUGS)[number];

export interface ArchitectureTechVisualSpec {
  readonly slug: ArchitectureTechSlug;
  readonly displayName: string;
  readonly defaultKind: ArchitectureNodeKind;
  readonly accentColor: string;
  readonly cardFillColor: string;
  readonly svgMarkup: string;
  readonly svgDataUri: string;
}

export interface ArchitectureKindVisualSpec {
  readonly kind: ArchitectureNodeKind;
  readonly accentColor: string;
  readonly cardFillColor: string;
  readonly svgMarkup: string;
  readonly svgDataUri: string;
}

export const encodeSvgDataUri = (svgMarkup: string): string => {
  return `data:image/svg+xml,${encodeURIComponent(svgMarkup)}`;
};

const wrapSvg = (innerElements: string): string => {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">${innerElements}</svg>`;
};

interface RawTechDefinition {
  readonly slug: ArchitectureTechSlug;
  readonly displayName: string;
  readonly defaultKind: ArchitectureNodeKind;
  readonly accentColor: string;
  readonly cardFillColor: string;
  readonly svgInner: string;
}

const RAW_TECH_DEFINITIONS: readonly RawTechDefinition[] = [
  {
    slug: "docker",
    displayName: "Docker",
    defaultKind: "infra",
    accentColor: "#2496ED",
    cardFillColor: "#F0F9FF",
    svgInner:
      '<rect x="2" y="2" width="44" height="44" rx="10" fill="#2496ED"/><rect x="13" y="13" width="5" height="4" rx="0.8" fill="#FFFFFF"/><rect x="19" y="13" width="5" height="4" rx="0.8" fill="#FFFFFF"/><rect x="19" y="8" width="5" height="4" rx="0.8" fill="#FFFFFF"/><rect x="7" y="18" width="5" height="4" rx="0.8" fill="#FFFFFF"/><rect x="13" y="18" width="5" height="4" rx="0.8" fill="#FFFFFF"/><rect x="19" y="18" width="5" height="4" rx="0.8" fill="#FFFFFF"/><rect x="25" y="18" width="5" height="4" rx="0.8" fill="#FFFFFF"/><path d="M6 24h27c1.6-2 4.5-2.4 6.8-1.4-1.2 2.4-3.3 3.7-5.8 3.9C32.5 34 26.2 38 18 38 10.6 38 6 32.8 6 24z" fill="#FFFFFF"/><circle cx="13" cy="29" r="1.4" fill="#2496ED"/>',
  },
  {
    slug: "kubernetes",
    displayName: "Kubernetes",
    defaultKind: "infra",
    accentColor: "#326CE5",
    cardFillColor: "#EFF6FF",
    svgInner:
      '<polygon points="24,3 40,11 44,29 33,43 15,43 4,29 8,11" fill="#326CE5"/><circle cx="24" cy="24" r="10" fill="none" stroke="#FFFFFF" stroke-width="2.6"/><circle cx="24" cy="24" r="3.2" fill="#FFFFFF"/><line x1="24" y1="10" x2="24" y2="38" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round"/><line x1="12" y1="17" x2="36" y2="31" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round"/><line x1="36" y1="17" x2="12" y2="31" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round"/>',
  },
  {
    slug: "nginx",
    displayName: "Nginx",
    defaultKind: "gateway",
    accentColor: "#009639",
    cardFillColor: "#F0FDF4",
    svgInner:
      '<polygon points="24,3 42,13.5 42,34.5 24,45 6,34.5 6,13.5" fill="#009639"/><path d="M16 33V15l16 18V15" fill="none" stroke="#FFFFFF" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="16" cy="15" r="2.2" fill="#FFFFFF"/><circle cx="32" cy="33" r="2.2" fill="#FFFFFF"/>',
  },
  {
    slug: "gateway",
    displayName: "API Gateway",
    defaultKind: "gateway",
    accentColor: "#4F46E5",
    cardFillColor: "#EEF2FF",
    svgInner:
      '<rect x="2" y="2" width="44" height="44" rx="10" fill="#4F46E5"/><circle cx="12" cy="24" r="3.5" fill="#FFFFFF"/><line x1="15.5" y1="24" x2="24" y2="24" stroke="#FFFFFF" stroke-width="2.6"/><path d="M24 24L33 14M24 24L35 24M24 24L33 34" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round"/><circle cx="35" cy="14" r="2.6" fill="#A5B4FC"/><circle cx="37" cy="24" r="2.6" fill="#A5B4FC"/><circle cx="35" cy="34" r="2.6" fill="#A5B4FC"/>',
  },
  {
    slug: "go",
    displayName: "Go",
    defaultKind: "api",
    accentColor: "#00ADD8",
    cardFillColor: "#ECFEFF",
    svgInner:
      '<rect x="2" y="2" width="44" height="44" rx="10" fill="#00ADD8"/><line x1="6" y1="18" x2="13" y2="18" stroke="#CCFBF1" stroke-width="2.4" stroke-linecap="round"/><line x1="4" y1="24" x2="11" y2="24" stroke="#CCFBF1" stroke-width="2.4" stroke-linecap="round"/><line x1="7" y1="30" x2="13" y2="30" stroke="#CCFBF1" stroke-width="2.4" stroke-linecap="round"/><text x="28" y="30" text-anchor="middle" font-family="Arial,sans-serif" font-weight="bold" font-size="18" fill="#FFFFFF">GO</text>',
  },
  {
    slug: "rust",
    displayName: "Rust",
    defaultKind: "api",
    accentColor: "#CE422B",
    cardFillColor: "#FFF7ED",
    svgInner:
      '<circle cx="24" cy="24" r="21" fill="#1C1917"/><circle cx="24" cy="24" r="16" fill="none" stroke="#CE422B" stroke-width="4" stroke-dasharray="5 3.3"/><circle cx="24" cy="24" r="12" fill="none" stroke="#F5F5F4" stroke-width="2"/><text x="24" y="30" text-anchor="middle" font-family="Georgia,serif" font-weight="bold" font-size="18" fill="#FFFFFF">R</text>',
  },
  {
    slug: "python",
    displayName: "Python",
    defaultKind: "api",
    accentColor: "#3776AB",
    cardFillColor: "#EFF6FF",
    svgInner:
      '<rect x="2" y="2" width="44" height="44" rx="10" fill="#1E293B"/><path d="M23.5 9c-6 0-5.6 2.6-5.6 2.6v3.2h5.8v1.2H14c-3.4 0-5 2.4-5 6.3 0 3.9 1.6 6.2 4.6 6.2h2.8v-3.1c0-2.6 2.2-4.8 4.9-4.8h6.2c2.2 0 3.8-1.7 3.8-3.9v-3.7c0-2.2-1.8-4-7.8-4z" fill="#3776AB"/><circle cx="20.2" cy="13.4" r="1.4" fill="#FFFFFF"/><path d="M24.5 39c6 0 5.6-2.6 5.6-2.6v-3.2h-5.8V32H34c3.4 0 5-2.4 5-6.3 0-3.9-1.6-6.2-4.6-6.2h-2.8v3.1c0 2.6-2.2 4.8-4.9 4.8h-6.2c-2.2 0-3.8 1.7-3.8 3.9v3.7c0 2.2 1.8 4 7.8 4z" fill="#FFD43B"/><circle cx="27.8" cy="34.6" r="1.4" fill="#1E293B"/>',
  },
  {
    slug: "java",
    displayName: "Java",
    defaultKind: "api",
    accentColor: "#007396",
    cardFillColor: "#FFF7ED",
    svgInner:
      '<rect x="2" y="2" width="44" height="44" rx="10" fill="#FFFFFF" stroke="#007396" stroke-width="2"/><path d="M20 18c-2-3 2-5 0-8M26 17c-2-2.8 2-4.5 0-7.5" fill="none" stroke="#E76F00" stroke-width="2.4" stroke-linecap="round"/><path d="M13 21h18v7c0 4.2-3.4 7.5-7.6 7.5h-2.8C16.4 35.5 13 32.2 13 28v-7z" fill="#007396"/><path d="M31 23h3.2c2 0 3.3 1.4 3.3 3.2S36.2 29.5 34.2 29.5H31" fill="none" stroke="#007396" stroke-width="2.4"/><path d="M11 38.5c6 2.2 16 2.2 22 0" fill="none" stroke="#E76F00" stroke-width="2.4" stroke-linecap="round"/>',
  },
  {
    slug: "typescript",
    displayName: "TypeScript",
    defaultKind: "api",
    accentColor: "#3178C6",
    cardFillColor: "#EFF6FF",
    svgInner:
      '<rect x="2" y="2" width="44" height="44" rx="9" fill="#3178C6"/><text x="38" y="38" text-anchor="end" font-family="Arial,sans-serif" font-weight="bold" font-size="20" fill="#FFFFFF">TS</text>',
  },
  {
    slug: "javascript",
    displayName: "JavaScript",
    defaultKind: "frontend",
    accentColor: "#CA8A04",
    cardFillColor: "#FEFCE8",
    svgInner:
      '<rect x="2" y="2" width="44" height="44" rx="9" fill="#F7DF1E"/><text x="38" y="38" text-anchor="end" font-family="Arial,sans-serif" font-weight="bold" font-size="20" fill="#111827">JS</text>',
  },
  {
    slug: "nodejs",
    displayName: "Node.js",
    defaultKind: "api",
    accentColor: "#339933",
    cardFillColor: "#F0FDF4",
    svgInner:
      '<polygon points="24,3 42,13.5 42,34.5 24,45 6,34.5 6,13.5" fill="#339933"/><polygon points="24,8 37.5,16 37.5,32 24,40 10.5,32 10.5,16" fill="#215732"/><text x="24" y="29" text-anchor="middle" font-family="Arial,sans-serif" font-weight="bold" font-size="14" fill="#FFFFFF">NODE</text>',
  },
  {
    slug: "react",
    displayName: "React",
    defaultKind: "frontend",
    accentColor: "#087EA4",
    cardFillColor: "#ECFEFF",
    svgInner:
      '<rect x="2" y="2" width="44" height="44" rx="10" fill="#0F172A"/><circle cx="24" cy="24" r="3.4" fill="#61DAFB"/><ellipse cx="24" cy="24" rx="15" ry="5.8" fill="none" stroke="#61DAFB" stroke-width="2.2"/><ellipse cx="24" cy="24" rx="15" ry="5.8" fill="none" stroke="#61DAFB" stroke-width="2.2" transform="rotate(60 24 24)"/><ellipse cx="24" cy="24" rx="15" ry="5.8" fill="none" stroke="#61DAFB" stroke-width="2.2" transform="rotate(120 24 24)"/>',
  },
  {
    slug: "nextjs",
    displayName: "Next.js",
    defaultKind: "frontend",
    accentColor: "#18181B",
    cardFillColor: "#F8FAFC",
    svgInner:
      '<circle cx="24" cy="24" r="21" fill="#09090B"/><path d="M16 33V15l18 22M32 15v12" fill="none" stroke="#FFFFFF" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  {
    slug: "vue",
    displayName: "Vue",
    defaultKind: "frontend",
    accentColor: "#42B883",
    cardFillColor: "#ECFDF5",
    svgInner:
      '<rect x="2" y="2" width="44" height="44" rx="10" fill="#FFFFFF" stroke="#42B883" stroke-width="2"/><polygon points="8,11 19,11 24,20 29,11 40,11 24,39" fill="#42B883"/><polygon points="14.5,11 19,11 24,20 29,11 33.5,11 24,28" fill="#35495E"/>',
  },
  {
    slug: "angular",
    displayName: "Angular",
    defaultKind: "frontend",
    accentColor: "#DD0031",
    cardFillColor: "#FEF2F2",
    svgInner:
      '<polygon points="24,4 42,10.5 39,34 24,44 9,34 6,10.5" fill="#DD0031"/><polygon points="24,4 42,10.5 39,34 24,44" fill="#C3002F"/><path d="M24 12L14.5 33h3.8l2-5h7.4l2 5h3.8L24 12zm0 7l2.5 6h-5l2.5-6z" fill="#FFFFFF"/>',
  },
  {
    slug: "nestjs",
    displayName: "NestJS",
    defaultKind: "api",
    accentColor: "#E0234E",
    cardFillColor: "#FFF1F2",
    svgInner:
      '<rect x="2" y="2" width="44" height="44" rx="10" fill="#E0234E"/><path d="M13 33c1-9 5.5-15 11-18 5.5 3 10 9 11 18-3.5-4-7-6-11-6s-7.5 2-11 6z" fill="#FFFFFF"/><circle cx="24" cy="21" r="3" fill="#E0234E"/>',
  },
  {
    slug: "spring-boot",
    displayName: "Spring Boot",
    defaultKind: "api",
    accentColor: "#6DB33F",
    cardFillColor: "#F0FDF4",
    svgInner:
      '<polygon points="24,3 42,13.5 42,34.5 24,45 6,34.5 6,13.5" fill="#6DB33F"/><path d="M17.5 18a10 10 0 1 0 13 0" fill="none" stroke="#FFFFFF" stroke-width="3.4" stroke-linecap="round"/><line x1="24" y1="12" x2="24" y2="23" stroke="#FFFFFF" stroke-width="3.4" stroke-linecap="round"/>',
  },
  {
    slug: "fastapi",
    displayName: "FastAPI",
    defaultKind: "api",
    accentColor: "#009688",
    cardFillColor: "#F0FDFA",
    svgInner:
      '<circle cx="24" cy="24" r="21" fill="#009688"/><polygon points="26,9 14,26 23,26 22,39 34,22 25,22" fill="#FFFFFF"/>',
  },
  {
    slug: "hono",
    displayName: "Hono",
    defaultKind: "api",
    accentColor: "#E36002",
    cardFillColor: "#FFF7ED",
    svgInner:
      '<rect x="2" y="2" width="44" height="44" rx="10" fill="#1C1917"/><path d="M24 8c5.5 5.2 11 11 11 18.2A11 11 0 0 1 13 26.2c0-4.2 2.2-8.2 5.2-11.2-.2 2.6 1 4.6 2.8 5.2C20.2 15.8 22 11.4 24 8z" fill="#E36002"/><path d="M24 20c3.2 2.8 5.5 5.6 5.5 9.2a5.5 5.5 0 0 1-11 0c0-2.5 1.8-6 5.5-9.2z" fill="#FACC15"/>',
  },
  {
    slug: "postgresql",
    displayName: "PostgreSQL",
    defaultKind: "database",
    accentColor: "#336791",
    cardFillColor: "#EFF6FF",
    svgInner:
      '<rect x="2" y="2" width="44" height="44" rx="10" fill="#336791"/><ellipse cx="24" cy="14" rx="11" ry="4.2" fill="#FFFFFF"/><path d="M13 14v8c0 2.3 4.9 4.2 11 4.2S35 24.3 35 22v-8" fill="none" stroke="#FFFFFF" stroke-width="2.6"/><path d="M13 22v8c0 2.3 4.9 4.2 11 4.2S35 32.3 35 30v-8" fill="none" stroke="#93C5FD" stroke-width="2.6"/><text x="24" y="42" text-anchor="middle" font-family="Arial,sans-serif" font-weight="bold" font-size="9" fill="#DBEAFE">PG</text>',
  },
  {
    slug: "mysql",
    displayName: "MySQL",
    defaultKind: "database",
    accentColor: "#00758F",
    cardFillColor: "#ECFEFF",
    svgInner:
      '<rect x="2" y="2" width="44" height="44" rx="10" fill="#00758F"/><ellipse cx="24" cy="14" rx="11" ry="4" fill="#F29111"/><path d="M13 14v15c0 2.2 4.9 4 11 4s11-1.8 11-4V14" fill="none" stroke="#FFFFFF" stroke-width="2.6"/><path d="M13 21.5c0 2.2 4.9 4 11 4s11-1.8 11-4" fill="none" stroke="#FFFFFF" stroke-width="2.2"/><text x="24" y="42" text-anchor="middle" font-family="Arial,sans-serif" font-weight="bold" font-size="9" fill="#FEF3C7">SQL</text>',
  },
  {
    slug: "mongodb",
    displayName: "MongoDB",
    defaultKind: "database",
    accentColor: "#00684A",
    cardFillColor: "#ECFDF5",
    svgInner:
      '<rect x="2" y="2" width="44" height="44" rx="10" fill="#001E2B"/><path d="M24 8c5.5 6.8 9 12.2 9 18.4 0 5.4-3.8 9.8-9 11.4-5.2-1.6-9-6-9-11.4C15 20.2 18.5 14.8 24 8z" fill="#00ED64"/><path d="M24 8v29.8c5.2-1.6 9-6 9-11.4C33 20.2 29.5 14.8 24 8z" fill="#00684A"/><line x1="24" y1="35" x2="24" y2="41" stroke="#A7F3D0" stroke-width="2.2" stroke-linecap="round"/>',
  },
  {
    slug: "redis",
    displayName: "Redis",
    defaultKind: "cache",
    accentColor: "#DC382D",
    cardFillColor: "#FEF2F2",
    svgInner:
      '<rect x="2" y="2" width="44" height="44" rx="10" fill="#DC382D"/><polygon points="24,10 38,16.5 24,23 10,16.5" fill="#FFFFFF"/><polygon points="10,22 24,28.5 38,22 38,25.5 24,32 10,25.5" fill="#FECACA"/><polygon points="10,29 24,35.5 38,29 38,32.5 24,39 10,32.5" fill="#FCA5A5"/><circle cx="24" cy="16.5" r="2.2" fill="#DC382D"/>',
  },
  {
    slug: "kafka",
    displayName: "Apache Kafka",
    defaultKind: "queue",
    accentColor: "#18181B",
    cardFillColor: "#F8FAFC",
    svgInner:
      '<rect x="2" y="2" width="44" height="44" rx="10" fill="#18181B"/><line x1="20" y1="24" x2="20" y2="12" stroke="#FFFFFF" stroke-width="2.6"/><line x1="20" y1="24" x2="20" y2="36" stroke="#FFFFFF" stroke-width="2.6"/><line x1="20" y1="24" x2="32" y2="16" stroke="#FFFFFF" stroke-width="2.6"/><line x1="20" y1="24" x2="32" y2="32" stroke="#FFFFFF" stroke-width="2.6"/><circle cx="20" cy="24" r="4.6" fill="#18181B" stroke="#FFFFFF" stroke-width="2.8"/><circle cx="20" cy="11" r="3.2" fill="#18181B" stroke="#FFFFFF" stroke-width="2.4"/><circle cx="20" cy="37" r="3.2" fill="#18181B" stroke="#FFFFFF" stroke-width="2.4"/><circle cx="33" cy="15.5" r="3.2" fill="#18181B" stroke="#FFFFFF" stroke-width="2.4"/><circle cx="33" cy="32.5" r="3.2" fill="#18181B" stroke="#FFFFFF" stroke-width="2.4"/>',
  },
  {
    slug: "rabbitmq",
    displayName: "RabbitMQ",
    defaultKind: "queue",
    accentColor: "#FF6600",
    cardFillColor: "#FFF7ED",
    svgInner:
      '<rect x="2" y="2" width="44" height="44" rx="10" fill="#FF6600"/><path d="M12 10h5v11h4V10h5v11h8c1.6 0 3 1.4 3 3v11c0 1.6-1.4 3-3 3H15c-1.6 0-3-1.4-3-3V10z" fill="#FFFFFF"/><rect x="27" y="27" width="5" height="5" rx="1" fill="#FF6600"/>',
  },
  {
    slug: "graphql",
    displayName: "GraphQL",
    defaultKind: "api",
    accentColor: "#E10098",
    cardFillColor: "#FDF2F8",
    svgInner:
      '<rect x="2" y="2" width="44" height="44" rx="10" fill="#170B12"/><polygon points="24,9 37,16.5 37,31.5 24,39 11,31.5 11,16.5" fill="none" stroke="#E10098" stroke-width="2.2"/><polygon points="24,9 37,31.5 11,31.5" fill="none" stroke="#E10098" stroke-width="2"/><circle cx="24" cy="9" r="2.6" fill="#E10098"/><circle cx="37" cy="16.5" r="2.6" fill="#E10098"/><circle cx="37" cy="31.5" r="2.6" fill="#E10098"/><circle cx="24" cy="39" r="2.6" fill="#E10098"/><circle cx="11" cy="31.5" r="2.6" fill="#E10098"/><circle cx="11" cy="16.5" r="2.6" fill="#E10098"/>',
  },
  {
    slug: "grpc",
    displayName: "gRPC",
    defaultKind: "api",
    accentColor: "#244C5A",
    cardFillColor: "#F0FDFA",
    svgInner:
      '<rect x="2" y="2" width="44" height="44" rx="10" fill="#244C5A"/><path d="M11 19h22l-4-4M37 29H15l4 4" fill="none" stroke="#2DD4BF" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/><text x="24" y="26" text-anchor="middle" font-family="Arial,sans-serif" font-weight="bold" font-size="9" fill="#FFFFFF">gRPC</text>',
  },
  {
    slug: "s3",
    displayName: "Object Storage",
    defaultKind: "database",
    accentColor: "#D97706",
    cardFillColor: "#FFFBEB",
    svgInner:
      '<rect x="2" y="2" width="44" height="44" rx="10" fill="#D97706"/><path d="M16 15a8 8 0 0 1 16 0" fill="none" stroke="#FEF3C7" stroke-width="2.4"/><polygon points="12,16 36,16 33,37 15,37" fill="#FFFFFF"/><ellipse cx="24" cy="16" rx="12" ry="3.2" fill="#FDE68A"/>',
  },
  {
    slug: "auth",
    displayName: "Auth / OIDC",
    defaultKind: "gateway",
    accentColor: "#7C3AED",
    cardFillColor: "#F5F3FF",
    svgInner:
      '<rect x="2" y="2" width="44" height="44" rx="10" fill="#7C3AED"/><path d="M24 8l13 5v10c0 8-5.5 14-13 17-7.5-3-13-9-13-17V13l13-5z" fill="#FFFFFF"/><path d="M18.5 24l3.5 3.5 7.5-7.5" fill="none" stroke="#7C3AED" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
  },
];

const TECH_VISUAL_MAP: ReadonlyMap<ArchitectureTechSlug, ArchitectureTechVisualSpec> = new Map(
  RAW_TECH_DEFINITIONS.map((item) => {
    const svgMarkup = wrapSvg(item.svgInner);
    return [
      item.slug,
      {
        slug: item.slug,
        displayName: item.displayName,
        defaultKind: item.defaultKind,
        accentColor: item.accentColor,
        cardFillColor: item.cardFillColor,
        svgMarkup,
        svgDataUri: encodeSvgDataUri(svgMarkup),
      },
    ];
  }),
);

const RAW_KIND_FALLBACKS: Readonly<
  Record<
    ArchitectureNodeKind,
    { readonly accentColor: string; readonly cardFillColor: string; readonly svgInner: string }
  >
> = {
  frontend: {
    accentColor: "#2563EB",
    cardFillColor: "#EFF6FF",
    svgInner:
      '<rect x="2" y="2" width="44" height="44" rx="10" fill="#2563EB"/><rect x="9" y="12" width="30" height="24" rx="3" fill="#FFFFFF"/><rect x="9" y="12" width="30" height="7" rx="3" fill="#93C5FD"/><circle cx="13" cy="15.5" r="1.3" fill="#1E3A8A"/><circle cx="17" cy="15.5" r="1.3" fill="#1E3A8A"/>',
  },
  gateway: {
    accentColor: "#4F46E5",
    cardFillColor: "#EEF2FF",
    svgInner:
      '<rect x="2" y="2" width="44" height="44" rx="10" fill="#4F46E5"/><circle cx="13" cy="24" r="3.5" fill="#FFFFFF"/><path d="M16.5 24H25l9-9M25 24h10M25 24l9 9" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round"/>',
  },
  api: {
    accentColor: "#D97706",
    cardFillColor: "#FFFBEB",
    svgInner:
      '<rect x="2" y="2" width="44" height="44" rx="10" fill="#D97706"/><rect x="10" y="13" width="28" height="9" rx="2.5" fill="#FFFFFF"/><rect x="10" y="26" width="28" height="9" rx="2.5" fill="#FEF3C7"/><circle cx="15" cy="17.5" r="1.6" fill="#D97706"/><circle cx="15" cy="30.5" r="1.6" fill="#D97706"/>',
  },
  domain: {
    accentColor: "#059669",
    cardFillColor: "#ECFDF5",
    svgInner:
      '<rect x="2" y="2" width="44" height="44" rx="10" fill="#059669"/><polygon points="24,9 37,16.5 37,31.5 24,39 11,31.5 11,16.5" fill="#FFFFFF"/><polygon points="24,15 31.5,19.5 31.5,28.5 24,33 16.5,28.5 16.5,19.5" fill="#34D399"/>',
  },
  queue: {
    accentColor: "#7C3AED",
    cardFillColor: "#F5F3FF",
    svgInner:
      '<rect x="2" y="2" width="44" height="44" rx="10" fill="#7C3AED"/><rect x="9" y="16" width="7" height="16" rx="2" fill="#FFFFFF"/><rect x="19" y="16" width="7" height="16" rx="2" fill="#DDD6FE"/><path d="M29 24h9m-4-4l4 4-4 4" fill="none" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  cache: {
    accentColor: "#DC2626",
    cardFillColor: "#FEF2F2",
    svgInner:
      '<rect x="2" y="2" width="44" height="44" rx="10" fill="#DC2626"/><polygon points="26,9 14,26 23,26 22,39 34,22 25,22" fill="#FFFFFF"/>',
  },
  database: {
    accentColor: "#B45309",
    cardFillColor: "#FFF7ED",
    svgInner:
      '<rect x="2" y="2" width="44" height="44" rx="10" fill="#B45309"/><ellipse cx="24" cy="14" rx="11" ry="4" fill="#FFFFFF"/><path d="M13 14v18c0 2.2 4.9 4 11 4s11-1.8 11-4V14" fill="none" stroke="#FFFFFF" stroke-width="2.6"/><path d="M13 23c0 2.2 4.9 4 11 4s11-1.8 11-4" fill="none" stroke="#FDE68A" stroke-width="2.2"/>',
  },
  adapter: {
    accentColor: "#9333EA",
    cardFillColor: "#FAF5FF",
    svgInner:
      '<rect x="2" y="2" width="44" height="44" rx="10" fill="#9333EA"/><path d="M18 11v8M30 11v8M14 19h20v4a10 10 0 0 1-20 0v-4zM24 33v6" fill="none" stroke="#FFFFFF" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  infra: {
    accentColor: "#0284C7",
    cardFillColor: "#F0F9FF",
    svgInner:
      '<rect x="2" y="2" width="44" height="44" rx="10" fill="#0284C7"/><rect x="10" y="10" width="12" height="12" rx="2" fill="#FFFFFF"/><rect x="26" y="10" width="12" height="12" rx="2" fill="#BAE6FD"/><rect x="10" y="26" width="12" height="12" rx="2" fill="#BAE6FD"/><rect x="26" y="26" width="12" height="12" rx="2" fill="#FFFFFF"/>',
  },
  external: {
    accentColor: "#475569",
    cardFillColor: "#F8FAFC",
    svgInner:
      '<rect x="2" y="2" width="44" height="44" rx="10" fill="#475569"/><path d="M16 33h17a6 6 0 0 0 1-11.9A8.5 8.5 0 0 0 17.5 18a6.5 6.5 0 0 0-1.5 15z" fill="#FFFFFF"/>',
  },
  module: {
    accentColor: "#334155",
    cardFillColor: "#F8FAFC",
    svgInner:
      '<rect x="2" y="2" width="44" height="44" rx="10" fill="#334155"/><polygon points="24,10 37,17 24,24 11,17" fill="#FFFFFF"/><polygon points="11,17 24,24 24,38 11,31" fill="#CBD5E1"/><polygon points="37,17 24,24 24,38 37,31" fill="#94A3B8"/>',
  },
};

const KIND_FALLBACK_MAP: ReadonlyMap<ArchitectureNodeKind, ArchitectureKindVisualSpec> = new Map(
  ARCHITECTURE_NODE_KINDS.map((kind) => {
    const raw = RAW_KIND_FALLBACKS[kind];
    const svgMarkup = wrapSvg(raw.svgInner);
    return [
      kind,
      {
        kind,
        accentColor: raw.accentColor,
        cardFillColor: raw.cardFillColor,
        svgMarkup,
        svgDataUri: encodeSvgDataUri(svgMarkup),
      },
    ];
  }),
);

const TECH_EXACT_ALIASES: Readonly<Record<string, ArchitectureTechSlug>> = {
  docker: "docker",
  dockerfile: "docker",
  "docker-compose": "docker",
  compose: "docker",
  container: "docker",
  kubernetes: "kubernetes",
  k8s: "kubernetes",
  helm: "kubernetes",
  nginx: "nginx",
  envoy: "nginx",
  traefik: "nginx",
  caddy: "nginx",
  gateway: "gateway",
  "api-gateway": "gateway",
  "load-balancer": "gateway",
  alb: "gateway",
  cdn: "gateway",
  cloudflare: "gateway",
  go: "go",
  golang: "go",
  "go-mod": "go",
  gin: "go",
  fiber: "go",
  rust: "rust",
  "rust-cargo": "rust",
  cargo: "rust",
  axum: "rust",
  actix: "rust",
  tokio: "rust",
  python: "python",
  "python-uv": "python",
  py: "python",
  django: "python",
  flask: "python",
  celery: "python",
  fastapi: "fastapi",
  "spring-boot": "spring-boot",
  spring: "spring-boot",
  springboot: "spring-boot",
  java: "java",
  jvm: "java",
  maven: "java",
  gradle: "java",
  quarkus: "java",
  typescript: "typescript",
  ts: "typescript",
  "ts-clean": "typescript",
  javascript: "javascript",
  js: "javascript",
  nodejs: "nodejs",
  node: "nodejs",
  "node.js": "nodejs",
  express: "nodejs",
  react: "react",
  reactjs: "react",
  vite: "react",
  nextjs: "nextjs",
  next: "nextjs",
  "next.js": "nextjs",
  vue: "vue",
  vuejs: "vue",
  nuxt: "vue",
  angular: "angular",
  nestjs: "nestjs",
  nest: "nestjs",
  hono: "hono",
  postgresql: "postgresql",
  postgres: "postgresql",
  psql: "postgresql",
  pg: "postgresql",
  mysql: "mysql",
  mariadb: "mysql",
  mongodb: "mongodb",
  mongo: "mongodb",
  redis: "redis",
  valkey: "redis",
  dragonfly: "redis",
  kafka: "kafka",
  redpanda: "kafka",
  rabbitmq: "rabbitmq",
  rabbit: "rabbitmq",
  amqp: "rabbitmq",
  nats: "rabbitmq",
  sqs: "rabbitmq",
  graphql: "graphql",
  apollo: "graphql",
  grpc: "grpc",
  protobuf: "grpc",
  s3: "s3",
  minio: "s3",
  r2: "s3",
  gcs: "s3",
  blob: "s3",
  auth: "auth",
  oauth: "auth",
  oauth2: "auth",
  oidc: "auth",
  jwt: "auth",
  keycloak: "auth",
  auth0: "auth",
};

const TEXT_TECH_MATCHERS: ReadonlyArray<{
  readonly slug: ArchitectureTechSlug;
  readonly pattern: RegExp;
}> = [
  { slug: "mongodb", pattern: /\b(?:mongodb|mongo)\b/i },
  { slug: "postgresql", pattern: /\b(?:postgresql|postgres|psql)\b/i },
  { slug: "mysql", pattern: /\b(?:mysql|mariadb)\b/i },
  { slug: "redis", pattern: /\b(?:redis|valkey|dragonfly)\b/i },
  { slug: "kafka", pattern: /\b(?:kafka|redpanda)\b/i },
  { slug: "rabbitmq", pattern: /\b(?:rabbitmq|rabbit|amqp|nats|sqs)\b/i },
  { slug: "kubernetes", pattern: /\b(?:kubernetes|k8s|helm)\b/i },
  { slug: "docker", pattern: /\b(?:docker|dockerfile|container)\b/i },
  { slug: "nginx", pattern: /\b(?:nginx|traefik|envoy|caddy)\b/i },
  { slug: "graphql", pattern: /\b(?:graphql|apollo)\b/i },
  { slug: "grpc", pattern: /\b(?:grpc|protobuf)\b/i },
  { slug: "spring-boot", pattern: /\b(?:spring[\s-]?boot|spring)\b/i },
  { slug: "fastapi", pattern: /\bfastapi\b/i },
  { slug: "nestjs", pattern: /\b(?:nestjs|nest\.js)\b/i },
  { slug: "nextjs", pattern: /\b(?:nextjs|next\.js)\b/i },
  { slug: "angular", pattern: /\bangular\b/i },
  { slug: "vue", pattern: /\b(?:vuejs|vue|nuxt)\b/i },
  { slug: "react", pattern: /\b(?:reactjs|react|vite)\b/i },
  { slug: "hono", pattern: /\bhono\b/i },
  { slug: "rust", pattern: /\b(?:rust|cargo|axum|actix|tokio)\b/i },
  { slug: "python", pattern: /\b(?:python|django|flask|celery)\b/i },
  { slug: "java", pattern: /\b(?:java|jvm|maven|gradle|quarkus)\b/i },
  { slug: "go", pattern: /\b(?:golang|go|gin|fiber)\b/i },
  { slug: "typescript", pattern: /\btypescript\b/i },
  { slug: "nodejs", pattern: /\b(?:nodejs|node\.js|express)\b/i },
  { slug: "javascript", pattern: /\bjavascript\b/i },
  { slug: "s3", pattern: /\b(?:s3|minio|object\s+storage|blob\s+storage)\b/i },
  { slug: "auth", pattern: /\b(?:oauth2?|oidc|keycloak|auth0|identity\s+provider)\b/i },
  { slug: "gateway", pattern: /\b(?:api\s+gateway|load\s+balancer|reverse\s+proxy|cdn)\b/i },
];

export const getArchitectureTechVisual = (
  slug: ArchitectureTechSlug,
): ArchitectureTechVisualSpec => {
  const found = TECH_VISUAL_MAP.get(slug);
  if (found === undefined) {
    throw new Error(`Unknown architecture tech icon slug '${slug}'.`);
  }
  return found;
};

export const listArchitectureTechVisuals = (): readonly ArchitectureTechVisualSpec[] => {
  return ARCHITECTURE_TECH_SLUGS.map((slug) => getArchitectureTechVisual(slug));
};

export const getKindFallbackVisual = (kind: ArchitectureNodeKind): ArchitectureKindVisualSpec => {
  const found = KIND_FALLBACK_MAP.get(kind);
  if (found === undefined) {
    throw new Error(`Unknown architecture node kind '${kind}'.`);
  }
  return found;
};

export const normalizeTechSlug = (rawTech?: string): ArchitectureTechSlug | undefined => {
  if (rawTech === undefined) {
    return undefined;
  }
  const normalized = rawTech.trim().toLowerCase();
  if (normalized.length === 0) {
    return undefined;
  }
  return TECH_EXACT_ALIASES[normalized];
};

export const inferTechSlugFromText = (rawText: string): ArchitectureTechSlug | undefined => {
  const trimmed = rawText.trim();
  if (trimmed.length === 0) {
    return undefined;
  }
  for (const matcher of TEXT_TECH_MATCHERS) {
    if (matcher.pattern.test(trimmed)) {
      return matcher.slug;
    }
  }
  return undefined;
};
