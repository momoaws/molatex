export const starterFiles: Record<string, string> = {
  "main.tex": String.raw`\documentclass[11pt,a4paper]{article}
\usepackage[utf8]{inputenc}
\usepackage[T1]{fontenc}
\usepackage[ngerman]{babel}
\usepackage{amsmath,graphicx}
\usepackage{natbib}
\usepackage[margin=2.5cm]{geometry}

\title{KI-gestütztes Schreiben und die\ Produktivität von Studierenden}
\author{Anna Weber \and Lukas Fischer}
\date{20. Dezember 2026}

\begin{document}
\maketitle

\begin{abstract}
Künstliche Intelligenz verändert das akademische Schreiben.
Diese Arbeit untersucht, wie KI-gestützte Schreibwerkzeuge
 die Produktivität von Studierenden beeinflussen. Im Fokus
stehen Schreibqualität, kognitive Entlastung und akademische
Integrität. Unsere Ergebnisse zeigen: Der reflektierte Einsatz
von KI kann Schreibprozesse unterstützen, ersetzt jedoch
nicht das eigenständige wissenschaftliche Denken.
\end{abstract}

\section{Einleitung}
Wissenschaftliches Schreiben ist ein wesentlicher Bestandteil
der universitären Ausbildung. Es verlangt nicht nur fachliche
Kenntnisse, sondern auch die Fähigkeit, komplexe Gedanken
klar und nachvollziehbar zu formulieren.

KI-gestützte Werkzeuge bieten neue Möglichkeiten: Sie helfen
bei der Strukturierung von Argumenten, der sprachlichen
Überarbeitung und dem Umgang mit Schreibblockaden.
Dabei ist eine kritische Auseinandersetzung mit ihren Grenzen
unerlässlich \cite{einstein1905}.

\input{chapters/methodik.tex}

\section{Ergebnisse und Diskussion}
Die Produktivität wird als Verhältnis zwischen der Qualität
des Textes und der investierten Zeit operationalisiert:
\begin{equation}
P = \frac{Q_{\mathrm{Text}}}{t_{\mathrm{Schreiben}}}
\end{equation}
Die Ergebnisse deuten auf eine Verbesserung der Effizienz hin.
Eine weiterführende Studie wird diskutiert
\cite{fake_hallucination2026}.

\section{Fazit}
KI sollte als unterstützendes Werkzeug verstanden werden.
Transparenz, Quellenprüfung und eigenständige Reflexion
bleiben die Grundlage guter wissenschaftlicher Praxis.

\bibliographystyle{plainnat}
\bibliography{references}
\end{document}`,
  "chapters/methodik.tex": String.raw`\section{Methodik}
Für die Untersuchung wurde ein Mixed-Methods-Ansatz gewählt.
Insgesamt 120 Studierende nahmen an einer kontrollierten
Schreibaufgabe teil. Die Experimentalgruppe nutzte ein
KI-gestütztes Werkzeug, die Kontrollgruppe schrieb ohne KI.

\subsection{Studiendesign}
Die Teilnehmenden wurden zufällig den beiden Gruppen
zugeteilt. Schreibzeit und Textqualität wurden unabhängig
voneinander erhoben. Zwei Gutachter bewerteten die Texte
anhand eines standardisierten Kriterienkatalogs.

\subsection{Auswertung}
Die Auswertung kombiniert deskriptive Statistiken mit
qualitativen Interviews zur wahrgenommenen Entlastung.`,
  "references.bib": `@article{einstein1905,
  author = {Einstein, Albert},
  title = {Zur Elektrodynamik bewegter Körper},
  journal = {Annalen der Physik},
  year = {1905},
  volume = {322},
  pages = {891--921},
  doi = {10.1002/andp.19053221004}
}`,
};
export const introductionOriginal =
  "Wissenschaftliches Schreiben ist ein wesentlicher Bestandteil\nder universitären Ausbildung. Es verlangt nicht nur fachliche\nKenntnisse, sondern auch die Fähigkeit, komplexe Gedanken\nklar und nachvollziehbar zu formulieren.";
export const introductionImproved =
  "Wissenschaftliches Schreiben ist ein zentraler Bestandteil\nder universitären Ausbildung und ein Prozess der Wissensbildung.\nEs verbindet fachliche Expertise mit der Fähigkeit, komplexe\nGedanken präzise, strukturiert und nachvollziehbar zu formulieren.\nDiese Arbeit untersucht, inwiefern KI-gestützte Werkzeuge diesen\nProzess unterstützen und welche Grenzen dabei zu beachten sind.";
