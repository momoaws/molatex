export type ProposedDiff = {
  file: string;
  title: string;
  original: string;
  replacement: string;
  reason: string;
};
export type Message = { role: "user" | "assistant"; content: string };
export type ImageInput = { mimeType: string; data: string };

export function parseAssistant(text: string): {
  text: string;
  suggestions: string[];
  diffs: ProposedDiff[];
} {
  const suggestions: string[] = [];
  const diffs: ProposedDiff[] = [];
  const cleaned = text.replace(
    /```(suggestions-json|diff-json)\s*([\s\S]*?)```/g,
    (_, type: string, value: string) => {
      try {
        const data: unknown = JSON.parse(value);
        if (type === "suggestions-json" && Array.isArray(data))
          suggestions.push(...data.filter((v): v is string => typeof v === "string").slice(0, 3));
        if (type === "diff-json" && typeof data === "object" && data !== null) {
          const d = data as Record<string, unknown>;
          if (
            ["file", "title", "original", "replacement", "reason"].every(
              (k) => typeof d[k] === "string",
            )
          )
            diffs.push(d as unknown as ProposedDiff);
        }
      } catch {
        /* Malformed model output is not an actionable edit. */
      }
      return "";
    },
  );
  return {
    text: cleaned.replace(/```(?:diff-json|suggestions-json)[\s\S]*$/, "").trim(),
    suggestions,
    diffs,
  };
}

export function applyDiff(
  files: Record<string, string>,
  diff: ProposedDiff,
): Record<string, string> {
  const source = files[diff.file];
  if (source === undefined || !diff.original || !source.includes(diff.original))
    throw new Error("Die Originalstelle hat sich geändert. Bitte einen neuen Vorschlag anfordern.");
  if (source.indexOf(diff.original) !== source.lastIndexOf(diff.original))
    throw new Error(
      "Die Originalstelle ist nicht eindeutig. Bitte einen präziseren Vorschlag anfordern.",
    );
  return { ...files, [diff.file]: source.replace(diff.original, diff.replacement) };
}

export async function fetchModels(apiKey: string): Promise<string[]> {
  const response = await fetch(
    "[https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000](https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000)",
    { headers: { "x-goog-api-key": apiKey } },
  );
  if (!response.ok)
    throw new Error("Modelle konnten nicht geladen werden. API-Schlüssel und Berechtigung prüfen.");
  const data = (await response.json()) as {
    models?: Array<{ name: string; supportedGenerationMethods?: string[] }>;
  };
  return (data.models ?? [])
    .filter((m) => m.supportedGenerationMethods?.includes("generateContent"))
    .map((m) => m.name.replace("models/", ""))
    .filter((name) => !/(tts|image|embedding|aqa|robotics|computer-use)/i.test(name))
    .sort((a, b) => {
      const fastFlashA = /flash/i.test(a) && !/thinking|pro/i.test(a) ? 1 : 0;
      const fastFlashB = /flash/i.test(b) && !/thinking|pro/i.test(b) ? 1 : 0;
      return fastFlashB - fastFlashA || b.localeCompare(a, undefined, { numeric: true });
    });
}

export async function streamGemini(options: {
  apiKey: string;
  model: string;
  mode: string;
  messages: Message[];
  files: Record<string, string>;
  image: ImageInput | null;
  signal: AbortSignal;
  onToken: (text: string) => void;
}): Promise<void> {
  const system = `Du bist ein scharfer, konstruktiver wissenschaftlicher Mentor. Antworte auf Deutsch. Modus: ${options.mode}. Führe natürliche Gespräche; nicht jede Antwort benötigt Codeänderungen. Erfinde keine Quellen. Erhalte \\cite{}, \\ref{} und Mathematikumgebungen. Kontextdateien:\n${Object.entries(
    options.files,
  )
    .map(([name, text]) => `--- ${name} ---\n${text}`)
    .join(
      "\n",
    )}\nWenn eine konkrete Änderung sinnvoll ist, liefere einen eingezäunten diff-json Block mit {"file":"main.tex","title":"...","original":"exakte eindeutige Teilzeichenfolge","replacement":"...","reason":"..."}. Beende die Antwort mit einem eingezäunten suggestions-json Block mit 2–3 konkreten Folgefragen als JSON-Array.`;

  const recentMessages = options.messages.slice(-8);
  const contents = recentMessages.map((m, index) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [
      { text: m.content },
      ...(options.image && index === recentMessages.length - 1
        ? [{ inlineData: options.image }]
        : []),
    ],
  }));

  const url = `[https://generativelanguage.googleapis.com/v1beta/models/$](https://generativelanguage.googleapis.com/v1beta/models/$){encodeURIComponent(
    options.model.replace("models/", ""),
  )}:streamGenerateContent?alt=sse`;

  const makeRequest = (withThinkingZero: boolean) =>
    fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": options.apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents,
        generationConfig: {
          maxOutputTokens: 2048,
          ...(withThinkingZero ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
        },
      }),
      signal: options.signal,
    });

  let response = await makeRequest(true);
  if (response.status === 400) {
    response = await makeRequest(false);
  }

  if (!response.ok || !response.body)
    throw new Error(
      `Gemini-Anfrage fehlgeschlagen (${response.status}). Modell, Schlüssel und Kontingent prüfen.`,
    );

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let full = "";

  const consume = (event: string) => {
    for (const line of event.split("\n"))
      if (line.startsWith("data:")) {
        const value = line.slice(5).trim();
        if (!value || value === "[DONE]") continue;
        const data = JSON.parse(value) as {
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string; thought?: boolean }> };
            finishReason?: string;
          }>;
          error?: { message?: string };
        };
        if (data.error) throw new Error("Gemini konnte die Anfrage nicht verarbeiten.");
        const token =
          data.candidates?.[0]?.content?.parts
            ?.filter((p) => !p.thought)
            .map((p) => p.text ?? "")
            .join("") ?? "";
        if (token) {
          full += token;
          options.onToken(full);
        }
      }
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      buffer += decoder.decode(value, { stream: !done }).replace(/\r\n/g, "\n");
      const events = buffer.split("\n\n");
      buffer = events.pop() ?? "";
      events.forEach(consume);
      if (done) {
        if (buffer.trim()) consume(buffer);
        break;
      }
    }
    if (!full)
      throw new Error("Gemini hat keinen Text zurückgegeben. Bitte die Anfrage neu formulieren.");
  } finally {
    reader.releaseLock();
  }
}
