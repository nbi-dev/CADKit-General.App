'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  PhoneCall,
  HeartPulse,
  Flame,
  Car,
  ShieldAlert,
  Copy,
  Check,
  RotateCcw,
  AlertTriangle,
  ClipboardCheck,
  MessageSquare,
  FileText,
} from 'lucide-react';
import { HoldToDeleteButton } from '@/components/HoldToDeleteButton';
import { cn } from '@/lib/utils';

type ScenarioId = 'general' | 'medical' | 'fire' | 'accident' | 'police';

interface ChatPhrase {
  id: string;
  tag: string;
  text: string;
}

interface RedFlagItem {
  trigger: string;
  action: string;
}

interface ScenarioConfig {
  id: ScenarioId;
  label: string;
  shortLabel: string;
  accentHex: string;
  Icon: React.ComponentType<{
    className?: string;
    strokeWidth?: number;
    style?: React.CSSProperties;
  }>;
  intro: string;
  phrases: ChatPhrase[];
  checklist: Array<{ id: string; label: string }>;
  redFlags: RedFlagItem[];
}

const SCENARIOS: ScenarioConfig[] = [
  {
    id: 'general',
    label: 'Einstieg / Allgemein',
    shortLabel: 'Einstieg',
    accentHex: '#2563EB',
    Icon: PhoneCall,
    intro: 'Standard-Ablauf für die Gesprächseröffnung, schnelle Ortssicherung und Einordnung der Lage.',
    phrases: [
      {
        id: 'gen-open',
        tag: 'Gesprächseröffnung',
        text: 'Notruf Feuerwehr und Rettungsdienst, wo genau ist der Notfallort?',
      },
      {
        id: 'gen-loc',
        tag: 'Ortsabfrage präzisieren',
        text: 'Nennen Sie mir bitte zuerst Ort, Straße, Hausnummer und falls bekannt Etage oder Gebäudeteil.',
      },
      {
        id: 'gen-what',
        tag: 'Lage erfassen',
        text: 'Was genau ist passiert und wie viele Personen sind aktuell betroffen?',
      },
      {
        id: 'gen-callback',
        tag: 'Rückruf & Sicherheit',
        text: 'Sind Sie selbst in Sicherheit? Bleiben Sie bitte kurz in der Leitung für mögliche Rückfragen.',
      },
      {
        id: 'gen-close',
        tag: 'Verabschiedung',
        text: 'Die Einsatzkräfte sind bereits alarmiert und auf dem Weg. Bitte weisen Sie die Fahrzeuge nach Möglichkeit ein.',
      },
    ],
    checklist: [
      { id: 'gen-c1', label: 'Genauen Einsatzort (Ort, Straße, Hausnummer, Objekt) gesichert' },
      { id: 'gen-c2', label: 'Art des Ereignisses (Medizin, Brand, TH, Polizei) geklärt' },
      { id: 'gen-c3', label: 'Anzahl betroffener oder verletzter Personen erfragt' },
      { id: 'gen-c4', label: 'Akute Lebensgefahr oder Eigengefährdung abgeklärt' },
      { id: 'gen-c5', label: 'Zufahrt, Klingelschild oder Einweiser abgestimmt' },
    ],
    redFlags: [
      {
        trigger: 'Gespräch droht abzubrechen oder Anrufer ist in Panik',
        action: 'Adresse sofort wiederholen lassen und verifizieren, bevor Detailfragen gestellt werden.',
      },
      {
        trigger: 'Mehrere Verletzte oder unklare Großlage',
        action: 'Frühzeitig Führungsdienst (ELW/OrgL) und zusätzliche Rettungsmittel vorplanen.',
      },
    ],
  },
  {
    id: 'medical',
    label: 'Medizin',
    shortLabel: 'Medizin',
    accentHex: '#F59E0B',
    Icon: HeartPulse,
    intro: 'Strukturierte Abfrage von Bewusstsein, Atmung und Leitsymptomen für RTW und NEF.',
    phrases: [
      {
        id: 'med-conscious',
        tag: 'Bewusstsein prüfen',
        text: 'Ist die Person wach und ansprechbar? Reagiert sie, wenn Sie sie laut ansprechen oder an der Schulter rütteln?',
      },
      {
        id: 'med-breathing',
        tag: 'Atmung prüfen',
        text: 'Atmet die Person normal und regelmäßig? Achten Sie bitte auf deutliche Brustkorbbewegungen.',
      },
      {
        id: 'med-symptoms',
        tag: 'Leitsymptom klären',
        text: 'Welche Beschwerden bestehen aktuell, zum Beispiel Brustschmerzen, Atemnot, starke Blutung oder Lähmungen?',
      },
      {
        id: 'med-cpr',
        tag: 'Anleitung Reanimation',
        text: 'Legen Sie die Person flach auf den Rücken und drücken Sie fest und schnell mittig auf den Brustkorb, etwa zweimal pro Sekunde.',
      },
      {
        id: 'med-stable',
        tag: 'Seitenlage & Betreuung',
        text: 'Drehen Sie die Person bei vorhandener normaler Atmung in die stabile Seitenlage und beobachten Sie die Atmung weiter.',
      },
    ],
    checklist: [
      { id: 'med-c1', label: 'Bewusstseinszustand (wach, eingetrübt, bewusstlos) geklärt' },
      { id: 'med-c2', label: 'Atmung (normal, Atemnot, Schnappatmung, keine Atmung) geprüft' },
      { id: 'med-c3', label: 'Ungefähres Alter und Hauptbeschwerden erfasst' },
      { id: 'med-c4', label: 'Starke Blutungen oder Verletzungsmechanismus abgefragt' },
      { id: 'med-c5', label: 'Erste-Hilfe-Anweisung gegeben und Zugang zum Haus geklärt' },
    ],
    redFlags: [
      {
        trigger: 'Bewusstlosigkeit oder fehlende/abnormale Atmung (Schnappatmung)',
        action: 'Sofort RTW + NEF (bzw. First Responder) alarmieren und Telefon-Reanimation anleiten.',
      },
      {
        trigger: 'Akute Brustschmerzen, starke Atemnot oder Schlaganfall-Anzeichen',
        action: 'Notarzt-Indikation (NEF + RTW) prüfen und Patienten nicht selbst laufen lassen.',
      },
    ],
  },
  {
    id: 'fire',
    label: 'Brand / Rauch',
    shortLabel: 'Brand',
    accentHex: '#EF4444',
    Icon: Flame,
    intro: 'Schnelle Einschätzung von Menschenleben in Gefahr, Brandausbreitung und Rauchgasen.',
    phrases: [
      {
        id: 'fire-what',
        tag: 'Brandobjekt & Ausmaß',
        text: 'Was genau brennt, sehen Sie offene Flammen oder starken Rauch und in welchem Stockwerk befindet sich der Brand?',
      },
      {
        id: 'fire-people',
        tag: 'Menschenleben in Gefahr',
        text: 'Befinden sich noch Personen in der Wohnung oder im Gebäude? Ist jemand eingeschlossen?',
      },
      {
        id: 'fire-staircase',
        tag: 'Rettungsweg prüfen',
        text: 'Ist das Treppenhaus bereits verraucht? Gehen Sie keinesfalls durch dichten Rauch.',
      },
      {
        id: 'fire-evac',
        tag: 'Anweisung Eigenabsicherung',
        text: 'Verlassen Sie sofort das Gebäude, schließen Sie alle Türen hinter sich und warnen Sie Nachbarn nur ohne eigene Gefahr.',
      },
      {
        id: 'fire-window',
        tag: 'Bei versperrtem Fluchtweg',
        text: 'Schließen Sie die Zimmertür, dichten Sie den Türspalt mit feuchten Tüchern ab und machen Sie sich am Fenster bemerkbar.',
      },
    ],
    checklist: [
      { id: 'fire-c1', label: 'Brandobjekt (Wohnung, Dachstuhl, Keller, PKW, Freifläche) bestimmt' },
      { id: 'fire-c2', label: 'Menschenleben in Gefahr oder vermisste Personen abgeklärt' },
      { id: 'fire-c3', label: 'Rauchentwicklung im Treppenhaus und Geschosszahl erfragt' },
      { id: 'fire-c4', label: 'Gefahrstoffe, Gasflaschen oder Ausbreitungsgefahr geprüft' },
      { id: 'fire-c5', label: 'Verhaltenshinweis (Türen schließen, Gebäude verlassen) erteilt' },
    ],
    redFlags: [
      {
        trigger: 'Personen im Gebäude oder Rauch im Treppenhaus',
        action: 'Sofort Menschenrettung priorisieren: Löschzug (HLF + DLK + ELW) sowie RTW/NEF mitalarmieren.',
      },
      {
        trigger: 'Kellerbrand, Dachstuhlbrand oder gemeldete Gefahrstoffe',
        action: 'Erhöhte Atemschutz- und Wasserversorgung berücksichtigen, frühzeitig Nachalarmierung prüfen.',
      },
    ],
  },
  {
    id: 'accident',
    label: 'Unfall / TH',
    shortLabel: 'Unfall / TH',
    accentHex: '#3B82F6',
    Icon: Car,
    intro: 'Abfrage für Verkehrsunfälle und technische Hilfeleistungen mit Fokus auf eingeklemmte Personen.',
    phrases: [
      {
        id: 'acc-loc',
        tag: 'Unfallort & Fahrtrichtung',
        text: 'Auf welcher Straße, Autobahn oder Kreuzung ist der Unfall passiert und in welcher Fahrtrichtung?',
      },
      {
        id: 'acc-trapped',
        tag: 'Eingeklemmte Personen',
        text: 'Sind Personen im Fahrzeug eingeklemmt oder eingeschlossen und können sie das Fahrzeug selbstständig verlassen?',
      },
      {
        id: 'acc-vehicles',
        tag: 'Beteiligte Fahrzeuge',
        text: 'Wie viele Fahrzeuge sind beteiligt, handelt es sich um PKW, LKW, Busse oder Zweiräder?',
      },
      {
        id: 'acc-hazards',
        tag: 'Gefahren an der Unfallstelle',
        text: 'Treten Betriebsstoffe aus, raucht ein Fahrzeug oder gibt es eine Gefahrgut-Kennzeichnung?',
      },
      {
        id: 'acc-safety',
        tag: 'Absicherung anweisen',
        text: 'Ziehen Sie bitte eine Warnweste an, schalten Sie die Warnblinkanlage ein und sichern Sie die Unfallstelle ab.',
      },
    ],
    checklist: [
      { id: 'acc-c1', label: 'Exakte Position inkl. Fahrtrichtung, Anschlussstelle oder Kilometer erfasst' },
      { id: 'acc-c2', label: 'Anzahl beteiligter Fahrzeuge und Verletzter geklärt' },
      { id: 'acc-c3', label: 'Eingeklemmte oder eingeschlossene Personen eindeutig abgefragt' },
      { id: 'acc-c4', label: 'Auslaufende Betriebsstoffe, Brandgefahr oder Gefahrgut geprüft' },
      { id: 'acc-c5', label: 'Eigensicherung (Warnweste, Rettungsgasse) kommuniziert' },
    ],
    redFlags: [
      {
        trigger: 'Person eingeklemmt, Fahrzeug auf dem Dach oder LKW/Bus beteiligt',
        action: 'Technische Rettung (HLF mit Rettungssatz / RW) plus RTW, NEF und Polizei sofort entsenden.',
      },
      {
        trigger: 'Rauchentwicklung am Fahrzeug oder orange Warntafel (Gefahrgut)',
        action: 'Mindestabstand anweisen, Brandschutz und ggf. GW-G / Gefahrgutkomponente ergänzen.',
      },
    ],
  },
  {
    id: 'police',
    label: 'Polizei / Gefahr',
    shortLabel: 'Polizei',
    accentHex: '#2563EB',
    Icon: ShieldAlert,
    intro: 'Ruhige Lagesicherung bei Gefahrenlagen, Gewalt, Bedrohung oder Verkehrsstörungen.',
    phrases: [
      {
        id: 'pol-safe',
        tag: 'Sicherheit des Anrufers',
        text: 'Sind Sie aktuell an einem sicheren Ort? Bringen Sie sich bitte zuerst aus der unmittelbaren Gefahrenzone.',
      },
      {
        id: 'pol-suspect',
        tag: 'Täterstatus klären',
        text: 'Ist die beteiligte Person noch vor Ort oder geflüchtet? In welche Richtung entfernt sie sich?',
      },
      {
        id: 'pol-weapons',
        tag: 'Gefährliche Gegenstände',
        text: 'Haben Sie Waffen oder gefährliche Gegenstände gesehen und sind Personen verletzt?',
      },
      {
        id: 'pol-desc',
        tag: 'Personen- oder Fahrzeugbeschreibung',
        text: 'Können Sie Kleidung, Aussehen oder ein Kennzeichen nennen, ohne sich selbst in Gefahr zu bringen?',
      },
      {
        id: 'pol-close',
        tag: 'Abschluss & Abstand',
        text: 'Streifenwagen sind auf dem Weg. Halten Sie bitte sicheren Abstand und greifen Sie nicht selbst ein.',
      },
    ],
    checklist: [
      { id: 'pol-c1', label: 'Genauer Einsatzort und aktuelle Sicherheit des Anrufers geklärt' },
      { id: 'pol-c2', label: 'Geklärt, ob Täter noch vor Ort oder auf der Flucht ist' },
      { id: 'pol-c3', label: 'Waffen, Bedrohungslage oder verletzte Personen abgefragt' },
      { id: 'pol-c4', label: 'Kurze Beschreibung (Person, Fahrzeug, Fluchtrichtung) notiert' },
      { id: 'pol-c5', label: 'Klaren Hinweis zur Eigensicherung gegeben' },
    ],
    redFlags: [
      {
        trigger: 'Täter noch vor Ort, aktive Gewalt oder Waffen sichtbar',
        action: 'Mehrere Funkstreifenwagen priorisiert entsenden. Rettungsdienst nur in gesicherten Bereitstellungsraum.',
      },
      {
        trigger: 'Anrufer kann nicht frei sprechen',
        action: 'Kurze Ja/Nein-Fragen nutzen, Adresse ruhig bestätigen und Eigensicherung in den Vordergrund stellen.',
      },
    ],
  },
];

interface EmergencyCallToolProps {
  embedded?: boolean;
}

export function EmergencyCallTool({ embedded = false }: EmergencyCallToolProps) {
  const [activeScenarioId, setActiveScenarioId] = useState<ScenarioId>('general');
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Local in-memory notepad
  const [noteLocation, setNoteLocation] = useState('');
  const [noteReport, setNoteReport] = useState('');
  const [noteKeyword, setNoteKeyword] = useState('');

  const scenario =
    SCENARIOS.find((s) => s.id === activeScenarioId) ?? SCENARIOS[0];

  const handleToggleCheck = (id: string) => {
    setCheckedItems((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopyPhrase = async (phrase: ChatPhrase) => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(phrase.text);
      }
      setCopiedId(phrase.id);
      window.setTimeout(() => {
        setCopiedId((current) => (current === phrase.id ? null : current));
      }, 1500);
    } catch {
      setCopiedId(phrase.id);
      window.setTimeout(() => {
        setCopiedId((current) => (current === phrase.id ? null : current));
      }, 1500);
    }
  };

  const handleResetCall = () => {
    setCheckedItems({});
    setNoteLocation('');
    setNoteReport('');
    setNoteKeyword('');
    setCopiedId(null);
  };

  const completedInScenario = scenario.checklist.filter(
    (c) => checkedItems[c.id]
  ).length;
  const totalCheckedAll = Object.values(checkedItems).filter(Boolean).length;
  const hasNotes =
    noteLocation.trim().length > 0 ||
    noteReport.trim().length > 0 ||
    noteKeyword.trim().length > 0;

  return (
    <div
      className={cn(
        'mx-auto w-full space-y-6',
        embedded ? 'max-w-4xl px-4 py-6 sm:px-8 sm:py-8' : 'max-w-5xl px-4 py-8 sm:px-6 lg:px-8 sm:py-10'
      )}
    >
      {/* Top Header + Neuer Anruf Reset */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] px-3 py-1 text-[11.5px] font-medium text-[var(--kc-text-secondary)]">
            <PhoneCall className="h-3.5 w-3.5 text-[var(--kc-status-warn)]" strokeWidth={1.8} />
            <span>Leitstellen-Assistent · Sprache &amp; Chat</span>
          </div>
          <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-tight text-[var(--kc-text-primary)]">
            Notrufabfrage &amp; Leitstellengespräch
          </h1>
          <p className="max-w-2xl text-[14px] leading-relaxed text-[var(--kc-text-secondary)]">
            Szenario wählen, Textbausteine per Klick in das Chat-Fenster kopieren,
            Abfragepunkte abhaken und Red Flags direkt im Blick behalten.
          </p>
        </div>

        <HoldToDeleteButton
          onConfirm={handleResetCall}
          data-testid="notruf-reset-btn"
          className="inline-flex shrink-0 items-center justify-center gap-2 self-start rounded-xl border border-[var(--kc-border-strong)] bg-[var(--kc-surface-tile)] px-4 py-2.5 text-[13px] font-semibold text-[var(--kc-text-primary)] transition-colors hover:border-[var(--kc-status-danger-border)] hover:bg-[var(--kc-status-danger-bg)] hover:text-[var(--kc-status-danger)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          <RotateCcw className="h-3.5 w-3.5" strokeWidth={2} />
          <span>Neuer Anruf</span>
          {(totalCheckedAll > 0 || hasNotes) && (
            <span className="rounded-md bg-[var(--kc-bg-canvas)]/70 px-1.5 py-0.5 font-mono-tabular text-[10.5px] text-[var(--kc-text-muted)]">
              Reset
            </span>
          )}
        </HoldToDeleteButton>
      </div>

      {/* Fast Scenario Tabs */}
      <div
        role="tablist"
        aria-label="Notruf-Szenarien"
        className="flex flex-wrap gap-2 rounded-2xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-segmented)] p-1.5"
      >
        {SCENARIOS.map((item) => {
          const isActive = item.id === activeScenarioId;
          const Icon = item.Icon;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveScenarioId(item.id)}
              className={cn(
                'inline-flex flex-1 min-w-[132px] items-center justify-center gap-2 rounded-xl px-3 py-2 text-[12.5px] font-medium transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
                isActive
                  ? 'bg-[var(--kc-tab-active-bg)] text-[var(--kc-tab-active-text)] shadow-xs font-semibold'
                  : 'text-[var(--kc-text-secondary)] hover:bg-[var(--kc-surface-muted)] hover:text-[var(--kc-text-primary)]'
              )}
            >
              <Icon
                className="h-3.5 w-3.5 shrink-0"
                strokeWidth={1.85}
                style={!isActive ? { color: item.accentHex } : undefined}
              />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Compact In-Memory Quick Notepad */}
      <section
        aria-label="Schnell-Notizblock"
        className="kc-panel p-4 sm:p-5 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-[var(--kc-text-muted)]">
            <FileText className="h-3.5 w-3.5 text-[var(--kc-accent-blue)]" strokeWidth={1.8} />
            <span>Schnell-Notizblock (nur im Arbeitsspeicher)</span>
          </div>
          {hasNotes && (
            <span className="text-[11px] font-medium text-[var(--kc-status-ok)]">
              Notiz aktiv
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label
              htmlFor="notruf-note-location"
              className="block text-[11.5px] font-medium text-[var(--kc-text-secondary)] mb-1"
            >
              Ort / Adresse
            </label>
            <input
              id="notruf-note-location"
              type="text"
              value={noteLocation}
              onChange={(e) => setNoteLocation(e.target.value)}
              placeholder="z. B. Hauptstr. 14, 2. OG"
              className="w-full rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-input)] px-3 py-2 text-[13.5px] text-[var(--kc-text-primary)] placeholder:text-[var(--kc-text-muted)] focus:border-[var(--kc-accent-blue)] focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="notruf-note-report"
              className="block text-[11.5px] font-medium text-[var(--kc-text-secondary)] mb-1"
            >
              Meldebild / Personen
            </label>
            <input
              id="notruf-note-report"
              type="text"
              value={noteReport}
              onChange={(e) => setNoteReport(e.target.value)}
              placeholder="z. B. 1 Person bewusstlos"
              className="w-full rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-input)] px-3 py-2 text-[13.5px] text-[var(--kc-text-primary)] placeholder:text-[var(--kc-text-muted)] focus:border-[var(--kc-accent-blue)] focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="notruf-note-keyword"
              className="block text-[11.5px] font-medium text-[var(--kc-text-secondary)] mb-1"
            >
              Einsatzstichwort
            </label>
            <input
              id="notruf-note-keyword"
              type="text"
              value={noteKeyword}
              onChange={(e) => setNoteKeyword(e.target.value)}
              placeholder="z. B. RD 2 / B 3 / THL 2"
              className="w-full rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-input)] px-3 py-2 font-mono-tabular text-[13.5px] text-[var(--kc-text-primary)] placeholder:text-[var(--kc-text-muted)] focus:border-[var(--kc-accent-blue)] focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Active Scenario Workspace */}
      <AnimatePresence mode="wait">
        <motion.div
          key={scenario.id}
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.16 }}
          className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start"
        >
          {/* Left 7 cols: Copyable Speech & Chat Phrases */}
          <section
            aria-label="Gesprächs- und Chat-Bausteine"
            className="lg:col-span-7 kc-panel p-5 space-y-4"
          >
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-[var(--kc-text-muted)]">
                <MessageSquare
                  className="h-3.5 w-3.5"
                  style={{ color: scenario.accentHex }}
                  strokeWidth={1.8}
                />
                <span>Gesprächs- &amp; Chat-Bausteine ({scenario.label})</span>
              </div>
              <p className="text-[13px] text-[var(--kc-text-secondary)]">
                {scenario.intro}
              </p>
            </div>

            <div className="space-y-2.5">
              {scenario.phrases.map((phrase) => {
                const isCopied = copiedId === phrase.id;
                return (
                  <div
                    key={phrase.id}
                    className="rounded-xl border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] p-3.5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between transition-colors hover:border-[var(--kc-border-strong)]"
                  >
                    <div className="min-w-0 space-y-1">
                      <span className="inline-block rounded-md border border-[var(--kc-border-subtle)] bg-[var(--kc-bg-canvas)]/70 px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--kc-text-muted)]">
                        {phrase.tag}
                      </span>
                      <p className="text-[13.5px] leading-relaxed text-[var(--kc-text-primary)]">
                        „{phrase.text}“
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleCopyPhrase(phrase)}
                      className={cn(
                        'inline-flex shrink-0 items-center justify-center gap-1.5 self-end sm:self-center rounded-lg border px-3 py-1.5 text-[12px] font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
                        isCopied
                          ? 'border-[var(--kc-status-ok-border)] bg-[var(--kc-status-ok-bg)] text-[var(--kc-status-ok)]'
                          : 'border-[var(--kc-border-strong)] bg-[var(--kc-bg-canvas)]/70 text-[var(--kc-text-primary)] hover:border-[var(--kc-accent-blue-border)] hover:bg-[var(--kc-accent-blue-soft)]'
                      )}
                    >
                      {isCopied ? (
                        <>
                          <Check className="h-3.5 w-3.5" strokeWidth={2.2} />
                          <span>Kopiert</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" strokeWidth={1.8} />
                          <span>Kopieren</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Right 5 cols: Red Flags Box + Interactive Checklist */}
          <div className="lg:col-span-5 space-y-5">
            {/* Highlighted Red Flags Box */}
            <section
              aria-label="Red Flags und Alarmierungshinweise"
              data-testid="notruf-red-flags"
              className="rounded-2xl border border-[var(--kc-status-danger-border)] bg-[var(--kc-status-danger-bg)] p-5 space-y-3.5"
            >
              <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.08em] text-[var(--kc-status-danger)]">
                <AlertTriangle className="h-4 w-4 shrink-0" strokeWidth={2} />
                <span>Red Flags ({scenario.shortLabel})</span>
              </div>

              <div className="space-y-2.5">
                {scenario.redFlags.map((flag) => (
                  <div
                    key={flag.trigger}
                    className="rounded-xl border border-[var(--kc-status-danger-border)] bg-[var(--kc-bg-canvas)]/75 p-3 space-y-1"
                  >
                    <div className="text-[13px] font-semibold text-[var(--kc-text-primary)]">
                      {flag.trigger}
                    </div>
                    <p className="text-[12.5px] leading-relaxed text-[var(--kc-text-secondary)]">
                      {flag.action}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            {/* Interactive Live Checklist */}
            <section
              aria-label="Live-Abfrage-Checkliste"
              className="kc-panel p-5 space-y-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-[var(--kc-text-muted)]">
                  <ClipboardCheck
                    className="h-3.5 w-3.5 text-[var(--kc-status-ok)]"
                    strokeWidth={1.85}
                  />
                  <span>Live-Checkliste</span>
                </div>
                <span className="rounded-md border border-[var(--kc-border-panel)] bg-[var(--kc-surface-tile)] px-2 py-0.5 font-mono-tabular text-[11px] font-semibold text-[var(--kc-text-primary)]">
                  {completedInScenario} / {scenario.checklist.length}
                </span>
              </div>

              <div className="space-y-2">
                {scenario.checklist.map((item) => {
                  const checked = Boolean(checkedItems[item.id]);
                  return (
                    <label
                      key={item.id}
                      className={cn(
                        'flex items-start gap-3 rounded-xl border p-3 text-[13px] leading-snug transition-colors cursor-pointer select-none',
                        checked
                          ? 'border-[var(--kc-status-ok-border)] bg-[var(--kc-status-ok-bg)] text-[var(--kc-text-secondary)]'
                          : 'border-[var(--kc-border-subtle)] bg-[var(--kc-surface-tile)] text-[var(--kc-text-primary)] hover:border-[var(--kc-border-strong)]'
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => handleToggleCheck(item.id)}
                        className="mt-0.5 h-4 w-4 shrink-0 rounded accent-emerald-500 cursor-pointer"
                      />
                      <span className={cn(checked && 'line-through opacity-80')}>
                        {item.label}
                      </span>
                    </label>
                  );
                })}
              </div>
            </section>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
