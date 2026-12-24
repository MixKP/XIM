const XML_ENTITY_MAP: Readonly<Record<string, string>> = {
  "&quot;": '"',
  "&#39;": "'",
  "&apos;": "'",
  "&lt;": "<",
  "&gt;": ">",
  "&nbsp;": " ",
  "&laquo;": "«",
  "&raquo;": "»",
  "&amp;": "&",
};

const XML_ENTITY_PATTERN = /&(?:quot|#39|apos|lt|gt|nbsp|laquo|raquo|amp);/g;

const BLOCK_OR_BREAK_TAGS: ReadonlySet<string> = new Set(["br", "br/", "/div", "/p", "/li", "/tr"]);

const isLineBreakOrBlockCloseTag = (rawTagBody: string): boolean => {
  const normalized = rawTagBody.trim().toLowerCase();
  if (BLOCK_OR_BREAK_TAGS.has(normalized)) {
    return true;
  }
  return normalized.startsWith("br ") || normalized.startsWith("br\t");
};

const scanHtmlTagsToPlainSegments = (htmlValue: string): string => {
  const segments: string[] = [];
  let cursor = 0;

  while (cursor < htmlValue.length) {
    const openBracket = htmlValue.indexOf("<", cursor);
    if (openBracket === -1) {
      segments.push(htmlValue.slice(cursor));
      break;
    }
    if (openBracket > cursor) {
      segments.push(htmlValue.slice(cursor, openBracket));
    }
    const closeBracket = htmlValue.indexOf(">", openBracket + 1);
    if (closeBracket === -1) {
      break;
    }
    const tagBody = htmlValue.slice(openBracket + 1, closeBracket);
    if (isLineBreakOrBlockCloseTag(tagBody)) {
      segments.push(" ");
    }
    cursor = closeBracket + 1;
  }

  return segments.join("");
};

class XmlTextService {
  public escapeXml(rawValue: string): string {
    return rawValue
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  public escapeHtmlFragment(rawValue: string): string {
    return rawValue.replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  public unescapeXmlOnce(rawValue: string): string {
    return rawValue.replace(XML_ENTITY_PATTERN, (entity) => XML_ENTITY_MAP[entity] ?? entity);
  }

  public stripHtmlTagsToText(htmlValue: string): string {
    const stripped = scanHtmlTagsToPlainSegments(htmlValue);
    return this.unescapeXmlOnce(stripped).replace(/[<>]/g, "").replace(/\s+/g, " ").trim();
  }

  public unescapeXmlAndHtml(rawValue: string): string {
    return this.stripHtmlTagsToText(this.unescapeXmlOnce(rawValue));
  }
}

export const xmlTextService = new XmlTextService();
