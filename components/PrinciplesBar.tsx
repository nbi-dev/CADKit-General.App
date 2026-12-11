import React from 'react';

const PRINCIPLES = [
  {
    num: '01',
    title: 'Kostenlos',
    description: 'Kein Abo, keine Paywall, dauerhaft frei.',
  },
  {
    num: '02',
    title: 'Werbefrei',
    description: 'Keine Banner, keine Pop-ups, keine Tracker.',
  },
  {
    num: '03',
    title: 'Zero-Login',
    description: 'Kein Konto nötig; Daten bleiben lokal im Browser.',
  },
  {
    num: '04',
    title: 'AGB- & API-konform',
    description: 'Rein externe Planung, kein Eingriff in den Spielclient.',
  },
  {
    num: '05',
    title: 'OpenStreetMap',
    description: 'Offene Geodaten unter ODbL 1.0.',
  },
] as const;

export function PrinciplesBar() {
  return (
    <section
      id="prinzipien"
      aria-labelledby="principles-heading"
      className="mx-auto max-w-[1280px] scroll-mt-24 px-4 pb-10 sm:px-6 lg:px-8"
    >
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h2
          id="principles-heading"
          className="text-[14px] font-semibold tracking-tight text-[var(--kc-text-primary)]"
        >
          Grundprinzipien
        </h2>
        <span className="text-[12px] text-[var(--kc-text-muted)]">
          Entwickelt für ruhiges Arbeiten auf dem Zweitmonitor
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {PRINCIPLES.map((item) => (
          <div
            key={item.num}
            className="kc-panel px-4 py-4 transition-colors duration-150 hover:border-[var(--kc-border-strong)]"
          >
            <div className="flex items-baseline gap-2">
              <span className="font-mono-tabular text-[12px] font-semibold text-[var(--kc-text-muted)]">
                {item.num}
              </span>
              <h3 className="text-[14px] font-semibold text-[var(--kc-text-primary)]">
                {item.title}
              </h3>
            </div>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-[var(--kc-text-secondary)]">
              {item.description}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
