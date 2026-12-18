import {
  ARCHITECTURE_NODE_KINDS,
  type ArchitectureNodeKind,
} from "../model/architecture-diagram.js";
import {
  ARCHITECTURE_TECH_SLUGS,
  RAW_KIND_FALLBACKS,
  RAW_TECH_DEFINITIONS,
  TECH_EXACT_ALIASES,
  TEXT_TECH_MATCHERS,
  type ArchitectureKindVisualSpec,
  type ArchitectureTechSlug,
  type ArchitectureTechVisualSpec,
} from "../model/architecture-tech.js";

const wrapSvg = (innerElements: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">${innerElements}</svg>`;

export class ArchitectureTechService {
  private readonly techVisualMap: ReadonlyMap<ArchitectureTechSlug, ArchitectureTechVisualSpec>;
  private readonly kindFallbackMap: ReadonlyMap<ArchitectureNodeKind, ArchitectureKindVisualSpec>;

  public constructor() {
    this.techVisualMap = new Map(
      RAW_TECH_DEFINITIONS.map((def) => {
        const svgMarkup = wrapSvg(def.svgInner);
        return [
          def.slug,
          {
            slug: def.slug,
            displayName: def.displayName,
            defaultKind: def.defaultKind,
            accentColor: def.accentColor,
            cardFillColor: def.cardFillColor,
            svgMarkup,
            svgDataUri: this.encodeSvgDataUri(svgMarkup),
          },
        ];
      }),
    );

    this.kindFallbackMap = new Map(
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
            svgDataUri: this.encodeSvgDataUri(svgMarkup),
          },
        ];
      }),
    );
  }

  public encodeSvgDataUri(svgMarkup: string): string {
    return `data:image/svg+xml,${encodeURIComponent(svgMarkup)}`;
  }

  public getArchitectureTechVisual(slug: ArchitectureTechSlug): ArchitectureTechVisualSpec {
    const found = this.techVisualMap.get(slug);
    if (found === undefined) {
      throw new Error(`Unknown architecture tech icon slug '${slug}'.`);
    }
    return found;
  }

  public listArchitectureTechVisuals(): readonly ArchitectureTechVisualSpec[] {
    return ARCHITECTURE_TECH_SLUGS.map((slug) => this.getArchitectureTechVisual(slug));
  }

  public getKindFallbackVisual(kind: ArchitectureNodeKind): ArchitectureKindVisualSpec {
    const found = this.kindFallbackMap.get(kind);
    if (found === undefined) {
      throw new Error(`Unknown architecture node kind '${kind}'.`);
    }
    return found;
  }

  public normalizeTechSlug(rawTech?: string): ArchitectureTechSlug | undefined {
    if (rawTech === undefined) {
      return undefined;
    }
    const normalized = rawTech.trim().toLowerCase();
    if (normalized.length === 0) {
      return undefined;
    }
    return TECH_EXACT_ALIASES[normalized];
  }

  public inferTechSlugFromText(rawText: string): ArchitectureTechSlug | undefined {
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
  }
}

export const architectureTechService = new ArchitectureTechService();

export const encodeSvgDataUri = (svgMarkup: string): string =>
  architectureTechService.encodeSvgDataUri(svgMarkup);

export const getArchitectureTechVisual = (slug: ArchitectureTechSlug): ArchitectureTechVisualSpec =>
  architectureTechService.getArchitectureTechVisual(slug);

export const listArchitectureTechVisuals = (): readonly ArchitectureTechVisualSpec[] =>
  architectureTechService.listArchitectureTechVisuals();

export const getKindFallbackVisual = (kind: ArchitectureNodeKind): ArchitectureKindVisualSpec =>
  architectureTechService.getKindFallbackVisual(kind);

export const normalizeTechSlug = (rawTech?: string): ArchitectureTechSlug | undefined =>
  architectureTechService.normalizeTechSlug(rawTech);

export const inferTechSlugFromText = (rawText: string): ArchitectureTechSlug | undefined =>
  architectureTechService.inferTechSlugFromText(rawText);
