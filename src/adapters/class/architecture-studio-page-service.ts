import { architectureTechService } from "../../domain/class/architecture-tech-service.js";
import { drawioXmlRendererService } from "../../domain/class/drawio-xml-renderer-service.js";

const DRAWIO_EMBED_ORIGIN = "https://embed.diagrams.net";
const DRAWIO_EMBED_URL = `${DRAWIO_EMBED_ORIGIN}/?embed=1&proto=json&configure=1&libraries=1&spin=1&saveAndExit=1&ui=kennedy`;

const escapeHtml = (rawValue: string): string => {
  return rawValue
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
};

const buildTechSelectOptionsHtml = (): string => {
  return architectureTechService
    .listArchitectureTechVisuals()
    .map(
      (visual) =>
        `<option value="${escapeHtml(visual.slug)}">${escapeHtml(visual.displayName)}</option>`,
    )
    .join("");
};

const buildStudioHtmlPage = (diagramRelativeLabel: string): string => {
  const safeLabel = escapeHtml(diagramRelativeLabel);
  const techOptionsHtml = buildTechSelectOptionsHtml();
  const libraryEntriesJson = JSON.stringify(
    drawioXmlRendererService.buildDrawioCustomLibraryEntries(),
  ).replace(/<\//g, "<\\/");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>xim arch — ${safeLabel}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { height: 100%; width: 100%; overflow: hidden; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #0f172a; color: #f8fafc; }
    .topbar { height: 52px; padding: 0 14px; display: flex; align-items: center; justify-content: space-between; gap: 10px; background: #1e293b; border-bottom: 1px solid #334155; }
    .brand { display: flex; align-items: center; gap: 10px; font-weight: 600; font-size: 14px; min-width: 0; }
    .badge { font-size: 12px; padding: 3px 10px; border-radius: 999px; background: #0f766e; color: #ecfdf5; font-weight: 500; white-space: nowrap; }
    .badge.saving { background: #b45309; }
    .badge.error { background: #b91c1c; }
    .actions { display: flex; align-items: center; gap: 8px; flex-wrap: nowrap; }
    select { border: 1px solid #475569; background: #0f172a; color: #f8fafc; padding: 5px 8px; border-radius: 6px; font-size: 13px; }
    button, a.btn { border: 1px solid #475569; background: #334155; color: #f8fafc; padding: 6px 11px; border-radius: 6px; font-size: 13px; cursor: pointer; font-weight: 500; text-decoration: none; white-space: nowrap; }
    button:hover, a.btn:hover { background: #475569; }
    button.primary { background: #2563eb; border-color: #3b82f6; }
    button.primary:hover { background: #1d4ed8; }
    button.accent { background: #0284c7; border-color: #38bdf8; }
    button.accent:hover { background: #0369a1; }
    #offlineHint { display: none; background: #78350f; color: #fef3c7; padding: 8px 16px; font-size: 13px; border-bottom: 1px solid #b45309; }
    #diagramFrame { width: 100%; height: calc(100vh - 52px); border: 0; display: block; background: #ffffff; }
    #doneBanner { display: none; height: calc(100vh - 52px); align-items: center; justify-content: center; flex-direction: column; gap: 12px; text-align: center; padding: 24px; }
    #fileInput { display: none; }
  </style>
</head>
<body>
  <header class="topbar">
    <div class="brand">
      <span>xim arch</span>
      <code style="color:#94a3b8;font-size:12px;">${safeLabel}</code>
      <span id="statusBadge" class="badge">Loading draw.io...</span>
    </div>
    <div class="actions">
      <select id="techSelect" aria-label="Select technology stack logo">${techOptionsHtml}</select>
      <button id="addTechBtn" class="accent" type="button">+ Add Tech</button>
      <a class="btn" href="/api/library.xml" download="xim-system-design-library.xml">Icons .xml</a>
      <input id="fileInput" type="file" accept=".drawio,.xml" />
      <button id="importBtn" type="button">Import .drawio</button>
      <button id="reloadBtn" type="button">Reload</button>
      <button id="finishBtn" class="primary" type="button">Approve &amp; Finish</button>
    </div>
  </header>
  <div id="offlineHint">
    Unable to reach <code>embed.diagrams.net</code>. Your diagram at <code>${safeLabel}</code> already embeds self-contained SVG tech icons and can be opened offline in draw.io Desktop or the VS Code Draw.io extension.
  </div>
  <iframe id="diagramFrame" src="${DRAWIO_EMBED_URL}"></iframe>
  <div id="doneBanner">
    <h2>Architecture Saved</h2>
    <p style="color:#94a3b8;">Your changes were synced to <code>${safeLabel}</code>. You can close this tab and return to your terminal or AI assistant.</p>
  </div>
  <script>
    const frame = document.getElementById("diagramFrame");
    const statusBadge = document.getElementById("statusBadge");
    const fileInput = document.getElementById("fileInput");
    const doneBanner = document.getElementById("doneBanner");
    const offlineHint = document.getElementById("offlineHint");
    const techSelect = document.getElementById("techSelect");
    const ximLibraryItems = ${libraryEntriesJson};
    let currentXml = "";
    let isClosed = false;
    let isEditorReady = false;

    const offlineTimer = setTimeout(() => {
      if (!isEditorReady) {
        offlineHint.style.display = "block";
        setStatus("Offline mode", "error");
      }
    }, 10000);

    function setStatus(text, variant) {
      statusBadge.textContent = text;
      statusBadge.className = variant ? "badge " + variant : "badge";
    }

    function sendEditorConfig() {
      const config = {
        enableCustomLibraries: true,
        defaultLibraries: "xim-system-design;general",
        libraries: [
          {
            title: { main: "xim System Design" },
            entries: [
              {
                id: "xim-system-design",
                title: { main: "System Design Tech Logos" },
                desc: { main: "Docker, Kubernetes, Go, Rust, Python, Java, TS, React, Vue, Next.js, NestJS, Postgres, Redis, Kafka" },
                libs: [
                  {
                    title: { main: "xim System Design Stacks" },
                    data: ximLibraryItems
                  }
                ]
              }
            ]
          }
        ]
      };
      frame.contentWindow.postMessage(JSON.stringify({
        action: "configure",
        config
      }), "${DRAWIO_EMBED_ORIGIN}");
    }

    async function loadFromDisk() {
      const response = await fetch("/api/diagram");
      const data = await response.json();
      currentXml = data.xml || "";
      frame.contentWindow.postMessage(JSON.stringify({
        action: "load",
        autosave: 1,
        title: data.title || "architecture.drawio",
        xml: currentXml
      }), "${DRAWIO_EMBED_ORIGIN}");
      setStatus("Synced with disk", "");
    }

    async function saveToDisk(xml) {
      currentXml = xml;
      setStatus("Saving...", "saving");
      const response = await fetch("/api/diagram", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ xml })
      });
      if (!response.ok) {
        setStatus("Save failed", "error");
        return false;
      }
      const data = await response.json();
      setStatus("Saved (" + data.nodeCount + " nodes, " + data.edgeCount + " edges)", "");
      frame.contentWindow.postMessage(JSON.stringify({
        action: "status",
        message: "Saved to disk",
        modified: false
      }), "${DRAWIO_EMBED_ORIGIN}");
      return true;
    }

    async function finishSession() {
      if (isClosed) return;
      isClosed = true;
      await fetch("/api/close", { method: "POST" }).catch(() => undefined);
      frame.style.display = "none";
      offlineHint.style.display = "none";
      doneBanner.style.display = "flex";
      setStatus("Approved & Closed", "");
    }

    window.addEventListener("message", async (event) => {
      if (event.origin !== "${DRAWIO_EMBED_ORIGIN}") return;
      if (typeof event.data !== "string") return;
      let message;
      try {
        message = JSON.parse(event.data);
      } catch {
        return;
      }
      if (message.event === "configure") {
        isEditorReady = true;
        clearTimeout(offlineTimer);
        offlineHint.style.display = "none";
        sendEditorConfig();
      } else if (message.event === "init") {
        isEditorReady = true;
        clearTimeout(offlineTimer);
        offlineHint.style.display = "none";
        await loadFromDisk();
      } else if (message.event === "autosave" && typeof message.xml === "string") {
        await saveToDisk(message.xml);
      } else if (message.event === "save" && typeof message.xml === "string") {
        await saveToDisk(message.xml);
        if (message.exit === true) {
          await finishSession();
        }
      } else if (message.event === "exit") {
        await finishSession();
      }
    });

    document.getElementById("addTechBtn").addEventListener("click", async () => {
      const selectedTech = techSelect.value;
      if (!selectedTech) return;
      setStatus("Adding " + selectedTech + "...", "saving");
      const response = await fetch("/api/nodes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tech: selectedTech })
      });
      if (!response.ok) {
        setStatus("Add failed", "error");
        return;
      }
      const data = await response.json();
      currentXml = data.xml || currentXml;
      frame.contentWindow.postMessage(JSON.stringify({
        action: "load",
        autosave: 1,
        xml: currentXml
      }), "${DRAWIO_EMBED_ORIGIN}");
      setStatus("Added (" + data.nodeCount + " nodes)", "");
    });

    document.getElementById("reloadBtn").addEventListener("click", () => {
      void loadFromDisk();
    });

    document.getElementById("importBtn").addEventListener("click", () => {
      fileInput.click();
    });

    fileInput.addEventListener("change", async () => {
      const selected = fileInput.files && fileInput.files[0];
      if (!selected) return;
      const importedXml = await selected.text();
      const didSave = await saveToDisk(importedXml);
      if (didSave) {
        frame.contentWindow.postMessage(JSON.stringify({
          action: "load",
          autosave: 1,
          title: selected.name,
          xml: importedXml
        }), "${DRAWIO_EMBED_ORIGIN}");
      }
    });

    document.getElementById("finishBtn").addEventListener("click", () => {
      void finishSession();
    });
  </script>
</body>
</html>
`;
};

class ArchitectureStudioPageService {
  public buildStudioHtmlPage(diagramRelativeLabel: string): string {
    return buildStudioHtmlPage(diagramRelativeLabel);
  }
}

export const architectureStudioPageService = new ArchitectureStudioPageService();
