import { architectureTechService } from "../../domain/class/architecture-tech-service.js";
import { drawioUmlRendererService } from "../../domain/class/drawio-uml-renderer-service.js";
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

const buildStudioHtmlPage = (diagramRelativeLabel: string, cspNonce?: string): string => {
  const safeLabel = escapeHtml(diagramRelativeLabel);
  const techOptionsHtml = buildTechSelectOptionsHtml();
  const nonceAttr =
    cspNonce !== undefined && cspNonce.length > 0 ? ` nonce="${escapeHtml(cspNonce)}"` : "";
  const libraryEntriesJson = JSON.stringify(
    drawioXmlRendererService.buildDrawioCustomLibraryEntries(),
  ).replace(/<\//g, "<\\/");
  const umlLibraryEntriesJson = JSON.stringify(
    drawioUmlRendererService.buildDrawioUmlLibraryEntries(),
  ).replace(/<\//g, "<\\/");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>xim arch — ${safeLabel}</title>
  <style${nonceAttr}>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { height: 100%; width: 100%; overflow: hidden; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #0f172a; color: #f8fafc; }
    .topbar { min-height: 52px; padding: 6px 14px; display: flex; align-items: center; justify-content: space-between; gap: 10px; background: #1e293b; border-bottom: 1px solid #334155; flex-wrap: wrap; }
    .brand { display: flex; align-items: center; gap: 10px; font-weight: 600; font-size: 14px; min-width: 0; }
    .file-path { color: #94a3b8; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 280px; }
    .badge { font-size: 12px; padding: 3px 10px; border-radius: 999px; background: #0f766e; color: #ecfdf5; font-weight: 500; white-space: nowrap; }
    .badge.saving { background: #1d4ed8; color: #eff6ff; }
    .badge.warning { background: #b45309; color: #fffbeb; }
    .badge.error { background: #b91c1c; color: #fef2f2; }
    .actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    select { border: 1px solid #475569; background: #0f172a; color: #f8fafc; padding: 5px 8px; border-radius: 6px; font-size: 13px; }
    button, a.btn { border: 1px solid #475569; background: #334155; color: #f8fafc; padding: 6px 11px; border-radius: 6px; font-size: 13px; cursor: pointer; font-weight: 500; text-decoration: none; white-space: nowrap; transition: background 120ms ease; }
    button:hover, a.btn:hover { background: #475569; }
    button:disabled { opacity: 0.55; cursor: not-allowed; }
    select:focus-visible, button:focus-visible, a.btn:focus-visible { outline: 2px solid #38bdf8; outline-offset: 2px; }
    button.primary { background: #2563eb; border-color: #3b82f6; }
    button.primary:hover { background: #1d4ed8; }
    button.accent { background: #0284c7; border-color: #38bdf8; }
    button.accent:hover { background: #0369a1; }
    #offlineHint { display: none; background: #78350f; color: #fef3c7; padding: 8px 16px; font-size: 13px; border-bottom: 1px solid #b45309; align-items: center; justify-content: space-between; gap: 12px; }
    #diagramFrame { width: 100%; height: calc(100vh - 52px); border: 0; display: block; background: #ffffff; }
    #doneBanner { display: none; height: calc(100vh - 52px); align-items: center; justify-content: center; flex-direction: column; gap: 12px; text-align: center; padding: 24px; }
    .done-copy { color: #94a3b8; max-width: 520px; line-height: 1.5; }
    #fileInput { display: none; }
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }
    }
  </style>
</head>
<body>
  <header class="topbar">
    <div class="brand">
      <span>xim arch</span>
      <code class="file-path">${safeLabel}</code>
      <span id="statusBadge" class="badge" role="status" aria-live="polite">Loading draw.io...</span>
    </div>
    <div class="actions">
      <select id="techSelect" aria-label="Select technology stack logo">${techOptionsHtml}</select>
      <button id="addTechBtn" class="accent" type="button">+ Add Tech</button>
      <select id="umlSelect" aria-label="Select UML diagram tab type">
        <option value="uml-class">UML Class</option>
        <option value="uml-sequence">UML Sequence</option>
        <option value="uml-use-case">UML Use Case</option>
        <option value="uml-state">UML State</option>
      </select>
      <button id="addUmlBtn" class="accent" type="button">+ Add UML</button>
      <a class="btn" href="/api/library.xml" download="xim-system-design-library.xml">Icons .xml</a>
      <input id="fileInput" type="file" accept=".drawio,.xml" />
      <button id="importBtn" type="button">Import .drawio</button>
      <button id="reloadBtn" type="button">Reload</button>
      <button id="finishBtn" class="primary" type="button">Approve &amp; Finish</button>
    </div>
  </header>
  <div id="offlineHint" role="alert">
    <span>Unable to reach <code>embed.diagrams.net</code>. Your diagram at <code>${safeLabel}</code> already embeds self-contained SVG tech icons and can be opened offline in draw.io Desktop or the VS Code Draw.io extension.</span>
    <button id="retryLoadBtn" type="button">Retry</button>
  </div>
  <iframe id="diagramFrame" title="draw.io Architecture Diagram Editor" referrerpolicy="no-referrer" sandbox="allow-scripts allow-same-origin allow-downloads allow-popups allow-modals allow-forms" src="${DRAWIO_EMBED_URL}"></iframe>
  <div id="doneBanner">
    <h2>Architecture Saved</h2>
    <p class="done-copy">Your changes were synced to <code>${safeLabel}</code>. You can close this tab and return to your terminal or AI assistant.</p>
  </div>
  <script${nonceAttr}>
    const frame = document.getElementById("diagramFrame");
    const statusBadge = document.getElementById("statusBadge");
    const fileInput = document.getElementById("fileInput");
    const doneBanner = document.getElementById("doneBanner");
    const offlineHint = document.getElementById("offlineHint");
    const techSelect = document.getElementById("techSelect");
    const addTechBtn = document.getElementById("addTechBtn");
    const umlSelect = document.getElementById("umlSelect");
    const addUmlBtn = document.getElementById("addUmlBtn");
    const importBtn = document.getElementById("importBtn");
    const reloadBtn = document.getElementById("reloadBtn");
    const finishBtn = document.getElementById("finishBtn");
    const retryLoadBtn = document.getElementById("retryLoadBtn");
    const ximLibraryItems = ${libraryEntriesJson};
    const ximUmlLibraryItems = ${umlLibraryEntriesJson};
    let currentXml = "";
    let isClosed = false;
    let isEditorReady = false;

    const offlineTimer = setTimeout(() => {
      if (!isEditorReady) {
        offlineHint.style.display = "flex";
        setStatus("Offline mode", "error");
      }
    }, 10000);

    function setStatus(text, variant) {
      statusBadge.textContent = text;
      statusBadge.className = variant ? "badge " + variant : "badge";
    }

    function setControlsBusy(isBusy) {
      addTechBtn.disabled = isBusy;
      addUmlBtn.disabled = isBusy;
      importBtn.disabled = isBusy;
      reloadBtn.disabled = isBusy;
      finishBtn.disabled = isBusy;
      techSelect.disabled = isBusy;
      umlSelect.disabled = isBusy;
    }

    function sendEditorConfig() {
      const config = {
        enableCustomLibraries: true,
        defaultLibraries: "xim-system-design;xim-uml;uml;general",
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
              },
              {
                id: "xim-uml",
                title: { main: "xim UML Diagrams" },
                desc: { main: "UML Class, Interface, Abstract, Actor, Use Case, Lifeline, Initial/State/Final" },
                libs: [
                  {
                    title: { main: "xim UML Shapes" },
                    data: ximUmlLibraryItems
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
      setControlsBusy(true);
      try {
        const response = await fetch("/api/diagram");
        if (!response.ok) {
          setStatus("Load failed", "error");
          return;
        }
        const data = await response.json();
        currentXml = data.xml || "";
        frame.contentWindow.postMessage(JSON.stringify({
          action: "load",
          autosave: 1,
          title: data.title || "architecture.drawio",
          xml: currentXml
        }), "${DRAWIO_EMBED_ORIGIN}");
        setStatus("Synced with disk", "");
      } finally {
        setControlsBusy(false);
      }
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
      const hasWarnings = typeof data.warningCount === "number" && data.warningCount > 0;
      const summaryLabel = "Saved (" + data.nodeCount + " nodes, " + data.edgeCount + " edges" + (hasWarnings ? " • " + data.warningCount + " warning(s)" : "") + ")";
      setStatus(summaryLabel, hasWarnings ? "warning" : "");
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
      setControlsBusy(true);
      await fetch("/api/close", { method: "POST" }).catch(() => undefined);
      frame.style.display = "none";
      offlineHint.style.display = "none";
      doneBanner.style.display = "flex";
      setStatus("Approved & Closed", "");
    }

    window.addEventListener("message", async (event) => {
      if (event.origin !== "${DRAWIO_EMBED_ORIGIN}") return;
      if (event.source !== frame.contentWindow) return;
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

    addTechBtn.addEventListener("click", async () => {
      const selectedTech = techSelect.value;
      if (!selectedTech) return;
      setControlsBusy(true);
      setStatus("Adding " + selectedTech + "...", "saving");
      try {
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
        const hasWarnings = typeof data.warningCount === "number" && data.warningCount > 0;
        setStatus("Added (" + data.nodeCount + " nodes" + (hasWarnings ? " • " + data.warningCount + " warning(s)" : "") + ")", hasWarnings ? "warning" : "");
      } finally {
        setControlsBusy(false);
      }
    });

    addUmlBtn.addEventListener("click", async () => {
      const selectedKind = umlSelect.value;
      if (!selectedKind) return;
      setControlsBusy(true);
      setStatus("Adding " + selectedKind + " tab...", "saving");
      try {
        const response = await fetch("/api/uml-pages", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kind: selectedKind })
        });
        if (!response.ok) {
          setStatus("Add UML failed", "error");
          return;
        }
        const data = await response.json();
        currentXml = data.xml || currentXml;
        frame.contentWindow.postMessage(JSON.stringify({
          action: "load",
          autosave: 1,
          xml: currentXml
        }), "${DRAWIO_EMBED_ORIGIN}");
        setStatus("Added UML tab (" + data.umlTabCount + " UML tab(s))", "");
      } finally {
        setControlsBusy(false);
      }
    });

    reloadBtn.addEventListener("click", () => {
      void loadFromDisk();
    });

    retryLoadBtn.addEventListener("click", () => {
      offlineHint.style.display = "none";
      setStatus("Retrying draw.io...", "saving");
      frame.src = "${DRAWIO_EMBED_URL}";
    });

    importBtn.addEventListener("click", () => {
      fileInput.click();
    });

    fileInput.addEventListener("change", async () => {
      const selected = fileInput.files && fileInput.files[0];
      if (!selected) return;
      setControlsBusy(true);
      try {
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
      } finally {
        setControlsBusy(false);
      }
    });

    addUmlBtn.addEventListener("click", async () => {
      const selectedKind = umlSelect.value;
      if (!selectedKind) return;
      setControlsBusy(true);
      setStatus("Adding " + selectedKind + " tab...", "saving");
      try {
        const response = await fetch("/api/uml-pages", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kind: selectedKind })
        });
        if (!response.ok) {
          setStatus("Add UML failed", "error");
          return;
        }
        const data = await response.json();
        currentXml = data.xml || currentXml;
        frame.contentWindow.postMessage(JSON.stringify({
          action: "load",
          autosave: 1,
          xml: currentXml
        }), "${DRAWIO_EMBED_ORIGIN}");
        setStatus("Added UML tab (" + data.umlTabCount + " UML tab(s))", "");
      } finally {
        setControlsBusy(false);
      }
    });

    finishBtn.addEventListener("click", () => {
      void finishSession();
    });
  </script>
</body>
</html>
`;
};

class ArchitectureStudioPageService {
  public buildStudioHtmlPage(diagramRelativeLabel: string, cspNonce?: string): string {
    return buildStudioHtmlPage(diagramRelativeLabel, cspNonce);
  }
}

export const architectureStudioPageService = new ArchitectureStudioPageService();
