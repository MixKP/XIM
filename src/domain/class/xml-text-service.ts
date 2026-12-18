export class XmlTextService {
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
    return rawValue
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&");
  }

  public stripHtmlTagsToText(htmlValue: string): string {
    const withoutLineBreaks = htmlValue
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<\/(?:div|p|li|tr)>/gi, " ");

    return this.unescapeXmlOnce(withoutLineBreaks.replace(/<[^>]+>/g, ""))
      .replace(/\s+/g, " ")
      .trim();
  }

  public unescapeXmlAndHtml(rawValue: string): string {
    return this.stripHtmlTagsToText(this.unescapeXmlOnce(rawValue));
  }
}

export const xmlTextService = new XmlTextService();

export const escapeXml = (rawValue: string): string => xmlTextService.escapeXml(rawValue);

export const escapeHtmlFragment = (rawValue: string): string =>
  xmlTextService.escapeHtmlFragment(rawValue);

export const unescapeXmlOnce = (rawValue: string): string =>
  xmlTextService.unescapeXmlOnce(rawValue);

export const stripHtmlTagsToText = (htmlValue: string): string =>
  xmlTextService.stripHtmlTagsToText(htmlValue);

export const unescapeXmlAndHtml = (rawValue: string): string =>
  xmlTextService.unescapeXmlAndHtml(rawValue);
