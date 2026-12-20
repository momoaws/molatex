import JSZip from "jszip";
import type { Message } from "./gemini";
export async function importProject(file: File): Promise<Record<string, string>> {
  if (file.size > 25 * 1024 * 1024) throw new Error("ZIP-Dateien sind auf 25 MB begrenzt.");
  const zip = await JSZip.loadAsync(file);
  const result: Record<string, string> = {};
  let total = 0;
  for (const [name, entry] of Object.entries(zip.files)) {
    if (
      entry.dir ||
      !/\.(tex|bib)$/i.test(name) ||
      name.startsWith("__MACOSX/") ||
      name.split("/").some((p) => p === ".." || p === ".git")
    )
      continue;
    const content = await entry.async("string");
    total += content.length;
    if (total > 10_000_000) throw new Error("Das entpackte Textprojekt ist zu groß (max. 10 MB).");
    result[name] = content;
  }
  if (!Object.keys(result).some((name) => name.endsWith(".tex")))
    throw new Error("Im ZIP wurden keine LaTeX-Dateien gefunden.");
  return result;
}
export async function exportProject(
  files: Record<string, string>,
  messages: Message[],
): Promise<Blob> {
  const zip = new JSZip();
  Object.entries(files).forEach(([name, content]) => zip.file(name, content));
  zip.file(
    "review_notes.md",
    messages
      .map((m) => `## ${m.role === "user" ? "Frage" : "KI-Review"}\n\n${m.content}`)
      .join("\n\n"),
  );
  zip.file(
    "README.md",
    "# LaTeX AI Studio\n\nPortables LaTeX-Projekt. Mit einer vollständigen TeX-Distribution kompilieren. Die Browser-Vorschau ist eine vereinfachte Darstellung.\n",
  );
  return zip.generateAsync({ type: "blob", compression: "DEFLATE" });
}
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
export async function deliverFile(blob: Blob, filename: string): Promise<void> {
  const file = new File([blob], filename, { type: blob.type });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename });
      return;
    } catch (error) {
      if ((error as DOMException).name === "AbortError") return;
    }
  }
  downloadBlob(blob, filename);
}
