import { useEffect, useState } from "react";
import {
  Check,
  ChevronDown,
  Download,
  KeyRound,
  LoaderCircle,
  Search,
  ShieldAlert,
  ShieldCheck,
  ExternalLink,
  FilePlus2,
  BookOpen,
  Info,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogHeader,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { fetchModels } from "@/services/gemini";
import { scanCitations, verifyDoi } from "@/services/citations";
import type { CompiledDocument } from "@/services/compiler";
export function StudioDialogs(p: {
  dialog: string | null;
  onClose: () => void;
  files: Record<string, string>;
  document: CompiledDocument;
  apiKey: string;
  model: string;
  onConfig: (key: string, model: string) => void;
  onNewFile: (name: string) => void;
  onExport: () => void;
  onConference: (format: string) => void;
  onLiterature: (q: string) => void;
  onRepair: (issues: string[]) => void;
}) {
  const [key, setKey] = useState(p.apiKey);
  const [model, setModel] = useState(p.model);
  const [models, setModels] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [verified, setVerified] = useState<Record<string, string>>({});
  const [format, setFormat] = useState("IEEE");
  const [consent, setConsent] = useState(false);
  useEffect(() => {
    if (p.dialog === "settings") {
      setKey(p.apiKey);
      setModel(p.model);
      setConsent(Boolean(p.apiKey));
      setError("");
    }
  }, [p.dialog, p.apiKey, p.model]);
  const loadModels = async () => {
    setLoading(true);
    setError("");
    try {
      const available = await fetchModels(key);
      setModels(available);
      if (!model && available[0]) setModel(available[0]);
      if (!available.length)
        setError("Keine unterstützten Modelle gefunden. Eigene Modell-ID eingeben.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Verbindung fehlgeschlagen.");
    } finally {
      setLoading(false);
    }
  };
  const citations = scanCitations(p.files);
  const missing = citations.filter((c) => c.missing);
  const titles: Record<string, string> = {
    settings: "KI & Datenschutz",
    share: "Dein Paper. Dein Projekt.",
    export: "Projekt exportieren",
    newfile: "Neue Datei",
    firewall: "Zitations-Firewall",
    conference: "Konferenz-Konverter",
    layout: "Layout-Check",
  };
  const descriptions: Record<string, string> = {
    settings:
      "Verbinde deinen eigenen Gemini-Schlüssel. Du behältst die Kontrolle über den Kontext.",
    share: "Nimm alle Quellen und Review-Notizen mit — ohne Lock-in.",
    export: "Alle LaTeX-Dateien, Literatur und Review-Notizen als portables ZIP.",
    newfile: "Füge deinem wissenschaftlichen Projekt eine Quelldatei hinzu.",
    firewall: "Deterministische Quellenprüfung über alle LaTeX-Dateien.",
    conference:
      "Lass eine neue Präambel vorschlagen und prüfe die Änderungen, bevor du sie übernimmst.",
    layout:
      "Statische Prüfung des Quelltexts und der Browser-Vorschau. Keine vollständige TeX-Diagnose.",
  };
  return (
    <Dialog
      open={Boolean(p.dialog)}
      onOpenChange={(open) => {
        if (!open) p.onClose();
      }}
    >
      <DialogContent className="studio-dialog">
        <DialogHeader>
          <div className="dialog-symbol">
            {p.dialog === "settings" ? (
              <KeyRound size={22} />
            ) : p.dialog === "firewall" ? (
              <ShieldCheck size={22} />
            ) : p.dialog === "conference" ? (
              <BookOpen size={22} />
            ) : p.dialog === "newfile" ? (
              <FilePlus2 size={22} />
            ) : (
              <Download size={22} />
            )}
          </div>
          <DialogTitle>{titles[p.dialog ?? ""] ?? "LaTeX AI Studio"}</DialogTitle>
          <DialogDescription>{descriptions[p.dialog ?? ""] ?? ""}</DialogDescription>
        </DialogHeader>
        {p.dialog === "settings" && (
          <>
            <label className="form-label">
              Gemini API-Schlüssel
              <input
                className="field"
                type="password"
                autoComplete="off"
                aria-label="Gemini API-Schlüssel"
                value={key}
                onChange={(e) => setKey(e.target.value)}
                placeholder="Eigenen API-Schlüssel eingeben"
              />
            </label>
            <div className="model-label">
              <span className="form-label">Modell</span>
              <button
                className="text-button"
                disabled={!key || loading}
                onClick={() => void loadModels()}
              >
                {loading ? (
                  <LoaderCircle className="animate-spin" size={12} />
                ) : (
                  <Search size={12} />
                )}
                Modelle laden
              </button>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="model-select">
                  {model || "Verfügbare Modelle abrufen"}
                  <ChevronDown size={14} />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="max-h-64 w-80">
                {models.length ? (
                  models.map((m) => (
                    <DropdownMenuItem key={m} onSelect={() => setModel(m)}>
                      {m}
                    </DropdownMenuItem>
                  ))
                ) : (
                  <DropdownMenuItem disabled>Zuerst Modelle laden</DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
            <label className="form-label">
              Eigene Modell-ID (optional)
              <input
                className="field"
                aria-label="Eigene Modell-ID"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="Modell-ID aus deinem Google-Konto"
              />
            </label>
            <div className="privacy-note">
              <ShieldCheck size={17} />
              <div>
                <strong>BYOK · Schlüssel nur in dieser Sitzung</strong>
                <p>
                  Der Schlüssel wird nicht im Browser gespeichert. Nur aktivierte Kontextdateien,
                  Gesprächsnachrichten und ausdrücklich angehängte Bilder werden beim Senden an
                  Google Gemini übertragen.
                </p>
                <p>
                  EU-Verarbeitung und Zero-Data-Retention sind nicht verifiziert und werden hier
                  nicht zugesichert.
                </p>
                <a href="https://ai.google.dev/gemini-api/terms" target="_blank" rel="noreferrer">
                  Google Gemini Nutzungsbedingungen
                  <ExternalLink size={11} />
                </a>
              </div>
            </div>
            <label className="consent-label">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
              />
              Ich möchte den ausgewählten Kontext bei KI-Anfragen an Google Gemini senden.
            </label>
            {error && <p className="error-text">{error}</p>}
            <div className="dialog-actions">
              <button
                className="secondary-button"
                onClick={() => {
                  p.onConfig("", "");
                  p.onClose();
                }}
              >
                Verbindung entfernen
              </button>
              <button
                className="primary-button"
                disabled={!key.trim() || !model.trim() || !consent}
                onClick={() => {
                  p.onConfig(key.trim(), model.trim());
                  p.onClose();
                }}
              >
                <Check size={14} />
                Verbindung nutzen
              </button>
            </div>
          </>
        )}
        {(p.dialog === "share" || p.dialog === "export") && (
          <>
            <div className="export-summary">
              <FilePlus2 size={23} />
              <div>
                <strong>Vollständiges Projekt</strong>
                <p>{Object.keys(p.files).length} Quelldateien + review_notes.md</p>
              </div>
              <span className="zip-badge">.ZIP</span>
            </div>
            <div className="privacy-note">
              <Info size={16} />
              <div>
                <strong>Ein Arbeitsbereich, kein Cloud-Konto</strong>
                <p>
                  Dein Paper bleibt in dieser Sitzung. Exportiere es vor dem Schließen.
                  Zusammenarbeit per Link und dauerhafte Speicherung sind in dieser Version nicht
                  enthalten.
                </p>
              </div>
            </div>
            <button className="primary-button full-width" onClick={p.onExport}>
              <Download size={15} />
              ZIP herunterladen
            </button>
            <button className="secondary-button full-width" onClick={() => window.print()}>
              Vorschau drucken / als PDF speichern
            </button>
          </>
        )}
        {p.dialog === "newfile" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (name.trim()) {
                p.onNewFile(name.trim());
                setName("");
              }
            }}
          >
            <label className="form-label">
              Dateiname
              <input
                className="field"
                autoFocus
                aria-label="Neuer Dateiname"
                placeholder="chapters/diskussion.tex"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <p className="field-hint">Unterstützt .tex und .bib. Ordner mit / anlegen.</p>
            <button className="primary-button full-width" disabled={!name.trim()}>
              <FilePlus2 size={14} />
              Datei erstellen
            </button>
          </form>
        )}
        {p.dialog === "firewall" && (
          <>
            <div className="firewall-summary">
              <span className="verified-tag">
                <Check size={12} />
                {citations.length - missing.length} in .bib
              </span>
              <span className={missing.length ? "warning-tag" : "verified-tag"}>
                <ShieldAlert size={12} />
                {missing.length} fehlend
              </span>
            </div>
            <div className="citation-list">
              {citations.map((c, i) => (
                <div className="citation-row" key={`${c.key}-${i}`}>
                  <div className="citation-key">
                    {c.missing ? (
                      <ShieldAlert size={16} className="removed" />
                    ) : (
                      <ShieldCheck size={16} className="added" />
                    )}
                    <strong>{c.key}</strong>
                  </div>
                  <span className="citation-location">{c.file}</span>
                  {c.missing ? (
                    <>
                      <span className="missing-label">Halluzination / Fehlt in .bib</span>
                      <button className="secondary-button" onClick={() => p.onLiterature(c.key)}>
                        <Search size={12} />
                        Crossref suchen
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="bib-label">
                        In .bib vorhanden · {verified[c.key] ?? "DOI nicht live geprüft"}
                      </span>
                      {c.doi && (
                        <button
                          className="text-button"
                          disabled={verified[c.key] === "Prüfung läuft …"}
                          onClick={() => {
                            setVerified((prev) => ({ ...prev, [c.key]: "Prüfung läuft …" }));
                            void verifyDoi(c.doi)
                              .then((ok) =>
                                setVerified((prev) => ({
                                  ...prev,
                                  [c.key]: ok ? "DOI verifiziert" : "DOI nicht gefunden",
                                })),
                              )
                              .catch(() =>
                                setVerified((prev) => ({
                                  ...prev,
                                  [c.key]: "Crossref nicht erreichbar",
                                })),
                              );
                          }}
                        >
                          <ExternalLink size={12} />
                          DOI live prüfen
                        </button>
                      )}
                    </>
                  )}
                </div>
              ))}
              {!citations.length && <p>Keine Zitationen im Projekt gefunden.</p>}
            </div>
            <p className="field-hint">
              Ein vorhandener DOI bestätigt nicht, dass die Quelle deine Aussage belegt.
            </p>
          </>
        )}
        {p.dialog === "conference" && (
          <>
            <div className="conference-grid">
              {["IEEE", "NeurIPS", "Springer LNCS", "APA"].map((f) => (
                <button
                  key={f}
                  className={format === f ? "conference-option active" : "conference-option"}
                  onClick={() => setFormat(f)}
                >
                  <BookOpen size={20} />
                  <strong>{f}</strong>
                  <span>
                    {f === "IEEE"
                      ? "Technik & Informatik"
                      : f === "NeurIPS"
                        ? "Machine Learning"
                        : f === "APA"
                          ? "Psychologie & Sozialforschung"
                          : "Computer Science"}
                  </span>
                </button>
              ))}
            </div>
            <p className="field-hint">
              Die KI erstellt einen überprüfbaren Vorschlag. Benötigte Klassen und Pakete müssen in
              deiner TeX-Umgebung verfügbar sein.
            </p>
            <button className="primary-button full-width" onClick={() => p.onConference(format)}>
              Änderung vorschlagen
            </button>
          </>
        )}
        {p.dialog === "layout" && (
          <>
            <div className="layout-results">
              {p.document.warnings.length ? (
                p.document.warnings.map((warning, i) => (
                  <div key={i}>
                    <ShieldAlert size={16} />
                    {warning}
                  </div>
                ))
              ) : (
                <div className="layout-pass">
                  <Check size={18} />
                  <span>Keine statischen Layout-Probleme gefunden.</span>
                </div>
              )}
            </div>
            <div className="privacy-note">
              <Info size={16} />
              <p>
                Die Browser-Vorschau unterstützt Titel, Abschnitte, einfache Formeln und Zitate.
                Tabellen, TikZ, Bilder, komplexe Pakete und echte Seitenumbrüche benötigen einen
                vollständigen TeX-Compiler.
              </p>
            </div>
            {p.document.warnings.length > 0 && (
              <button className="primary-button" onClick={() => p.onRepair(p.document.warnings)}>
                Mit KI prüfen
              </button>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
