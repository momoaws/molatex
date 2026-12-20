export type Citation = { key: string; missing: boolean; doi: string; file: string };
export type LiteratureResult = {
  title: string;
  authors: string;
  year: string;
  journal: string;
  doi: string;
};
export function bibKeys(bib: string): Set<string> {
  return new Set([...bib.matchAll(/@\w+\s*\{\s*([^,\s]+)\s*,/g)].map((m) => m[1] ?? ""));
}
export function missingCitations(source: string, bib: string): string[] {
  const keys = bibKeys(bib);
  return [
    ...new Set(
      [...source.matchAll(/\\cite(?:p|t)?(?:\[[^\]]*\])*\{([^}]+)\}/g)]
        .flatMap((m) => (m[1] ?? "").split(",").map((k) => k.trim()))
        .filter((k) => !keys.has(k)),
    ),
  ];
}
export function scanCitations(files: Record<string, string>): Citation[] {
  const bib = files["references.bib"] ?? "";
  const keys = bibKeys(bib);
  return Object.entries(files)
    .filter(([name]) => name.endsWith(".tex"))
    .flatMap(([file, text]) => {
      const cited = new Set(
        [...text.matchAll(/\\cite(?:p|t)?(?:\[[^\]]*\])*\{([^}]+)\}/g)].flatMap((m) =>
          (m[1] ?? "").split(",").map((k) => k.trim()),
        ),
      );
      return [...cited].map((key) => {
        const entry = bib.slice(bib.indexOf(`{${key},`)).split(/\n@/)[0] ?? "";
        return {
          key,
          missing: !keys.has(key),
          doi: /doi\s*=\s*[{\"]([^}\"]+)/i.exec(entry)?.[1] ?? "",
          file,
        };
      });
    });
}
export async function searchLiterature(query: string): Promise<LiteratureResult[]> {
  const response = await fetch(
    `https://api.crossref.org/works?query=${encodeURIComponent(query)}&rows=6`,
  );
  if (!response.ok)
    throw new Error("Crossref ist gerade nicht erreichbar. Bitte erneut versuchen.");
  const data = (await response.json()) as {
    message: {
      items: Array<{
        title?: string[];
        author?: Array<{ given?: string; family?: string }>;
        published?: { "date-parts"?: number[][] };
        "container-title"?: string[];
        DOI?: string;
      }>;
    };
  };
  return data.message.items.map((item) => ({
    title: item.title?.[0] ?? "Ohne Titel",
    authors:
      item.author?.map((a) => `${a.given ?? ""} ${a.family ?? ""}`.trim()).join(", ") ??
      "Unbekannt",
    year: String(item.published?.["date-parts"]?.[0]?.[0] ?? ""),
    journal: item["container-title"]?.[0] ?? "",
    doi: item.DOI ?? "",
  }));
}
export async function verifyDoi(doi: string): Promise<boolean> {
  const response = await fetch(`https://api.crossref.org/works/${encodeURIComponent(doi)}`);
  if (response.status === 404) return false;
  if (!response.ok) throw new Error("DOI-Prüfung momentan nicht verfügbar.");
  return true;
}
export function toBibTex(item: LiteratureResult, existing: string): { key: string; entry: string } {
  const safe = (v: string) => v.replace(/[{}\\]/g, "");
  const base =
    `${item.authors.split(",")[0]?.split(" ").pop() ?? "quelle"}${item.year}`
      .normalize("NFD")
      .replace(/[^a-zA-Z0-9]/g, "")
      .toLowerCase() || "quelle";
  const keys = bibKeys(existing);
  let key = base;
  let suffix = 2;
  while (keys.has(key)) key = `${base}_${suffix++}`;
  return {
    key,
    entry: `@article{${key},\n  title = {${safe(item.title)}},\n  author = {${safe(item.authors).replace(/, /g, " and ")}},\n  year = {${safe(item.year)}},\n  journal = {${safe(item.journal)}},\n  doi = {${safe(item.doi)}}\n}`,
  };
}
