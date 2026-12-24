import thaiShapes from "../../../../assets/thaiPreviewShapes.json";

const shapes: Record<string, string> = thaiShapes;
const stackedMarks = new RegExp(Object.keys(shapes).sort((a, b) => b.length - a.length).join("|"), "g");
// Only what the two bundled fonts can draw. Anything else would be fetched from outside sites.
const undrawable = /[^\u0020-\u007E\u00A1-\u00FF\u0E01-\u0E3A\u0E3F-\u0E5B\u2013\u2014\u2018\u2019\u201C\u201D\u2022\u2026]/gu;

export function sharePictureText(text: string, limit: number): string {
  const drawable = text.normalize("NFC").replace(/\s+/g, " ").replace(undrawable, "").replace(/ {2,}/g, " ").trim();
  const letters = Array.from(new Intl.Segmenter("th", { granularity: "grapheme" }).segment(drawable), ({ segment }) => segment);
  const short = letters.length > limit ? `${letters.slice(0, limit - 1).join("").trimEnd()}…` : drawable;
  return short.replace(stackedMarks, (marks) => shapes[marks]);
}
