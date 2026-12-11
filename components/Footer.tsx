'use client';

import React from 'react';
import { ExternalLink, Github } from 'lucide-react';
import { KitCadLogo } from '@/components/KitCadLogo';
import {
  TransitionLink,
  useAppTransition,
} from '@/components/AppTransitionProvider';

export function Footer() {
  const { openGithubExplorer } = useAppTransition();

  return (
    <footer className="mx-auto w-full max-w-[1280px] px-4 pt-2 pb-12 sm:px-6 lg:px-8">
      {/* Gerahmte Hinweis-Box mit exaktem Wortlaut */}
      <div className="rounded-2xl border border-[var(--kc-border-strong)] bg-[var(--kc-surface-glass)] p-5 backdrop-blur-md">
        <p className="text-[12.5px] leading-relaxed text-[var(--kc-text-secondary)]">
          Unabhängigkeitshinweis: CADKit ist ein unabhängiges, nicht-kommerzielles
          Community-Projekt und steht in keiner geschäftlichen, technischen oder
          offiziellen Verbindung zur NORDX Studios eGbR oder dem Spiel ‚Rescue
          Operator‘. Es handelt sich ausdrücklich nicht um eine offizielle Anwendung
          des Anbieters. Alle genannten Fach- und Spielbegriffe dienen ausschließlich
          der sachlichen Beschreibung der Nutzungskompatibilität; sämtliche Marken-,
          Namens- und Urheberrechte liegen bei ihren jeweiligen Inhabern.
          Kartengrundlagen und Geodaten: © OpenStreetMap-Mitwirkende, lizenziert
          unter der Open Database License (ODbL 1.0,{' '}
          <a
            href="https://www.openstreetmap.org/copyright"
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-[var(--kc-border-strong)] underline-offset-2 transition-colors hover:text-[var(--kc-text-primary)]"
          >
            https://www.openstreetmap.org/copyright
          </a>
          ).
        </p>
      </div>

      {/* Ruhige Meta-Zeile */}
      <div className="mt-5 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2.5 text-[12.5px] text-[var(--kc-text-muted)]">
          <KitCadLogo size={14} />
          <span>CADKit · Unabhängiges Tool-Projekt</span>
        </div>

        <nav
          aria-label="Rechtliche Hinweise und Projektlinks"
          className="flex flex-wrap items-center gap-5 text-[12.5px] text-[var(--kc-text-secondary)]"
        >
          <TransitionLink
            href="/prinzipien"
            className="transition-colors hover:text-[var(--kc-text-primary)] focus-visible:outline-none focus-visible:underline"
          >
            Prinzipien
          </TransitionLink>
          <TransitionLink
            href="/impressum"
            className="transition-colors hover:text-[var(--kc-text-primary)] focus-visible:outline-none focus-visible:underline"
          >
            Impressum
          </TransitionLink>
          <TransitionLink
            href="/datenschutz"
            className="transition-colors hover:text-[var(--kc-text-primary)] focus-visible:outline-none focus-visible:underline"
          >
            Datenschutz
          </TransitionLink>
          <a
            href="https://www.openstreetmap.org/copyright"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 transition-colors hover:text-[var(--kc-text-primary)] focus-visible:outline-none focus-visible:underline"
          >
            <span>OSM-Lizenz</span>
            <ExternalLink className="h-3 w-3 opacity-70" strokeWidth={1.5} />
          </a>
          <button
            type="button"
            onClick={openGithubExplorer}
            className="inline-flex items-center gap-1.5 transition-colors hover:text-[var(--kc-text-primary)] focus-visible:outline-none focus-visible:underline cursor-pointer"
          >
            <Github className="h-3.5 w-3.5 opacity-80" strokeWidth={1.5} />
            <span>GitHub</span>
          </button>
        </nav>
      </div>
    </footer>
  );
}
