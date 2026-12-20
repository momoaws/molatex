import katex from "katex";

export type OutlineItem = { title: string; level: number; file: string; line: number };
export type CompiledDocument = {
  title: string;
  author: string;
  date: string;
  abstract: string;
  body: string;
  warnings: string[];
};

export function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c,
  );
}

export function resolveInputs(
  source: string,
  files: Record<string, string>,
  seen = new Set<string>(),
): string {
  return source.replace(/\\(?:input|include)\{([^}]+)\}/g, (_, path: string) => {
    const name = path.endsWith(".tex") ? path : `${path}.tex`;
    if (seen.has(name)) return `% Zirkuläre Einbindung: ${name}`;
    const text = files[name];
    if (text === undefined) return `% Datei fehlt: ${name}`;
    return resolveInputs(text, files, new Set([...seen, name]));
  });
}

export function parseOutline(files: Record<string, string>): OutlineItem[] {
  const sourceFiles = [
    "main.tex",
    ...Object.keys(files).filter((f) => f.endsWith(".tex") && f !== "main.tex"),
  ];
  return sourceFiles.flatMap((file) =>
    (files[file] ?? "")
      .replace(/\r\n/g, "\n")
      .split("\n")
      .flatMap((line, index) => {
        const match = /\\(title|section|subsection)\{([^}]+)\}/.exec(line);
        return match
          ? [
              {
                title: (match[2] ?? "").replace(/\\\s?/g, " "),
                level: match[1] === "title" ? 0 : match[1] === "section" ? 1 : 2,
                file,
                line: index + 1,
              },
            ]
          : [];
      }),
  );
}

function inline(text: string): string {
  const math: string[] = [];
  let result = text.replace(/\$([^$]+)\$/g, (_, expression: string) => {
    math.push(katex.renderToString(expression, { throwOnError: false, trust: false }));
    return `MATHPLACEHOLDER${math.length - 1}END`;
  });

  result = escapeHtml(result)
    .replace(
      /\\cite(?:p|t)?\{([^}]+)\}/g,
      (_, keys: string) =>
        `<span class="paper-cite">[${escapeHtml(keys.split(",").map((k) => k.trim()).join(", "))}]</span>`,
    )
    .replace(/\\textbf\{([^}]+)\}/g, "<strong>$1</strong>")
    .replace(/\\(?:emph|textit)\{([^}]+)\}/g, "<em>$1</em>")
    .replace(/\\underline\{([^}]+)\}/g, "<u>$1</u>")
    .replace(/\\texttt\{([^}]+)\}/g, "<code>$1</code>")
    .replace(/\\ref\{([^}]+)\}/g, "($1)")
    .replace(/\\label\{[^}]+\}/g, "")
    .replace(/\\and/g, " &amp; ")
    .replace(/(?:\\\\|\\newline)\s*/g, "<br/>")
    .replace(/\\ /g, " ")
    .replace(/\n/g, " ");

  return result.replace(/MATHPLACEHOLDER(\d+)END/g, (_, i: string) => math[Number(i)] ?? "");
}

export function checkLayout(source: string): string[] {
  const problems: string[] = [];
  const stack: string[] = [];
  for (const match of source.matchAll(/\\(begin|end)\{([^}]+)\}/g)) {
    if (match[1] === "begin") stack.push(match[2] ?? "");
    else if (stack.pop() !== match[2])
      problems.push(`Nicht zusammenpassende Umgebung: ${match[2]}`);
  }
  stack.forEach((name) => problems.push(`Nicht geschlossene Umgebung: ${name}`));
  if (source.split("\n").some((l) => /\S{95,}/.test(l)))
    problems.push("Lange untrennbare Zeichenfolge: mögliches Overfull \\hbox.");
  for (const match of source.matchAll(/\\begin\{figure\}([\s\S]*?)\\end\{figure\}/g)) {
    const label = /\\label\{([^}]+)\}/.exec(match[1] ?? "")?.[1];
    if (!label || !source.includes(`\\ref{${label}}`))
      problems.push(`Abbildung ohne Verweis${label ? `: ${label}` : ""}.`);
  }
  return [...new Set(problems)];
}

export function compileProject(files: Record<string, string>): CompiledDocument {
  const source = resolveInputs(
    files["main.tex"] ?? Object.values(files)[0] ?? "",
    files,
    new Set(["main.tex"]),
  )
    .replace(/\r\n/g, "\n")
    .replace(/^\s*%.*$/gm, "");

  const field = (name: string) =>
    inline(new RegExp(`\\\\${name}\\{([^}]+)\\}`).exec(source)?.[1] ?? "");

  const abstract = /\\begin\{abstract\}([\s\S]*?)\\end\{abstract\}/.exec(source)?.[1] ?? "";
  let text = source.split("\\begin{document}")[1]?.split("\\end{document}")[0] ?? source;

  text = text
    .replace(/\\begin\{abstract\}[\s\S]*?\\end\{abstract\}/g, "")
    .replace(/\\maketitle/g, "")
    .replace(/\\bibliographystyle\{[^}]+\}/g, "")
    .replace(/\\bibliography\{[^}]+\}/g, "");

  const blocks: string[] = [];

  // Display math: \begin{equation}...\end{equation}
  let eqCount = 0;
  text = text.replace(
    /\\begin\{equation(\*?)\}([\s\S]*?)\\end\{equation\*?\}/g,
    (_, star: string, expression: string) => {
      eqCount++;
      const num = star ? "" : `<span>(${eqCount})</span>`;
      blocks.push(
        `<div class="paper-equation">${katex.renderToString(expression.trim(), { displayMode: true, throwOnError: false, trust: false })}${num}</div>`,
      );
      return `\n\nBLOCKPLACEHOLDER${blocks.length - 1}END\n\n`;
    },
  );

  // Display math: $$...$$
  text = text.replace(/\$\$([\s\S]*?)\$\$/g, (_, expression: string) => {
    blocks.push(
      `<div class="paper-equation">${katex.renderToString(expression.trim(), { displayMode: true, throwOnError: false, trust: false })}</div>`,
    );
    return `\n\nBLOCKPLACEHOLDER${blocks.length - 1}END\n\n`;
  });

  // Lists: itemize & enumerate
  text = text.replace(
    /\\begin\{(itemize|enumerate)\}([\s\S]*?)\\end\{\1\}/g,
    (_, listType: string, content: string) => {
      const tag = listType === "itemize" ? "ul" : "ol";
      const items = content
        .split(/\\item\b/)
        .map((s) => s.trim())
        .filter(Boolean)
        .map((item) => `<li>${inline(item)}</li>`)
        .join("");
      blocks.push(`<${tag}>${items}</${tag}>`);
      return `\n\nBLOCKPLACEHOLDER${blocks.length - 1}END\n\n`;
    },
  );

  let section = 0;
  let subsection = 0;

  const body = text
    .split(/\n\s*\n/)
    .map((block) => {
      let rendered = "";
      let remaining = block;
      remaining = remaining.replace(
        /\\(section|subsection)\*?\{([^}]+)\}/g,
        (_, type: string, title: string) => {
          if (type === "section") {
            section++;
            subsection = 0;
          } else {
            subsection++;
          }
          rendered += `<${type === "section" ? "h2" : "h3"}>${section}${type === "subsection" ? `.${subsection}` : ""}&nbsp;&nbsp; ${inline(title)}</${type === "section" ? "h2" : "h3"}>`;
          return "";
        },
      );
      if (remaining.trim()) rendered += `<p>${inline(remaining.trim())}</p>`;
      return rendered;
    })
    .join("")
    .replace(/<p>BLOCKPLACEHOLDER(\d+)END<\/p>/g, (_, i: string) => blocks[Number(i)] ?? "");

  return {
    title: field("title"),
    author: field("author"),
    date: field("date"),
    abstract: inline(abstract.trim()),
    body,
    warnings: checkLayout(source),
  };
}
