export function escapeXml(rawValue: string): string {
  return rawValue
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function escapeHtmlFragment(rawValue: string): string {
  return rawValue.replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function unescapeXmlOnce(rawValue: string): string {
  return rawValue
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
}

export function stripHtmlTagsToText(htmlValue: string): string {
  const withoutLineBreaks = htmlValue
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/(?:div|p|li|tr)>/gi, " ");

  return unescapeXmlOnce(withoutLineBreaks.replace(/<[^>]+>/g, ""))
    .replace(/\s+/g, " ")
    .trim();
}

export function unescapeXmlAndHtml(rawValue: string): string {
  return stripHtmlTagsToText(unescapeXmlOnce(rawValue));
}
