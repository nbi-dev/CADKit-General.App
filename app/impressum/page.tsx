import type { Metadata } from 'next';
import {
  ArrowLeft,
  User,
  MapPin,
  Mail,
  Phone,
  Globe,
  ShieldAlert,
  ExternalLink,
} from 'lucide-react';
import { TransitionLink } from '@/components/AppTransitionProvider';
import { Footer } from '@/components/Footer';

export const metadata: Metadata = {
  title: 'Impressum | CADKit',
  description:
    'Impressum und Anbieterkennzeichnung für das unabhängige, nicht-kommerzielle Community-Projekt CADKit (Noel Binder).',
};

export default function ImpressumPage() {
  return (
    <>
      <main className="flex-1 mx-auto w-full max-w-[960px] px-4 py-8 sm:px-6 lg:px-8">
        {/* Top Back Navigation & Heading */}
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <TransitionLink
              href="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--kc-border-panel)] bg-[var(--kc-surface-glass)] px-3 py-1.5 text-[12.5px] font-medium text-[var(--kc-text-secondary)] transition-colors hover:text-[var(--kc-text-primary)] hover:border-[var(--kc-border-strong)] whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.6} />
              <span>Übersicht</span>
            </TransitionLink>
            <div>
              <h1 className="text-[22px] font-semibold tracking-tight text-[var(--kc-text-primary)]">
                Impressum
              </h1>
              <p className="text-[12.5px] text-[var(--kc-text-secondary)]">
                Angaben gemäß § 5 DDG &amp; Projektkennzeichnung
              </p>
            </div>
          </div>

          <TransitionLink
            href="/datenschutz"
            className="text-[12.5px] font-medium text-[var(--kc-accent-blue)] hover:underline whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            Zur Datenschutzerklärung →
          </TransitionLink>
        </div>

        {/* Main Content Grid */}
        <div className="space-y-5">
          {/* Operator & Contact Card */}
          <section className="kc-panel p-6 space-y-5">
            <div>
              <h2 className="text-[15px] font-semibold text-[var(--kc-text-primary)]">
                Betreiber &amp; Projektverantwortlicher
              </h2>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-[var(--kc-text-secondary)]">
                CADKit wird als privates, nicht-kommerzielles Community-Projekt von
                einer Einzelperson ohne Gewinnerzielungsabsicht betrieben.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="kc-tile p-4">
                <div className="flex items-center gap-2 text-[11px] font-medium tracking-[0.06em] text-[var(--kc-text-muted)]">
                  <User className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>VERANTWORTLICH</span>
                </div>
                <div className="mt-1.5 text-[15px] font-semibold text-[var(--kc-text-primary)]">
                  Noel Binder
                </div>
                <div className="mt-1 text-[12.5px] text-[var(--kc-text-secondary)]">
                  Einzelperson · Privates Community-Projekt
                </div>
              </div>

              <div className="kc-tile p-4">
                <div className="flex items-center gap-2 text-[11px] font-medium tracking-[0.06em] text-[var(--kc-text-muted)]">
                  <MapPin className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>ANSCHRIFT</span>
                </div>
                <div className="mt-1.5 text-[15px] font-semibold text-[var(--kc-text-primary)]">
                  Nordwall 13
                </div>
                <div className="mt-1 font-mono-tabular text-[12.5px] text-[var(--kc-text-secondary)]">
                  59269 Beckum · Deutschland
                </div>
              </div>

              <div className="kc-tile p-4">
                <div className="flex items-center gap-2 text-[11px] font-medium tracking-[0.06em] text-[var(--kc-text-muted)]">
                  <Mail className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>E-MAIL &amp; SUPPORT</span>
                </div>
                <div className="mt-1.5 space-y-1 text-[13.5px]">
                  <div>
                    <span className="text-[var(--kc-text-muted)]">Support: </span>
                    <a
                      href="mailto:support-ck@ik.me"
                      className="font-mono-tabular font-medium text-[var(--kc-text-primary)] hover:text-[var(--kc-accent-blue)] transition-colors"
                    >
                      support-ck@ik.me
                    </a>
                  </div>
                  <div>
                    <span className="text-[var(--kc-text-muted)]">Persönlich: </span>
                    <a
                      href="mailto:nbi@ik.me"
                      className="font-mono-tabular font-medium text-[var(--kc-text-primary)] hover:text-[var(--kc-accent-blue)] transition-colors"
                    >
                      nbi@ik.me
                    </a>
                  </div>
                </div>
              </div>

              <div className="kc-tile p-4">
                <div className="flex items-center gap-2 text-[11px] font-medium tracking-[0.06em] text-[var(--kc-text-muted)]">
                  <Phone className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>TELEFON &amp; WEBSITE</span>
                </div>
                <div className="mt-1.5 space-y-1 text-[13.5px]">
                  <div>
                    <a
                      href="tel:+4915906716841"
                      className="font-mono-tabular font-medium text-[var(--kc-text-primary)] hover:text-[var(--kc-accent-blue)] transition-colors"
                    >
                      01590 6716841
                    </a>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Globe className="h-3.5 w-3.5 text-[var(--kc-text-muted)] shrink-0" strokeWidth={1.5} />
                    <a
                      href="https://bn6qmdckirx.infomaniak.site"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-mono-tabular text-[12.5px] text-[var(--kc-accent-blue)] hover:underline truncate"
                    >
                      <span>bn6qmdckirx.infomaniak.site</span>
                      <ExternalLink className="h-3 w-3 shrink-0" strokeWidth={1.5} />
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Independence & Non-Commercial Notice */}
          <section className="kc-panel p-6 space-y-3">
            <div className="flex items-center gap-2 text-[15px] font-semibold text-[var(--kc-text-primary)]">
              <ShieldAlert className="h-4 w-4 text-[var(--kc-status-warn)]" strokeWidth={1.6} />
              <h2>Abgrenzung &amp; Nicht-Kommerzialität</h2>
            </div>
            <p className="text-[13.5px] leading-relaxed text-[var(--kc-text-secondary)]">
              CADKit ist ein rein privates, kostenfreies und werbefreies
              Community-Projekt ohne Gewinnerzielungsabsicht. Es besteht keinerlei
              geschäftliche, vertragliche, technische oder offizielle Verbindung zur{' '}
              <strong className="font-medium text-[var(--kc-text-primary)]">
                NORDX Studios eGbR
              </strong>{' '}
              oder zum Spiel{' '}
              <strong className="font-medium text-[var(--kc-text-primary)]">
                „Rescue Operator“
              </strong>
              . Es handelt sich ausdrücklich nicht um ein offizielles Produkt des
              Spiele-Anbieters.
            </p>
            <p className="text-[13.5px] leading-relaxed text-[var(--kc-text-secondary)]">
              Alle Werkzeuge dienen ausschließlich der externen Vorab-Planung und
              Berechnung außerhalb des Spielclients. Marken-, Namens- und
              Urheberrechte liegen bei ihren jeweiligen Inhabern.
            </p>
          </section>

          {/* Liability & Open Data */}
          <section className="kc-panel p-6 space-y-3">
            <h2 className="text-[15px] font-semibold text-[var(--kc-text-primary)]">
              Haftung für Inhalte &amp; Geodaten-Quellen
            </h2>
            <p className="text-[13.5px] leading-relaxed text-[var(--kc-text-secondary)]">
              Die Inhalte und Rechenmodelle dieser Web-Anwendung wurden mit größter
              Sorgfalt erstellt. Für die dauerhafte Richtigkeit, Vollständigkeit oder
              Übereinstimmung mit künftigen Spiel-Updates kann jedoch keine Gewähr
              übernommen werden.
            </p>
            <p className="text-[13.5px] leading-relaxed text-[var(--kc-text-secondary)]">
              Kartengrundlagen und Geodaten stammen aus{' '}
              <a
                href="https://www.openstreetmap.org/copyright"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[var(--kc-accent-blue)] hover:underline"
              >
                OpenStreetMap (© OpenStreetMap-Mitwirkende, ODbL 1.0)
              </a>{' '}
              mit Kartenkacheln von CARTO.
            </p>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
