import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  CloudOff,
  FileCode2,
  PanelLeft,
  Sparkles,
  ShieldCheck,
  ArrowUpRight,
  MessageSquare,
} from "lucide-react";
import type { EditorView } from "@codemirror/view";
import { Toaster, toast } from "sonner";
import { ResizablePanelGroup, ResizablePanel, ResizableHandle } from "@/components/ui/resizable";
import { EditorPane } from "./EditorPane";
import { PreviewPane } from "./PreviewPane";
import { Sidebar, StudioLogo } from "./Sidebar";
import { ChatPane } from "./ChatPane";
import { StudioDialogs } from "./StudioDialogs";
import { MathFonts } from "./MathFonts";
import { compileProject, parseOutline, type OutlineItem } from "@/services/compiler";
import { starterFiles, introductionOriginal, introductionImproved } from "@/services/starter";
import {
  applyDiff,
  streamGemini,
  type Message,
  type ProposedDiff,
  type ImageInput,
} from "@/services/gemini";
import { toBibTex, type LiteratureResult } from "@/services/citations";
import { importProject, exportProject, deliverFile } from "@/services/project";

const WORKSPACE_STORAGE_KEY = "latex-studio-workspace";

const exampleDiff: ProposedDiff = {
  file: "main.tex",
  title: "Einleitung präzisieren",
  original: introductionOriginal,
  replacement: introductionImproved,
  reason:
    "Ein konkreterer Einstieg verbindet den wissenschaftlichen Kontext mit deiner Forschungsfrage. Dies ist ein Beispielvorschlag, keine KI-generierte Antwort.",
};

export default function Workspace() {
  const [files, setFiles] = useState<Record<string, string>>({ ...starterFiles });
  const [active, setActive] = useState("main.tex");
  const [title, setTitle] = useState("Neues Projekt");
  const [sidebarTab, setSidebarTab] = useState("Dateien");
  const [mobileTab, setMobileTab] = useState("Editor & KI");
  const [sidebar, setSidebar] = useState(true);
  const [dock, setDock] = useState<"bottom" | "right">("bottom");
  const [swapped, setSwapped] = useState(false);
  const [chatOpen, setChatOpen] = useState(true);
  const [dialog, setDialog] = useState<string | null>(null);
  const [compiled, setCompiled] = useState(() => compileProject(starterFiles));
  const [dirty, setDirty] = useState(false);
  const [selected, setSelected] = useState("");
  const [chatSelection, setChatSelection] = useState("");
  const [context, setContext] = useState(["main.tex", "references.bib"]);
  const [mode, setMode] = useState("Gutachter (Streng)");
  const [messages, setMessages] = useState<Message[]>([]);
  const [busy, setBusy] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState("");
  const [literatureQuery, setLiteratureQuery] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [compact, setCompact] = useState(false);
  const editor = useRef<EditorView | null>(null);
  const abort = useRef<AbortController | null>(null);
  const importInput = useRef<HTMLInputElement>(null);
  const pendingJump = useRef<OutlineItem | null>(null);
  const filesRef = useRef(files);
  filesRef.current = files;

  // Hydrate layout + full workspace state from localStorage
  useEffect(() => {
    try {
      const value = localStorage.getItem("latex-studio-layout");
      if (value) {
        const settings = JSON.parse(value) as {
          dock?: string;
          swapped?: boolean;
          sidebar?: boolean;
        };
        setDock(settings.dock === "right" ? "right" : "bottom");
        setSwapped(Boolean(settings.swapped));
        setSidebar(settings.sidebar !== false);
      }

      const savedWorkspace = localStorage.getItem(WORKSPACE_STORAGE_KEY);
      if (savedWorkspace) {
        const parsed = JSON.parse(savedWorkspace) as {
          files?: Record<string, string>;
          active?: string;
          title?: string;
          messages?: Message[];
          mode?: string;
        };
        if (parsed.files && Object.keys(parsed.files).length > 0) {
          setFiles(parsed.files);
          filesRef.current = parsed.files;
          setCompiled(compileProject(parsed.files));
          if (parsed.active && parsed.files[parsed.active] !== undefined) {
            setActive(parsed.active);
          }
        }
        if (typeof parsed.title === "string" && parsed.title.trim()) {
          setTitle(parsed.title);
        }
        if (Array.isArray(parsed.messages)) {
          setMessages(parsed.messages);
        }
        if (typeof parsed.mode === "string" && parsed.mode) {
          setMode(parsed.mode);
        }
      }
    } catch {
      /* Storage can be unavailable in private Safari. */
    }
    setHydrated(true);
    return () => abort.current?.abort();
  }, []);

  // Persist layout settings
  useEffect(() => {
    if (hydrated) {
      try {
        localStorage.setItem("latex-studio-layout", JSON.stringify({ dock, swapped, sidebar }));
      } catch {
        /* Layout stays usable without storage. */
      }
    }
  }, [dock, swapped, sidebar, hydrated]);

  // Persist files, active file, title, mode & chat history (debounced 300ms)
  useEffect(() => {
    if (!hydrated) return;
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(
          WORKSPACE_STORAGE_KEY,
          JSON.stringify({ files, active, title, messages, mode }),
        );
      } catch {
        /* Ignore quota or private-mode errors. */
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [files, active, title, messages, mode, hydrated]);

  // Auto-compile live preview on edit (debounced 400ms)
  useEffect(() => {
    if (!hydrated) return;
    const timer = window.setTimeout(() => {
      setCompiled(compileProject(files));
      setDirty(false);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [files, hydrated]);

  const compile = useCallback(() => {
    setCompiled(compileProject(filesRef.current));
    setDirty(false);
  }, []);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 899px)");
    const sync = () => setCompact(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const keydown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        compile();
        toast.success("Browser-Vorschau aktualisiert");
      }
    };
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, [compile]);

  const outline = useMemo(() => parseOutline(files), [files]);

  const updateFiles = (next: Record<string, string>) => {
    setFiles(next);
    setDirty(true);
  };

  const onFile = (name: string) => {
    setActive(name);
    setContext([
      name,
      ...(name !== "references.bib" && files["references.bib"] !== undefined
        ? ["references.bib"]
        : []),
    ]);
    setSelected("");
    setMobileTab("Editor & KI");
  };

  const jumpTo = (item: OutlineItem) => {
    onFile(item.file);
    const go = () => {
      const view = editor.current;
      if (!view) return;
      const line = view.state.doc.line(Math.min(item.line, view.state.doc.lines));
      view.dispatch({ selection: { anchor: line.from }, effects: [], scrollIntoView: true });
      view.focus();
    };
    if (active === item.file) go();
    else pendingJump.current = item;
  };

  const onView = (view: EditorView) => {
    editor.current = view;
    if (pendingJump.current) {
      const item = pendingJump.current;
      pendingJump.current = null;
      const line = view.state.doc.line(Math.min(item.line, view.state.doc.lines));
      view.dispatch({ selection: { anchor: line.from }, scrollIntoView: true });
      view.focus();
    }
  };

  const apply = (diff: ProposedDiff): boolean => {
    try {
      const next = applyDiff(filesRef.current, diff);
      updateFiles(next);
      setCompiled(compileProject(next));
      setDirty(false);
      toast.success("Änderung übernommen");
      return true;
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Änderung konnte nicht übernommen werden.",
      );
      return false;
    }
  };

  const openLiterature = (query: string) => {
    setLiteratureQuery(query);
    setSidebarTab("Literatur");
    setSidebar(true);
    setMobileTab("Dateien");
    setDialog(null);
  };

  const send = async (text: string, image: ImageInput | null) => {
    if (busy) return;
    if (!apiKey || !model) {
      setDialog("settings");
      return;
    }
    const history: Message[] = [...messages, { role: "user", content: text }];
    const next: Message[] = [...history, { role: "assistant", content: "" }];
    setMessages(next);
    setBusy(true);
    setChatOpen(true);
    setMobileTab("Editor & KI");
    const controller = new AbortController();
    abort.current = controller;
    try {
      await streamGemini({
        apiKey,
        model,
        mode,
        messages: history,
        files: Object.fromEntries(
          context
            .filter((name) => files[name] !== undefined)
            .map((name) => [name, files[name] ?? ""]),
        ),
        image,
        signal: controller.signal,
        onToken: (content) => setMessages([...history, { role: "assistant", content }]),
      });
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") toast.info("Antwort gestoppt");
      else {
        const message = error instanceof Error ? error.message : "KI-Anfrage fehlgeschlagen.";
        toast.error(message);
        setMessages((prev) =>
          prev.map((m, index) =>
            index === prev.length - 1
              ? { ...m, content: m.content ? `${m.content}\n\n[Verbindung unterbrochen]` : message }
              : m,
          ),
        );
      }
    } finally {
      setBusy(false);
      abort.current = null;
    }
  };

  const exportZip = async () => {
    try {
      const blob = await exportProject(files, messages);
      await deliverFile(blob, `${title.replace(/[^\p{L}\p{N}_-]+/gu, "-") || "projekt"}.zip`);
    } catch {
      toast.error("Export fehlgeschlagen. Bitte erneut versuchen.");
    }
  };

  const addCitation = (item: LiteratureResult) => {
    const { key, entry } = toBibTex(item, files["references.bib"] ?? "");
    const next: Record<string, string> = {
      ...files,
      "references.bib": `${files["references.bib"] ?? ""}\n\n${entry}`,
    };
    const target = active.endsWith(".tex") ? active : "main.tex";
    const content = next[target] ?? "";
    const position =
      target === active && editor.current
        ? editor.current.state.selection.main.head
        : content.indexOf("\\end{document}") >= 0
          ? content.indexOf("\\end{document}")
          : content.length;
    next[target] = `${content.slice(0, position)}\\cite{${key}}${content.slice(position)}`;
    updateFiles(next);
    toast.success(`Quelle ${key} eingefügt`);
  };

  const tool = (value: string) => {
    if (value === "import") importInput.current?.click();
    else setDialog(value);
  };

  const editorPane = (
    <EditorPane
      key={active}
      file={active}
      content={files[active] ?? ""}
      onChange={(value) => updateFiles({ ...filesRef.current, [active]: value })}
      onView={onView}
      selected={selected}
      onSelection={setSelected}
      dock={dock}
      onDock={() => {
        setDock(dock === "bottom" ? "right" : "bottom");
        setChatOpen(true);
      }}
      onSwap={() => setSwapped(!swapped)}
      onTool={tool}
      onSendSelection={() => {
        setChatSelection(selected);
        setChatOpen(true);
      }}
      onSidebar={() => setSidebar(true)}
      sidebarHidden={!sidebar}
      dirty={dirty}
    />
  );

  const chatPane = (
    <ChatPane
      files={files}
      context={context}
      onContext={(name) =>
        setContext((prev) =>
          prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name],
        )
      }
      messages={messages}
      example={files["main.tex"]?.includes(introductionOriginal) ? exampleDiff : null}
      mode={mode}
      onMode={setMode}
      busy={busy}
      onSend={(text, image) => void send(text, image)}
      onStop={() => abort.current?.abort()}
      onApply={apply}
      onCrossref={openLiterature}
      onCollapse={() => setChatOpen(false)}
      apiReady={Boolean(apiKey && model)}
      onSettings={() => setDialog("settings")}
      selection={chatSelection}
    />
  );

  const previewPane = (
    <PreviewPane
      document={compiled}
      dirty={dirty}
      onCompile={() => {
        compile();
        toast.success("Browser-Vorschau aktualisiert");
      }}
      onCheck={() => {
        setCompiled(compileProject(filesRef.current));
        setDialog("layout");
      }}
    />
  );

  const centerPane = (
    <div className="center-column">
      {chatOpen && dock === "bottom" ? (
        <ResizablePanelGroup
          orientation="vertical"
          resizeTargetMinimumSize={{ coarse: 24, fine: 8 }}
        >
          <ResizablePanel defaultSize="61%" minSize="25%">
            {editorPane}
          </ResizablePanel>
          <ResizableHandle withHandle className="studio-resizer vertical" />
          <ResizablePanel defaultSize="39%" minSize="24%">
            {chatPane}
          </ResizablePanel>
        </ResizablePanelGroup>
      ) : (
        editorPane
      )}
      {!chatOpen && (
        <button className="reopen-chat" onClick={() => setChatOpen(true)}>
          <Sparkles size={13} />
          KI-Assistent öffnen
          <ChevronDown size={12} />
        </button>
      )}
    </div>
  );

  const sidebarPane = (
    <Sidebar
      key={literatureQuery}
      title={title}
      onTitle={setTitle}
      tab={sidebarTab}
      onTab={setSidebarTab}
      files={files}
      active={active}
      onFile={onFile}
      outline={outline}
      onJump={jumpTo}
      onSettings={() => setDialog("settings")}
      onCollapse={() => {
        setSidebar(false);
        setMobileTab("Editor & KI");
      }}
      onShare={() => setDialog("share")}
      onNewFile={() => setDialog("newfile")}
      onAddCitation={addCitation}
      messages={messages}
      literatureQuery={literatureQuery}
    />
  );

  const workspacePanels = (
    <ResizablePanelGroup orientation="horizontal" resizeTargetMinimumSize={{ coarse: 24, fine: 8 }}>
      {swapped ? (
        <>
          <ResizablePanel id="preview" defaultSize="48%" minSize="25%">
            {previewPane}
          </ResizablePanel>
          <ResizableHandle withHandle className="studio-resizer" />
          <ResizablePanel id="editor" defaultSize="52%" minSize="25%">
            {centerPane}
          </ResizablePanel>
        </>
      ) : (
        <>
          <ResizablePanel id="editor" defaultSize="52%" minSize="25%">
            {centerPane}
          </ResizablePanel>
          <ResizableHandle withHandle className="studio-resizer" />
          <ResizablePanel id="preview" defaultSize="48%" minSize="25%">
            {previewPane}
          </ResizablePanel>
        </>
      )}
      {dock === "right" && chatOpen && (
        <>
          <ResizableHandle withHandle className="studio-resizer" />
          <ResizablePanel id="chat" defaultSize="30%" minSize="22%">
            {chatPane}
          </ResizablePanel>
        </>
      )}
    </ResizablePanelGroup>
  );

  return (
    <div className="studio-app" data-testid={hydrated ? "studio-ready" : "studio-loading"}>
      <MathFonts />
      <header className="app-header">
        <div className="header-wordmark">
          <StudioLogo small />
          <strong>LaTeX AI Studio</strong>
          <span className="version-label">BETA</span>
        </div>
        <div className="header-project">
          <span className="header-slash">/</span>
          <FileCode2 size={13} />
          <span>{title}</span>
          <ChevronDown size={11} />
        </div>
        <div className="header-actions">
          <span className="session-note">
            <CloudOff size={13} />
            Lokal gespeichert
          </span>
          <button className="privacy-button" onClick={() => setDialog("settings")}>
            <ShieldCheck size={13} />
            <span>BYOK</span>
            <span className={apiKey ? "online-dot" : "offline-dot"} />
          </button>
          <button className="header-share" onClick={() => setDialog("share")}>
            Exportieren
            <ArrowUpRight size={12} />
          </button>
        </div>
      </header>
      <nav className="mobile-tabs" aria-label="Arbeitsbereich">
        {["Dateien", "Editor & KI", "Vorschau"].map((tab) => (
          <button
            key={tab}
            className={mobileTab === tab ? "active" : ""}
            onClick={() => setMobileTab(tab)}
          >
            {tab === "Dateien" ? (
              <PanelLeft size={14} />
            ) : tab === "Vorschau" ? (
              <FileCode2 size={14} />
            ) : (
              <Sparkles size={14} />
            )}
            <span>{tab}</span>
          </button>
        ))}
      </nav>
      <main className="workspace-layout">
        {!compact ? (
          <div className="desktop-workspace">
            <ResizablePanelGroup
              orientation="horizontal"
              resizeTargetMinimumSize={{ coarse: 24, fine: 8 }}
            >
              {sidebar && (
                <>
                  <ResizablePanel defaultSize="19%" minSize="15%" maxSize="28%">
                    {sidebarPane}
                  </ResizablePanel>
                  <ResizableHandle className="studio-resizer sidebar-resizer" />
                </>
              )}
              <ResizablePanel defaultSize={sidebar ? "81%" : "100%"} minSize="65%">
                {workspacePanels}
              </ResizablePanel>
            </ResizablePanelGroup>
          </div>
        ) : (
          <div className="mobile-workspace">
            <div
              className="mobile-files"
              style={{ display: mobileTab === "Dateien" ? "block" : "none" }}
            >
              {mobileTab === "Dateien" && sidebarPane}
            </div>
            <div
              className="mobile-editor"
              style={{ display: mobileTab === "Editor & KI" ? "flex" : "none" }}
            >
              {mobileTab === "Editor & KI" && (
                <>
                  <div className="mobile-code">{editorPane}</div>
                  {chatOpen ? (
                    <div className="mobile-chat">{chatPane}</div>
                  ) : (
                    <button className="reopen-chat" onClick={() => setChatOpen(true)}>
                      <MessageSquare size={14} />
                      KI-Assistent öffnen
                    </button>
                  )}
                </>
              )}
            </div>
            <div
              className="mobile-preview"
              style={{ display: mobileTab === "Vorschau" ? "block" : "none" }}
            >
              {mobileTab === "Vorschau" && previewPane}
            </div>
          </div>
        )}
      </main>
      <StudioDialogs
        dialog={dialog}
        onClose={() => setDialog(null)}
        files={files}
        document={compiled}
        apiKey={apiKey}
        model={model}
        onConfig={(key, m) => {
          setApiKey(key);
          setModel(m);
        }}
        onNewFile={(name) => {
          if (
            !/^[\p{L}\p{N}_./-]+\.(tex|bib)$/u.test(name) ||
            name.split("/").some((part) => part === "..") ||
            name.startsWith("/")
          ) {
            toast.error("Bitte einen gültigen .tex- oder .bib-Dateinamen verwenden.");
            return;
          }
          if (files[name] !== undefined) {
            toast.error("Diese Datei existiert bereits.");
            return;
          }
          updateFiles({ ...files, [name]: "" });
          onFile(name);
          setDialog(null);
        }}
        onExport={() => void exportZip()}
        onConference={(format) => {
          setDialog(null);
          if (!apiKey) {
            setDialog("settings");
            toast.info("Verbinde Gemini, um einen Formatvorschlag zu erstellen.");
          } else
            void send(
              `Konvertiere die Präambel von main.tex für ${format}. Gib eine reviewbare diff-json Änderung zurück. Erhalte den Inhalt und alle Zitationen.`,
              null,
            );
        }}
        onLiterature={openLiterature}
        onRepair={(issues) => {
          setDialog(null);
          void send(
            `Prüfe diese möglichen Layout-Probleme und schlage konkrete Reparaturen vor:\n${issues.join("\n")}`,
            null,
          );
        }}
      />
      <input
        type="file"
        accept=".zip"
        className="hidden"
        ref={importInput}
        aria-label="ZIP-Projekt importieren"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          void importProject(file)
            .then((next) => {
              abort.current?.abort();
              setFiles(next);
              setActive(
                next["main.tex"] !== undefined
                  ? "main.tex"
                  : (Object.keys(next).find((n) => n.endsWith(".tex")) ?? "main.tex"),
              );
              setContext(
                Object.keys(next)
                  .filter((n) => n.endsWith(".tex") || n === "references.bib")
                  .slice(0, 2),
              );
              setCompiled(compileProject(next));
              setDirty(false);
              setMessages([]);
              setTitle(file.name.replace(/\.zip$/i, ""));
              toast.success("Projekt importiert");
            })
            .catch((error) =>
              toast.error(error instanceof Error ? error.message : "Import fehlgeschlagen."),
            );
          e.target.value = "";
        }}
      />
      <div className="print-document">
        <article className="print-paper">
          <h1 dangerouslySetInnerHTML={{ __html: compiled.title }} />
          <div className="print-author" dangerouslySetInnerHTML={{ __html: compiled.author }} />
          <div className="print-date" dangerouslySetInnerHTML={{ __html: compiled.date }} />
          {compiled.abstract && (
            <section className="print-abstract">
              <h4>Zusammenfassung</h4>
              <p dangerouslySetInnerHTML={{ __html: compiled.abstract }} />
            </section>
          )}
          <div className="print-body" dangerouslySetInnerHTML={{ __html: compiled.body }} />
        </article>
      </div>
      <Toaster theme="dark" position="bottom-center" richColors />
    </div>
  );
}
