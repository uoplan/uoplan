import * as cheerio from "cheerio";

/** Where the search form goes, and what a browser would send with it, in order. */
export function parseSearchForm(html: string): { action: string; fields: [string, string][] } {
  const $ = cheerio.load(html);
  const form = $('form[action*="p_course_search"]').first();
  const fields: [string, string][] = [];

  form.find("input, select, textarea").each((_, element) => {
    const control = $(element);
    const name = control.attr("name")?.trim();
    if (!name || control.is(":disabled")) return;

    if (control.is("select")) {
      const selected = control.find("option[selected]");
      const options = selected.length > 0 ? selected : control.find("option").first();
      options.each((__, option) => {
        fields.push([name, $(option).attr("value") ?? $(option).text()]);
      });
      return;
    }

    const type = (control.attr("type") ?? "text").toLowerCase();
    if (["submit", "button", "reset", "image", "file"].includes(type)) return;
    if ((type === "checkbox" || type === "radio") && control.attr("checked") == null) return;
    fields.push([name, control.attr("value") ?? ""]);
  });

  return { action: form.attr("action")?.trim() ?? "", fields };
}

/** Every subject code the term can be searched by. */
export function parseSubjectOptions(html: string): string[] {
  const $ = cheerio.load(html);
  return $('select[name="sel_subj"] option')
    .map((_, option) => $(option).attr("value")?.trim())
    .get()
    .filter(Boolean);
}
