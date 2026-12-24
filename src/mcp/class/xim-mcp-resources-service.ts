import { type McpServer, ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { KnowledgeRepository } from "../../domain/repository/knowledge-repository.js";

const extractVariableValue = (rawValue: string | string[] | undefined): string => {
  if (Array.isArray(rawValue)) {
    return rawValue[0] ?? "";
  }
  return rawValue ?? "";
};

const registerXimResources = (server: McpServer, repository: KnowledgeRepository): void => {
  server.registerResource(
    "xim-core-playbooks",
    "xim://playbooks/core",
    {
      title: "xim Core Engineering Playbooks",
      description:
        "Concatenated core foundational xim engineering playbooks with YAML frontmatter stripped.",
      mimeType: "text/markdown",
    },
    async (uri) => {
      const summaries = await repository.findSummaries({ onlyCore: true });
      const entries = await repository.findManyBySlugs(summaries.map((summary) => summary.slug));
      const text = entries
        .map((entry) => `<!-- playbook: ${entry.slug} (${entry.category}) -->\n${entry.content}`)
        .join("\n\n---\n\n");

      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "text/markdown",
            text,
          },
        ],
      };
    },
  );

  server.registerResource(
    "xim-owasp-playbooks",
    "xim://playbooks/owasp",
    {
      title: "xim Versioned OWASP Playbooks (owasp-xx-2xxx)",
      description:
        "Concatenated OWASP playbooks (owasp-01-2025..owasp-10-2025, owasp-01-2021..owasp-10-2021, owasp-asvs-verification-standard, owasp-cheat-sheet-series, owasp-devsecops-guideline, owasp-wstg-testing-guide, and future editions) with YAML frontmatter stripped.",
      mimeType: "text/markdown",
    },
    async (uri) => {
      const entries = await repository.findManyBySlugs(["owasp"]);
      const text = entries
        .map((entry) => `<!-- playbook: ${entry.slug} (${entry.category}) -->\n${entry.content}`)
        .join("\n\n---\n\n");

      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "text/markdown",
            text,
          },
        ],
      };
    },
  );

  server.registerResource(
    "xim-ui-ux-playbooks",
    "xim://playbooks/ui-ux",
    {
      title: "xim UI, UX & AI Design System Context Engine Playbooks",
      description:
        "Concatenated UI design principles, UX engineering & usability laws, and AI-era Design System Context Engine playbooks with YAML frontmatter stripped.",
      mimeType: "text/markdown",
    },
    async (uri) => {
      const entries = await repository.findManyBySlugs(["ui-ux"]);
      const text = entries
        .map((entry) => `<!-- playbook: ${entry.slug} (${entry.category}) -->\n${entry.content}`)
        .join("\n\n---\n\n");

      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "text/markdown",
            text,
          },
        ],
      };
    },
  );

  const playbookTemplate = new ResourceTemplate("xim://playbooks/{slug}", {
    list: async () => {
      const summaries = await repository.findSummaries();
      return {
        resources: summaries.map((summary) => ({
          uri: `xim://playbooks/${summary.slug}`,
          name: summary.slug,
          title: summary.title,
          description: summary.summary,
          mimeType: "text/markdown",
        })),
      };
    },
    complete: {
      slug: async (value) => {
        const summaries = await repository.findSummaries();
        const prefix = value.trim().toLowerCase();
        return summaries
          .map((summary) => summary.slug)
          .filter((slug) => slug.toLowerCase().startsWith(prefix));
      },
    },
  });

  server.registerResource(
    "xim-playbook",
    playbookTemplate,
    {
      title: "xim Playbook by Slug",
      description: "Read a single xim software engineering playbook by its slug.",
      mimeType: "text/markdown",
    },
    async (uri, variables) => {
      const slug = extractVariableValue(variables["slug"]).trim();
      const entries = await repository.findManyBySlugs([slug]);
      if (entries.length === 0) {
        throw new Error(`Playbook not found: ${slug}`);
      }

      const text =
        entries.length === 1
          ? (entries[0]?.content ?? "")
          : entries
              .map(
                (entry) => `<!-- playbook: ${entry.slug} (${entry.category}) -->\n${entry.content}`,
              )
              .join("\n\n---\n\n");

      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "text/markdown",
            text,
          },
        ],
      };
    },
  );
};

class XimMcpResourcesService {
  public registerXimResources(server: McpServer, repository: KnowledgeRepository): void {
    registerXimResources(server, repository);
  }
}

export const ximMcpResourcesService = new XimMcpResourcesService();
