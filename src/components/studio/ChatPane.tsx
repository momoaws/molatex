import { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  ChevronDown,
  ChevronRight,
  FileCode2,
  ImagePlus,
  MessageSquare,
  Minus,
  Plus,
  Sparkles,
  Square,
  X,
  ShieldAlert,
  Check,
  Undo2,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { missingCitations } from "@/services/citations";
import {
  parseAssistant,
  type Message,
  type ProposedDiff,
  type ImageInput,
} from "@/services/gemini";
export function DiffCard({
  diff,
  bib,
  onApply,
  onCrossref,
}: {
  diff: ProposedDiff;
  bib: string;
  onApply: (diff: ProposedDiff) => boolean;
  onCrossref: (query: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [decision, setDecision] = useState<"pending" | "kept" | "discarded">("pending");
  const missing = missingCitations(diff.replacement, bib);
  return (
    <div className={`diff-card ${decision !== "pending" ? "diff-resolved" : ""}`}>
      <button className="diff-heading" onClick={() => setOpen(!open)}>
        <span className="diff-title">
          <Sparkles size={12} />
          Vorgeschlagene Änderungen
        </span>
        {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
      </button>
      <div className="diff-file">
        <FileCode2 size={12} />
        <span>{diff.file}</span>
        <span className="diff-subtitle">{diff.title}</span>
        <span className="added">+{diff.replacement.split("\n").length}</span>
        <span className="removed">−{diff.original.split("\n").length}</span>
      </div>
      {open && (
        <>
          <p className="diff-reason">{diff.reason}</p>
          <pre className="diff-original">
            {diff.original
              .split("\n")
              .map((line) => `− ${line}`)
              .join("\n")}
          </pre>
          <pre className="diff-replacement">
            {diff.replacement
              .split("\n")
              .map((line) => `+ ${line}`)
              .join("\n")}
          </pre>
        </>
      )}
      {missing.length > 0 && (
        <button className="citation-alert" onClick={() => onCrossref(missing.join(" "))}>
          <ShieldAlert size={12} />
          Quelle fehlt in .bib · In Crossref suchen
        </button>
      )}
      <div className="diff-actions">
        {decision === "pending" ? (
          <>
            <button
              onClick={() => {
                if (onApply(diff)) setDecision("kept");
              }}
            >
              <Check size={12} />
              Übernehmen
            </button>
            <button onClick={() => setDecision("discarded")}>
              <Undo2 size={12} />
              Verwerfen
            </button>
          </>
        ) : (
          <span>
            <Check size={12} />
            {decision === "kept" ? "Änderung übernommen" : "Vorschlag verworfen"}
          </span>
        )}
      </div>
    </div>
  );
}
export function ChatPane(p: {
  files: Record<string, string>;
  context: string[];
  onContext: (name: string) => void;
  messages: Message[];
  example: ProposedDiff | null;
  mode: string;
  onMode: (mode: string) => void;
  busy: boolean;
  onSend: (text: string, image: ImageInput | null) => void;
  onStop: () => void;
  onApply: (d: ProposedDiff) => boolean;
  onCrossref: (query: string) => void;
  onCollapse: () => void;
  apiReady: boolean;
  onSettings: () => void;
  selection: string;
}) {
  const [input, setInput] = useState("");
  const [image, setImage] = useState<ImageInput | null>(null);
  const [imageName, setImageName] = useState("");
  const [uploadError, setUploadError] = useState("");
  const imageInput = useRef<HTMLInputElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (p.selection) setInput(`Bitte prüfe diese Auswahl:\n${p.selection}`);
  }, [p.selection]);
  useEffect(() => {
    if (scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight;
  }, [p.messages]);
  const submit = (text = input) => {
    if (!text.trim() || p.busy) return;
    if (!p.apiReady) {
      p.onSettings();
      return;
    }
    p.onSend(text, image);
    setInput("");
    setImage(null);
    setImageName("");
  };
  return (
    <section className="chat-pane" aria-label="KI-Assistent">
      <div className="chat-header">
        <div>
          <span className="ai-mark">
            <Sparkles size={13} />
          </span>
          <strong>Wissenschaftlicher Assistent</strong>
          <span className="beta-label">KI</span>
        </div>
        <button className="icon-button" aria-label="KI-Chat minimieren" onClick={p.onCollapse}>
          <Minus size={15} />
        </button>
      </div>
      <div className="chat-scroll" ref={scroll}>
        {p.messages.length === 0 ? (
          <div className="welcome-message">
            <div className="assistant-label">
              <Sparkles size={13} />
              LaTeX AI<span>Bereit zum gemeinsamen Denken</span>
            </div>
            <p>Gute Forschung beginnt mit guten Fragen.</p>
            <p className="welcome-secondary">
              Ich unterstütze dich bei Argumentation, Methodik und LaTeX — vom ersten Gedanken bis
              zum fertigen Paper.
            </p>
            {p.example && (
              <DiffCard
                diff={p.example}
                bib={p.files["references.bib"] ?? ""}
                onApply={p.onApply}
                onCrossref={p.onCrossref}
              />
            )}
            <div className="starter-chips">
              <button onClick={() => submit("Prüfe meine Argumentation in der Einleitung.")}>
                <MessageSquare size={12} />
                Argumentation prüfen
              </button>
              <button
                onClick={() =>
                  submit("Prüfe alle Zitationen im Kontext und benenne fehlende Quellen.")
                }
              >
                <ShieldAlert size={12} />
                Quellen hinterfragen
              </button>
            </div>
          </div>
        ) : (
          p.messages.map((m, index) => {
            const parsed = parseAssistant(m.content);
            return (
              <div key={index} className={`chat-message ${m.role}`}>
                <div className="message-label">
                  {m.role === "assistant" ? (
                    <>
                      <Sparkles size={12} />
                      LaTeX AI
                    </>
                  ) : (
                    "Du"
                  )}
                </div>
                <div className="message-text">
                  {parsed.text || (p.busy ? "Denkt …" : "Keine Antwort.")}
                  {p.busy && index === p.messages.length - 1 && <span className="stream-cursor" />}
                </div>
                {parsed.diffs.map((d, i) => (
                  <DiffCard
                    key={`${index}-${i}`}
                    diff={d}
                    bib={p.files["references.bib"] ?? ""}
                    onApply={p.onApply}
                    onCrossref={p.onCrossref}
                  />
                ))}
                {!p.busy && parsed.suggestions.length > 0 && (
                  <div className="followup-chips">
                    {parsed.suggestions.map((s) => (
                      <button key={s} onClick={() => submit(s)}>
                        {s}
                        <ArrowUp size={11} />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
      <div className="chat-composer-area">
        <div className="context-row">
          <span>Kontext</span>
          {Object.keys(p.files)
            .filter((f) => /\.(tex|bib)$/.test(f))
            .map((name) => (
              <button
                key={name}
                className={p.context.includes(name) ? "context-pill active" : "context-pill"}
                onClick={() => p.onContext(name)}
                aria-pressed={p.context.includes(name)}
              >
                <FileCode2 size={10} />
                {name.split("/").pop()}
                {p.context.includes(name) ? <Check size={10} /> : <Plus size={10} />}
              </button>
            ))}
        </div>
        <div className="chat-composer">
          {image && (
            <div className="image-attachment">
              <ImagePlus size={13} />
              {imageName}
              <button aria-label="Bild entfernen" onClick={() => setImage(null)}>
                <X size={12} />
              </button>
            </div>
          )}
          <textarea
            aria-label="Nachricht an KI"
            placeholder="Frage stellen oder eine Idee weiterdenken …"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
          />
          <div className="composer-tools">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="mode-button">
                  <span className="mode-dot" />
                  {p.mode}
                  <ChevronDown size={11} />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                {["Gutachter (Streng)", "Co-Autor", "LaTeX / TikZ"].map((mode) => (
                  <DropdownMenuItem key={mode} onSelect={() => p.onMode(mode)}>
                    {mode}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <span className="status-spacer" />
            <button
              className="icon-button"
              aria-label="Bild für KI auswählen"
              title="Foto oder Whiteboard hinzufügen"
              onClick={() => imageInput.current?.click()}
            >
              <ImagePlus size={16} />
            </button>
            {p.busy ? (
              <button className="send-button" aria-label="Stopp" onClick={p.onStop}>
                <Square size={13} />
              </button>
            ) : (
              <button
                className="send-button"
                aria-label="Nachricht senden"
                onClick={() => submit()}
                disabled={!input.trim()}
              >
                <ArrowUp size={17} />
              </button>
            )}
          </div>
        </div>
        <div className="chat-disclaimer">
          {uploadError || "Du entscheidest. KI-Änderungen werden niemals automatisch übernommen."}
        </div>
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          ref={imageInput}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            if (file.size > 8 * 1024 * 1024) {
              setUploadError("Bitte ein Bild unter 8 MB auswählen.");
              return;
            }
            const reader = new FileReader();
            reader.onload = () => {
              setImage({ mimeType: file.type, data: String(reader.result).split(",")[1] ?? "" });
              setImageName(file.name);
              setUploadError("");
            };
            reader.readAsDataURL(file);
          }}
        />
      </div>
    </section>
  );
}
