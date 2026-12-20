import { useMemo } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { latex } from "codemirror-lang-latex";
import { vscodeDark } from "@uiw/codemirror-theme-vscode";
import { EditorView } from "@codemirror/view";
import type { EditorView as View } from "@codemirror/view";
import {
  ArrowLeftRight,
  ChevronDown,
  FileCode2,
  LayoutPanelLeft,
  PanelBottom,
  PanelRight,
  Sparkles,
  Upload,
  ShieldCheck,
  BookOpen,
  Download,
  Check,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
export type EditorProps = {
  file: string;
  content: string;
  onChange: (value: string) => void;
  onView: (view: View) => void;
  selected: string;
  onSelection: (text: string) => void;
  dock: "bottom" | "right";
  onDock: () => void;
  onSwap: () => void;
  onTool: (tool: string) => void;
  onSendSelection: () => void;
  onSidebar: () => void;
  sidebarHidden: boolean;
  dirty: boolean;
};
export function EditorPane(p: EditorProps) {
  const extensions = useMemo(
    () => [
      latex(),
      EditorView.theme({
        "&": { backgroundColor: "var(--background)", height: "100%", fontSize: "13px" },
        ".cm-scroller": { fontFamily: "var(--font-code)", overflow: "auto" },
        ".cm-content": { padding: "22px 0" },
        ".cm-line": { padding: "0 18px 0 12px", lineHeight: "1.85" },
        ".cm-gutters": {
          backgroundColor: "var(--background)",
          border: "none",
          color: "var(--line-number)",
          paddingRight: "10px",
        },
        ".cm-activeLine, .cm-activeLineGutter": { backgroundColor: "var(--editor-line)" },
        "&.cm-focused": { outline: "none" },
        ".cm-selectionBackground": { backgroundColor: "var(--selection) !important" },
      }),
    ],
    [],
  );
  return (
    <section className="editor-pane" aria-label="LaTeX-Editor">
      <div className="pane-toolbar">
        {p.sidebarHidden && (
          <button className="icon-button" aria-label="Seitenleiste öffnen" onClick={p.onSidebar}>
            <LayoutPanelLeft size={15} />
          </button>
        )}
        <div className="file-tab">
          <FileCode2 size={13} />
          <span>{p.file.split("/").pop()}</span>
          {p.dirty ? (
            <span className="unsaved-dot" title="Noch nicht kompiliert" />
          ) : (
            <Check size={11} className="subtle" />
          )}
        </div>
        <div className="toolbar-right">
          {p.selected && (
            <button className="selection-button" onClick={p.onSendSelection}>
              <Sparkles size={12} />
              Auswahl an KI
            </button>
          )}
          <button
            className="icon-button"
            aria-label={p.dock === "bottom" ? "KI rechts andocken" : "KI unten andocken"}
            title="KI-Dock wechseln"
            onClick={p.onDock}
          >
            {p.dock === "bottom" ? <PanelRight size={15} /> : <PanelBottom size={15} />}
          </button>
          <button
            className="icon-button"
            aria-label="Editor und Vorschau tauschen"
            onClick={p.onSwap}
          >
            <ArrowLeftRight size={14} />
          </button>
          <span className="toolbar-divider" />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="tools-button">
                Tools <ChevronDown size={12} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              <DropdownMenuItem onSelect={() => p.onTool("import")}>
                <Upload />
                Overleaf / Prism ZIP importieren
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => p.onTool("firewall")}>
                <ShieldCheck />
                Zitations-Firewall
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => p.onTool("conference")}>
                <BookOpen />
                Konferenz-Konverter
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => p.onTool("export")}>
                <Download />
                Zero-Lock-In ZIP exportieren
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <div className="editor-content">
        <CodeMirror
          value={p.content}
          theme={vscodeDark}
          extensions={extensions}
          height="100%"
          onChange={p.onChange}
          onCreateEditor={p.onView}
          onUpdate={(update) => {
            if (update.selectionSet) {
              const range = update.state.selection.main;
              p.onSelection(update.state.sliceDoc(range.from, range.to));
            }
          }}
          basicSetup={{ foldGutter: true, highlightActiveLine: true, autocompletion: true }}
          aria-label="LaTeX-Quelltext"
        />
      </div>
      <div className="editor-status">
        <span>LaTeX</span>
        <span>UTF-8</span>
        <span className="status-spacer" />
        <span>{p.content.split("\n").length} Zeilen</span>
        <span>{p.content.trim().split(/\s+/).length} Wörter</span>
      </div>
    </section>
  );
}
