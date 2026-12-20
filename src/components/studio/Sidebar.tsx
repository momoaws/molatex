import { useState } from "react";
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  FileCode2,
  FileImage,
  Folder,
  MessageSquare,
  PanelLeftClose,
  Plus,
  Search,
  Settings2,
  ShieldCheck,
  ArrowUpRight,
  LoaderCircle,
  CornerDownRight,
} from "lucide-react";
import type { OutlineItem } from "@/services/compiler";
import { searchLiterature, type LiteratureResult } from "@/services/citations";
import type { Message } from "@/services/gemini";
export function StudioLogo({ small = false }: { small?: boolean }) {
  return (
    <span className={small ? "studio-logo small" : "studio-logo"}>
      <svg viewBox="0 0 28 28" fill="none" aria-hidden="true">
        <path
          d="M14 2 25 8.3v11.4L14 26 3 19.7V8.3L14 2Z"
          stroke="currentColor"
          strokeWidth="1.4"
        />
        <path d="m14 7 6 3.5v7L14 21l-6-3.5v-7L14 7Z" stroke="currentColor" strokeWidth="1.4" />
        <path
          d="m8 10.5 6 3.5 6-3.5M14 14v7M14 2v5M3 19.7l5-2.2m12 0 5 2.2"
          stroke="currentColor"
          strokeWidth="1.2"
        />
      </svg>
    </span>
  );
}
export function Sidebar(p: {
  title: string;
  onTitle: (value: string) => void;
  tab: string;
  onTab: (tab: string) => void;
  files: Record<string, string>;
  active: string;
  onFile: (name: string) => void;
  outline: OutlineItem[];
  onJump: (item: OutlineItem) => void;
  onSettings: () => void;
  onCollapse: () => void;
  onShare: () => void;
  onNewFile: () => void;
  onAddCitation: (item: LiteratureResult) => void;
  messages: Message[];
  literatureQuery: string;
}) {
  const [filter, setFilter] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState(p.literatureQuery);
  const [results, setResults] = useState<LiteratureResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [folderOpen, setFolderOpen] = useState(true);
  const search = async () => {
    if (!query.trim()) return;
    setBusy(true);
    setError("");
    try {
      setResults(await searchLiterature(query));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Suche fehlgeschlagen.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <aside className="studio-sidebar" aria-label="Projektdateien">
      <div className="sidebar-brand">
        <StudioLogo />
        <span>
          LaTeX <strong>AI Studio</strong>
        </span>
        <div className="status-spacer" />
        <button className="icon-button" aria-label="Einstellungen" onClick={p.onSettings}>
          <Settings2 size={15} />
        </button>
        <button className="icon-button" aria-label="Seitenleiste schließen" onClick={p.onCollapse}>
          <PanelLeftClose size={15} />
        </button>
      </div>
      <div className="project-heading">
        <div className="project-name">
          <input
            aria-label="Projektname"
            value={p.title}
            onChange={(e) => p.onTitle(e.target.value)}
          />
          <ChevronDown size={12} />
        </div>
        <button className="share-button" onClick={p.onShare}>
          Teilen
          <ArrowUpRight size={11} />
        </button>
      </div>
      <div className="project-meta">PERSÖNLICHER ARBEITSBEREICH</div>
      <div className="sidebar-tabs">
        {["Dateien", "Chats", "Literatur"].map((tab) => (
          <button key={tab} className={p.tab === tab ? "active" : ""} onClick={() => p.onTab(tab)}>
            {tab}
          </button>
        ))}
        <span className="status-spacer" />
        {p.tab === "Dateien" && (
          <>
            <button
              className="icon-button"
              aria-label="Dateien durchsuchen"
              onClick={() => setSearchOpen(!searchOpen)}
            >
              <Search size={13} />
            </button>
            <button className="icon-button" aria-label="Neue Datei" onClick={p.onNewFile}>
              <Plus size={15} />
            </button>
          </>
        )}
      </div>
      <div className="sidebar-content">
        {p.tab === "Dateien" && (
          <>
            {searchOpen && (
              <input
                className="field file-search"
                aria-label="Dateien filtern"
                placeholder="Datei suchen …"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              />
            )}
            <div className="file-tree">
              {Object.keys(p.files)
                .filter((f) => !f.includes("/") && f.toLowerCase().includes(filter.toLowerCase()))
                .map((name) => (
                  <button
                    key={name}
                    onClick={() => p.onFile(name)}
                    className={`tree-file ${p.active === name ? "active" : ""}`}
                  >
                    <FileCode2 size={14} />
                    <span>{name}</span>
                    {p.active === name && <span className="active-file-dot" />}
                  </button>
                ))}
              {Object.keys(p.files).some((f) => f.includes("/")) && (
                <>
                  <button className="tree-folder" onClick={() => setFolderOpen(!folderOpen)}>
                    {folderOpen ? <ChevronDown size={11} /> : <ChevronRight size={11} />}
                    <Folder size={14} />
                    chapters
                  </button>
                  {folderOpen &&
                    Object.keys(p.files)
                      .filter(
                        (f) => f.includes("/") && f.toLowerCase().includes(filter.toLowerCase()),
                      )
                      .map((name) => (
                        <button
                          key={name}
                          className={`tree-file nested ${p.active === name ? "active" : ""}`}
                          onClick={() => p.onFile(name)}
                        >
                          <FileCode2 size={14} />
                          <span>{name.split("/").pop()}</span>
                        </button>
                      ))}
                </>
              )}
              <div className="tree-placeholder" title="Platzhalter — keine Bilddatei enthalten">
                <FileImage size={14} />
                diagram.jpg<span>Platzhalter</span>
              </div>
            </div>
          </>
        )}
        {p.tab === "Chats" && (
          <div className="sidebar-chat-list">
            <div className="sidebar-section-label">AKTUELLES GESPRÄCH</div>
            {p.messages.length ? (
              p.messages
                .filter((m) => m.role === "user")
                .map((m, i) => (
                  <div className="saved-chat" key={i}>
                    <MessageSquare size={14} />
                    <span>{m.content.slice(0, 80)}</span>
                  </div>
                ))
            ) : (
              <div className="sidebar-empty">
                <MessageSquare size={23} />
                <p>Platz für gute Gedanken.</p>
                <span>Deine Fragen erscheinen hier.</span>
              </div>
            )}
          </div>
        )}
        {p.tab === "Literatur" && (
          <div className="literature-panel">
            <div className="sidebar-section-label">CROSSREF LITERATURSUCHE</div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void search();
              }}
            >
              <div className="literature-search">
                <input
                  aria-label="Literatur suchen"
                  placeholder="Titel, Autor oder DOI …"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <button aria-label="Crossref durchsuchen" disabled={busy}>
                  {busy ? (
                    <LoaderCircle size={15} className="animate-spin" />
                  ) : (
                    <Search size={15} />
                  )}
                </button>
              </div>
            </form>
            <p className="literature-hint">Suchbegriffe werden an Crossref gesendet.</p>
            {error && <p className="error-text">{error}</p>}
            {results.map((item, i) => (
              <div className="literature-result" key={`${item.doi}-${i}`}>
                <h4>{item.title}</h4>
                <p>{item.authors}</p>
                <span>
                  {item.year} · {item.journal}
                </span>
                {item.doi && (
                  <a href={`https://doi.org/${item.doi}`} target="_blank" rel="noreferrer">
                    DOI
                    <ArrowUpRight size={11} />
                  </a>
                )}
                <button onClick={() => p.onAddCitation(item)}>
                  <Plus size={12} />
                  In .bib & zitieren
                </button>
              </div>
            ))}
            {!results.length && !busy && (
              <div className="sidebar-empty">
                <BookOpen size={24} />
                <p>Fundierte Forschung.</p>
                <span>Finde Literatur und übernimm echte Quellen in dein Paper.</span>
              </div>
            )}
          </div>
        )}
      </div>
      <div className="document-outline">
        <div className="outline-heading">
          <span>DOKUMENTSTRUKTUR</span>
          <ChevronDown size={12} />
        </div>
        {p.outline.map((item, index) => (
          <button
            key={`${item.file}-${index}`}
            className={`outline-item level-${item.level}`}
            onClick={() => p.onJump(item)}
            title={`${item.file}:${item.line}`}
          >
            {item.level === 0 ? (
              <FileCode2 size={12} />
            ) : item.level === 2 ? (
              <CornerDownRight size={11} />
            ) : (
              <span className="outline-dot" />
            )}
            <span>{item.title}</span>
          </button>
        ))}
      </div>
      <div className="sidebar-bottom">
        <span className="local-badge">
          <span className="online-dot" />
          Lokales Projekt
        </span>
        <ShieldCheck size={13} />
        <span className="user-avatar">AW</span>
      </div>
    </aside>
  );
}
