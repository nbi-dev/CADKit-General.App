import type { Metadata } from 'next';
import {
  ArrowLeft,
  ShieldCheck,
  Cookie,
  HardDrive,
  Map,
  Mail,
  Scale,
} from 'lucide-react';
import { TransitionLink } from '@/components/AppTransitionProvider';
import { Footer } from '@/components/Footer';

export const metadata: Metadata = {
  title: 'Datenschutz | CADKit',
  description:
    'Datenschutzerklärung für CADKit: Zero-Login, keine Tracking- oder Werbe-Cookies, lokale Browser-Speicherung und DSGVO-konforme Kontaktverarbeitung.',
};

export default function DatenschutzPage() {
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
                Datenschutzerklärung
              </h1>
              <p className="text-[12.5px] text-[var(--kc-text-secondary)]">
                Zero-Login, Zero-Tracking &amp; Informationen nach Art. 13 DSGVO
              </p>
            </div>
          </div>

          <TransitionLink
            href="/impressum"
            className="text-[12.5px] font-medium text-[var(--kc-accent-blue)] hover:underline whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            Zum Impressum →
          </TransitionLink>
        </div>

        <div className="space-y-5">
          {/* Quick Privacy Summary Tiles */}
          <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <div className="kc-panel p-4">
              <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--kc-text-primary)]">
                <ShieldCheck className="h-4 w-4 text-[var(--kc-status-ok)]" strokeWidth={1.6} />
                <span>Zero-Login</span>
              </div>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-[var(--kc-text-secondary)]">
                Kein Benutzerkonto, keine Registrierung, keine personenbezogenen
                Nutzerprofile.
              </p>
            </div>

            <div className="kc-panel p-4">
              <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--kc-text-primary)]">
                <Cookie className="h-4 w-4 text-[var(--kc-accent-blue)]" strokeWidth={1.6} />
                <span>Keine Tracking-Cookies</span>
              </div>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-[var(--kc-text-secondary)]">
                Keine Analyse-Skripte, keine Werbenetzwerke, keine Marketing-Cookies.
              </p>
            </div>

            <div className="kc-panel p-4">
              <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--kc-text-primary)]">
                <HardDrive className="h-4 w-4 text-[var(--kc-status-info)]" strokeWidth={1.6} />
                <span>Lokal im Browser</span>
              </div>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-[var(--kc-text-secondary)]">
                Einstellungen wie das Theme bleiben lokal im Browser-Speicher
                (<code className="font-mono-tabular">localStorage</code>).
              </p>
            </div>
          </section>

          {/* 1. Verantwortlicher */}
          <section className="kc-panel p-6 space-y-3">
            <h2 className="text-[15px] font-semibold text-[var(--kc-text-primary)]">
              1. Verantwortlicher im Sinne der DSGVO
            </h2>
            <div className="kc-tile p-4 text-[13.5px] leading-relaxed text-[var(--kc-text-secondary)]">
              <div className="font-semibold text-[var(--kc-text-primary)]">
                Noel Binder
              </div>
              <div>Nordwall 13, 59269 Beckum, Deutschland</div>
              <div className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1 font-mono-tabular text-[12.5px]">
                <span>
                  Support:{' '}
                  <a
                    href="mailto:support-ck@ik.me"
                    className="text-[var(--kc-accent-blue)] hover:underline"
                  >
                    support-ck@ik.me
                  </a>
                </span>
                <span>
                  Persönlich:{' '}
                  <a
                    href="mailto:nbi@ik.me"
                    className="text-[var(--kc-accent-blue)] hover:underline"
                  >
                    nbi@ik.me
                  </a>
                </span>
                <span>Telefon: 01590 6716841</span>
              </div>
            </div>
          </section>

          {/* 2. Lokale Verarbeitung & Cookies */}
          <section className="kc-panel p-6 space-y-3">
            <h2 className="text-[15px] font-semibold text-[var(--kc-text-primary)]">
              2. Zero-Login, Cookies &amp; lokale Speicherung (localStorage)
            </h2>
            <p className="text-[13.5px] leading-relaxed text-[var(--kc-text-secondary)]">
              Alle Berechnungen in <strong className="font-medium text-[var(--kc-text-primary)]">CADKit Map</strong> und{' '}
              <strong className="font-medium text-[var(--kc-text-primary)]">CADKit Calc</strong>{' '}
              (Polygon-Flächen, Unterhalts- und Insolvenzwerte, Schlauchreichweiten
              und Modulslots) erfolgen direkt lokal im Browser. Es findet keine
              Übertragung deiner Eingaben an Server von CADKit statt.
            </p>
            <p className="text-[13.5px] leading-relaxed text-[var(--kc-text-secondary)]">
              Es werden <strong className="font-medium text-[var(--kc-text-primary)]">keine Tracking- oder Werbe-Cookies</strong>{' '}
              eingesetzt. Lediglich die von dir gewählte Darstellungsoption (Dark Mode
              oder Light Mode) wird über den lokalen Browser-Speicher (
              <code className="font-mono-tabular text-[12.5px]">localStorage</code>,
              Schlüssel <code className="font-mono-tabular text-[12.5px]">cadkit-theme</code>)
              gesichert. Dieser Wert verlässt dein Gerät nicht und kann jederzeit über
              die Browser-Einstellungen gelöscht werden (§ 25 Abs. 2 Nr. 2 TDDDG).
            </p>
          </section>

          {/* 3. OpenStreetMap / CARTO Kartenkacheln */}
          <section className="kc-panel p-6 space-y-3">
            <div className="flex items-center gap-2 text-[15px] font-semibold text-[var(--kc-text-primary)]">
              <Map className="h-4 w-4 text-[var(--kc-accent-blue)]" strokeWidth={1.6} />
              <h2>3. Einbindung von CARTO- &amp; OpenStreetMap-Kartenkacheln</h2>
            </div>
            <p className="text-[13.5px] leading-relaxed text-[var(--kc-text-secondary)]">
              Zur Darstellung der Berliner Hintergrundkarte sowie des interaktiven
              Realbau-GIS (<strong className="font-medium text-[var(--kc-text-primary)]">CADKit Map</strong>)
              werden Kartenkacheln auf Basis von OpenStreetMap-Daten (ODbL 1.0) über CARTO
              Basemaps (<code className="font-mono-tabular text-[12px]">basemaps.cartocdn.com</code>)
              abgerufen. Orts-, Wachen- und Routenabfragen in CADKit Map erfolgen über
              serverseitige Schnittstellen an OpenStreetMap Nominatim, Overpass API und OSRM,
              ohne personenbezogene Nutzerprofile anzulegen. Rechtsgrundlage ist unser
              berechtigtes Interesse an einer sachgerechten Karten- und Planungsdarstellung
              (Art. 6 Abs. 1 lit. f DSGVO).
            </p>
          </section>

          {/* 4. Kontaktanfragen per E-Mail */}
          <section className="kc-panel p-6 space-y-3">
            <div className="flex items-center gap-2 text-[15px] font-semibold text-[var(--kc-text-primary)]">
              <Mail className="h-4 w-4 text-[var(--kc-status-ok)]" strokeWidth={1.6} />
              <h2>4. Verarbeitung von Kontaktanfragen per E-Mail</h2>
            </div>
            <p className="text-[13.5px] leading-relaxed text-[var(--kc-text-secondary)]">
              Wenn du uns per E-Mail an{' '}
              <a
                href="mailto:support-ck@ik.me"
                className="font-mono-tabular text-[var(--kc-accent-blue)] hover:underline"
              >
                support-ck@ik.me
              </a>{' '}
              oder{' '}
              <a
                href="mailto:nbi@ik.me"
                className="font-mono-tabular text-[var(--kc-accent-blue)] hover:underline"
              >
                nbi@ik.me
              </a>{' '}
              kontaktierst, werden deine angegebenen Daten (E-Mail-Adresse, Inhalt der
              Nachricht sowie ggf. Name) ausschließlich zur Bearbeitung deiner Anfrage
              und für etwaige Rückfragen verarbeitet.
            </p>
            <p className="text-[13.5px] leading-relaxed text-[var(--kc-text-secondary)]">
              Die Verarbeitung erfolgt gemäß Art. 6 Abs. 1 lit. b DSGVO (soweit die
              Anfrage auf die Nutzung oder Fehlerbehebung bezogen ist) bzw. Art. 6
              Abs. 1 lit. f DSGVO (berechtigtes Interesse an der Beantwortung von
              Community-Anfragen). Eine Weitergabe an Dritte findet nicht statt. Die
              Daten werden gelöscht, sobald sie für die Bearbeitung der Anfrage nicht
              mehr erforderlich sind und keine gesetzlichen Aufbewahrungspflichten
              entgegenstehen.
            </p>
          </section>

          {/* 5. Betroffenenrechte */}
          <section className="kc-panel p-6 space-y-3">
            <div className="flex items-center gap-2 text-[15px] font-semibold text-[var(--kc-text-primary)]">
              <Scale className="h-4 w-4 text-[var(--kc-text-secondary)]" strokeWidth={1.6} />
              <h2>5. Deine Rechte nach der DSGVO</h2>
            </div>
            <p className="text-[13.5px] leading-relaxed text-[var(--kc-text-secondary)]">
              Du hast jederzeit das Recht auf Auskunft über die zu deiner Person
              gespeicherten Daten (Art. 15 DSGVO), auf Berichtigung (Art. 16 DSGVO),
              Löschung (Art. 17 DSGVO), Einschränkung der Verarbeitung (Art. 18 DSGVO),
              Datenübertragbarkeit (Art. 20 DSGVO) sowie das Recht auf Widerspruch
              gegen die Verarbeitung (Art. 21 DSGVO). Zudem steht dir ein
              Beschwerderecht bei einer Datenschutz-Aufsichtsbehörde zu (Art. 77 DSGVO).
            </p>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
