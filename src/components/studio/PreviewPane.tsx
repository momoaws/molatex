import { useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  RotateCw,
  ScanLine,
  Check,
  RefreshCw,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import type { CompiledDocument } from "@/services/compiler";
export function PreviewPane({
  document,
  onCompile,
  onCheck,
  dirty,
}: {
  document: CompiledDocument;
  onCompile: () => void;
  onCheck: () => void;
  dirty: boolean;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.65);
  const [zoom, setZoom] = useState("fit");
  useEffect(() => {
    const el = container.current;
    if (!el) return;
    const resize = () => {
      const fit = Math.min(1, Math.max(0.1, (el.clientWidth - 32) / 794));
      setScale(zoom === "75" ? Math.min(0.75, fit) : zoom === "50" ? Math.min(0.5, fit) : fit);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    resize();
    return () => observer.disconnect();
  }, [zoom]);
  return (
    <section className="preview-pane" aria-label="Dokumentvorschau">
      <div className="preview-toolbar">
        <button className="compile-button" onClick={onCompile}>
          <RefreshCw size={13} />
          Kompilieren<span>⌘ S</span>
        </button>
        <div className="preview-tools">
          <span className="page-count">
            01 <span>von 01</span>
          </span>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="zoom-button">
                {zoom === "fit" ? "Einpassen" : `${zoom} %`}
                <ChevronDown size={12} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onSelect={() => setZoom("fit")}>Einpassen</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setZoom("75")}>75 % (max.)</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setZoom("50")}>50 % (max.)</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <button
            className="icon-button"
            aria-label="Als PDF drucken"
            title="Drucken / Als PDF speichern"
            onClick={() => window.print()}
          >
            <Download size={15} />
          </button>
        </div>
      </div>
      <div className="preview-scroll" ref={container}>
        <div className="paper-wrapper" style={{ height: 1123 * scale, width: 794 * scale }}>
          <article className="academic-paper" style={{ transform: `scale(${scale})` }}>
            <h1 dangerouslySetInnerHTML={{ __html: document.title || "Unbenanntes Dokument" }} />
            <div className="paper-authors" dangerouslySetInnerHTML={{ __html: document.author }} />
            <div className="paper-date" dangerouslySetInnerHTML={{ __html: document.date }} />
            {document.abstract && (
              <div className="paper-abstract">
                <h4>Zusammenfassung</h4>
                <p dangerouslySetInnerHTML={{ __html: document.abstract }} />
                <div className="paper-keywords">
                  <strong>Schlüsselwörter:</strong> Künstliche Intelligenz · Wissenschaftliches
                  Schreiben · Produktivität
                </div>
              </div>
            )}
            <div className="paper-body" dangerouslySetInnerHTML={{ __html: document.body }} />
            <div className="paper-page">1</div>
          </article>
        </div>
      </div>
      <div className="preview-floating">
        <button aria-label="Vorschau neu laden" onClick={onCompile}>
          <RotateCw size={15} />
        </button>
        <span />
        <button onClick={onCheck}>
          <ScanLine size={14} />
          Layout-Check
        </button>
        <span />
        <button aria-label="Vorherige Seite" disabled>
          <ChevronLeft size={15} />
        </button>
        <button aria-label="Nächste Seite" disabled>
          <ChevronRight size={15} />
        </button>
      </div>
      <div className="preview-footer">
        <span>
          <Check size={11} />
          {dirty ? "Änderungen noch nicht kompiliert" : "Vorschau aktuell"}
        </span>
        <span>Browser-Vorschau · A4</span>
      </div>
    </section>
  );
}
