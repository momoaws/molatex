import { createFileRoute, ClientOnly } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
const Workspace = lazy(() => import("@/components/studio/Workspace"));
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "LaTeX AI Studio — Dein wissenschaftlicher Arbeitsbereich" },
      {
        name: "description",
        content:
          "Ein fokussierter LaTeX-Arbeitsbereich mit KI-Review, Literaturprüfung und einer klaren akademischen Vorschau.",
      },
      { property: "og:title", content: "LaTeX AI Studio — Gemeinsam weiterdenken" },
      {
        property: "og:description",
        content:
          "Schreibe, prüfe und verfeinere dein Paper in einem wissenschaftlichen Arbeitsbereich.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});
function Index() {
  return (
    <ClientOnly
      fallback={
        <div className="studio-loading-screen">
          LaTeX AI Studio<span>Arbeitsbereich wird vorbereitet …</span>
        </div>
      }
    >
      <Suspense
        fallback={
          <div className="studio-loading-screen">
            LaTeX AI Studio<span>Arbeitsbereich wird vorbereitet …</span>
          </div>
        }
      >
        <Workspace />
      </Suspense>
    </ClientOnly>
  );
}
