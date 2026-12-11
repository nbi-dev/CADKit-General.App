/**
 * Zentrale Demo- und Platzhalter-Datenstruktur für das CADKit BOS-Wiki.
 * Alle Fahrzeug-, Modul-, Bundesland- und Leitstellen-Einträge sind hier
 * gebündelt, damit sie später ohne UI-Umbau durch verifizierte Recherche-Daten
 * ersetzt werden können.
 */

export type WikiOrgId = 'fw' | 'rd' | 'pol';

export type WikiSectionId =
  | 'overview'
  | 'methodology'
  | 'callsign-guide'
  | 'vehicles-fw'
  | 'vehicles-rd'
  | 'vehicles-pol'
  | 'fms-status'
  | 'emergency-call';

export interface WikiModuleDemo {
  id: string;
  name: string;
  slotsRequired: number;
  summary: string;
  conflictWith?: string[];
}

export interface WikiVehicleDemo {
  id: string;
  org: WikiOrgId;
  shortName: string;
  name: string;
  category: string;
  description: string;
  purchasePriceEur: number;
  dailyUpkeepEur: number;
  crewLabel: string;
  moduleSlots: number;
  compatibleModules: WikiModuleDemo[];
}

export interface WikiStateRuleDemo {
  id: string;
  code: string;
  name: string;
  separator: string;
  formula: string;
  exampleSummary: string;
  prefixes: Record<WikiOrgId, string>;
  sampleCity: string;
}

export interface WikiFmsEntry {
  code: string;
  title: string;
  direction: 'Fahrzeug → Leitstelle' | 'Leitstelle → Fahrzeug' | 'Sonderstatus';
  tone: 'ok' | 'info' | 'warn' | 'danger' | 'neutral';
  description: string;
  dispatchNote: string;
}

export interface WikiOrgOverviewCard {
  id: WikiOrgId;
  sectionId: WikiSectionId;
  title: string;
  tags: string[];
  description: string;
  accentHex: string;
}

export const WIKI_ORG_CARDS: WikiOrgOverviewCard[] = [
  {
    id: 'fw',
    sectionId: 'vehicles-fw',
    title: 'Feuerwehr',
    tags: ['BRAND', 'TECHNISCHE HILFE', 'GEFAHRGUT'],
    description:
      'Demo-Übersicht für Lösch-, Hubrettungs- und Sonderfahrzeuge inkl. Modulslots und Tagesunterhalt.',
    accentHex: '#EF4444',
  },
  {
    id: 'rd',
    sectionId: 'vehicles-rd',
    title: 'Rettungsdienst',
    tags: ['NOTFALLRETTUNG', 'KTP', 'NOTARZT'],
    description:
      'Demo-Struktur für RTW, NEF, KTW und Führungsdienste mit Besatzungs- und Kostenkennzahlen.',
    accentHex: '#F59E0B',
  },
  {
    id: 'pol',
    sectionId: 'vehicles-pol',
    title: 'Polizei',
    tags: ['STREIFENDIENST', 'EINSATZ', 'FÜHRUNG'],
    description:
      'Allgemein zugängliche Demo-Kategorien für Streifen- und Einsatzmittel unter Wahrung öffentlicher Quellen.',
    accentHex: '#2563EB',
  },
];

export const WIKI_SEARCH_EXAMPLES: string[] = [
  'Was kostet ein HLF?',
  'Wie funktioniert Status 2?',
  'Funkrufnamen in NRW',
  'Welche Daten sind nicht öffentlich?',
];

export const WIKI_DEMO_VEHICLES: WikiVehicleDemo[] = [
  // === FEUERWEHR (DEMO-DATEN) ===
  {
    id: 'fw-hlf20',
    org: 'fw',
    shortName: 'HLF 20',
    name: 'Hilfeleistungslöschgruppenfahrzeug (Demo)',
    category: 'Erstangriff · Brand & THL',
    description:
      'Allround-Erstangriffsfahrzeug für Brandbekämpfung und mittlere technische Hilfeleistung im Demo-Katalog.',
    purchasePriceEur: 280000,
    dailyUpkeepEur: 1450,
    crewLabel: '1 / 8 (9)',
    moduleSlots: 2,
    compatibleModules: [
      {
        id: 'mod-thl-satz',
        name: 'Hydraulischer Rettungssatz (Demo)',
        slotsRequired: 1,
        summary: 'Erweitert das Fahrzeug für Verkehrsunfälle und Klemm-Lagen.',
      },
      {
        id: 'mod-schaum',
        name: 'Druckluftschaum-Erweiterung (Demo)',
        slotsRequired: 1,
        summary: 'Zusatzmodul für Flüssigkeits- und Industriebrände.',
      },
      {
        id: 'mod-mess-kompakt',
        name: 'Erstmess-Koffer (Demo)',
        slotsRequired: 1,
        summary: 'Basis-Gasmessung im Ersteinsatz.',
        conflictWith: ['Druckluftschaum-Erweiterung (Demo)'],
      },
    ],
  },
  {
    id: 'fw-dlk23',
    org: 'fw',
    shortName: 'DLK 23/12',
    name: 'Drehleiter mit Korb (Demo)',
    category: 'Hubrettung · Menschenrettung',
    description:
      'Hubrettungsfahrzeug zur Menschenrettung aus Obergeschossen und zur Brandbekämpfung über Wenderohr.',
    purchasePriceEur: 490000,
    dailyUpkeepEur: 2100,
    crewLabel: '1 / 2 (3)',
    moduleSlots: 1,
    compatibleModules: [
      {
        id: 'mod-wenderohr',
        name: 'Fernsteuerbares Wenderohr (Demo)',
        slotsRequired: 1,
        summary: 'Erhöht die Wasserabgabe bei Dachstuhl- und Großbränden.',
      },
      {
        id: 'mod-schwerlasttrage',
        name: 'Schwerlast-Krankentragenhalterung (Demo)',
        slotsRequired: 1,
        summary: 'Unterstützt patientenschonende Höhenrettung im Korb.',
        conflictWith: ['Fernsteuerbares Wenderohr (Demo)'],
      },
    ],
  },
  {
    id: 'fw-gwg',
    org: 'fw',
    shortName: 'GW-G',
    name: 'Gerätewagen Gefahrgut (Demo)',
    category: 'CBRN · Gefahrgut',
    description:
      'Sonderfahrzeug für Gefahrstoffunfälle, Abdichtmaßnahmen und Dekontaminations-Unterstützung.',
    purchasePriceEur: 360000,
    dailyUpkeepEur: 1850,
    crewLabel: '1 / 2 (3)',
    moduleSlots: 2,
    compatibleModules: [
      {
        id: 'mod-csa',
        name: 'CSA-Schutzanzug-Satz (Demo)',
        slotsRequired: 1,
        summary: 'Chemikalienschutzanzüge für den direkten Gefahrstoff-Einsatz.',
      },
      {
        id: 'mod-dekon-p',
        name: 'Dekon-P Modul (Demo)',
        slotsRequired: 2,
        summary: 'Belegt beide Modulslots für die Personen-Dekontamination.',
        conflictWith: ['CSA-Schutzanzug-Satz (Demo)', 'Mess-Kit CBRN (Demo)'],
      },
      {
        id: 'mod-mess-cbrn',
        name: 'Mess-Kit CBRN (Demo)',
        slotsRequired: 1,
        summary: 'Erweiterte Gefahrstoff- und Strahlenschutzmessung.',
        conflictWith: ['Dekon-P Modul (Demo)'],
      },
    ],
  },

  // === RETTUNGSDIENST (DEMO-DATEN) ===
  {
    id: 'rd-rtw',
    org: 'rd',
    shortName: 'RTW',
    name: 'Rettungswagen (Demo)',
    category: 'Notfallrettung · Primärtransport',
    description:
      'Standard-Rettungsmittel zur prähospitalen Notfallversorgung und zum überwachten Patiententransport.',
    purchasePriceEur: 195000,
    dailyUpkeepEur: 1200,
    crewLabel: '2 (NFS / RS)',
    moduleSlots: 2,
    compatibleModules: [
      {
        id: 'mod-lucas',
        name: 'Mechanische Reanimationshilfe (Demo)',
        slotsRequired: 1,
        summary: 'Unterstützt kontinuierliche Herzdruckmassage bei Transporten.',
      },
      {
        id: 'mod-infekt',
        name: 'Infektionsschutz-Ausstattung (Demo)',
        slotsRequired: 1,
        summary: 'Zusatzkit für isolationspflichtige Einsatzlagen.',
      },
    ],
  },
  {
    id: 'rd-nef',
    org: 'rd',
    shortName: 'NEF',
    name: 'Notarzteinsatzfahrzeug (Demo)',
    category: 'Rendezvous-System · Notarzt',
    description:
      'Schnelles Zubringerfahrzeug für Notärztin/Notarzt und erweiterte notfallmedizinische Ausrüstung.',
    purchasePriceEur: 135000,
    dailyUpkeepEur: 980,
    crewLabel: '2 (NA / NFS)',
    moduleSlots: 1,
    compatibleModules: [
      {
        id: 'mod-blutgas',
        name: 'Point-of-Care Diagnostik (Demo)',
        slotsRequired: 1,
        summary: 'Mobile Notfalldiagnostik direkt an der Einsatzstelle.',
      },
      {
        id: 'mod-lna-kit',
        name: 'MANV-Sichtungstasche (Demo)',
        slotsRequired: 1,
        summary: 'Sichtungs- und Dokumentationsmaterial für größere Schadenslagen.',
        conflictWith: ['Point-of-Care Diagnostik (Demo)'],
      },
    ],
  },
  {
    id: 'rd-ktw',
    org: 'rd',
    shortName: 'KTW',
    name: 'Krankentransportwagen (Demo)',
    category: 'Qualifizierter Krankentransport',
    description:
      'Entlastet die Notfallrettung bei planbaren Verlegungen und nicht-zeitkritischen Patientenfahrten.',
    purchasePriceEur: 110000,
    dailyUpkeepEur: 690,
    crewLabel: '2 (RS / RH)',
    moduleSlots: 1,
    compatibleModules: [
      {
        id: 'mod-tragestuhl',
        name: 'Raupen-Tragestuhl (Demo)',
        slotsRequired: 1,
        summary: 'Erleichtert Treppentransporte in Gebäuden ohne Aufzug.',
      },
    ],
  },

  // === POLIZEI (DEMO-DATEN) ===
  {
    id: 'pol-fustw',
    org: 'pol',
    shortName: 'FuStW',
    name: 'Funkstreifenwagen (Demo)',
    category: 'Schutzpolizei · Streifendienst',
    description:
      'Basis-Einsatzfahrzeug für Verkehrsunfallaufnahme, Gefahrenabwehr und allgemeine Streifentätigkeit.',
    purchasePriceEur: 85000,
    dailyUpkeepEur: 740,
    crewLabel: '2 Beamte',
    moduleSlots: 1,
    compatibleModules: [
      {
        id: 'mod-vu-aufnahme',
        name: 'Verkehrsunfall-Messpaket (Demo)',
        slotsRequired: 1,
        summary: 'Zusatzausrüstung zur digitalen Unfallskizze und Absicherung.',
      },
      {
        id: 'mod-absicherung',
        name: 'Autobahn-Absicherungsset (Demo)',
        slotsRequired: 1,
        summary: 'Erweiterte Warn- und Leitkegelausstattung für Schnellstraßen.',
        conflictWith: ['Verkehrsunfall-Messpaket (Demo)'],
      },
    ],
  },
  {
    id: 'pol-dhfkw',
    org: 'pol',
    shortName: 'DHfKw',
    name: 'Diensthundeführer-Kraftwagen (Demo)',
    category: 'Sonderunterstützung · Suche',
    description:
      'Unterstützt Personensuchen, Geländeabsuchen und objektbezogene Sicherungsmaßnahmen.',
    purchasePriceEur: 115000,
    dailyUpkeepEur: 890,
    crewLabel: '1–2 + Diensthund',
    moduleSlots: 1,
    compatibleModules: [
      {
        id: 'mod-such-gps',
        name: 'Suchtrupp-GPS-Kit (Demo)',
        slotsRequired: 1,
        summary: 'Koordinierte Suchstreifen-Dokumentation im unübersichtlichen Gelände.',
      },
    ],
  },
];

export const WIKI_STATE_RULES_DEMO: WikiStateRuleDemo[] = [
  {
    id: 'nrw',
    code: 'NRW',
    name: 'Nordrhein-Westfalen (Demo)',
    separator: '-',
    formula: '[Org-Rufname] [Ort] [Wache]-[Typ]-[Nr]',
    exampleSummary: 'Beispiel-Schema mit Bindestrich und Klartext-Typkennung (Demo).',
    prefixes: { fw: 'Florian', rd: 'Rettung', pol: 'Polizei' },
    sampleCity: 'Beckum',
  },
  {
    id: 'by',
    code: 'BY',
    name: 'Bayern (Demo)',
    separator: '/',
    formula: '[Org-Rufname] [Ort] [Wache]/[Typ]/[Nr]',
    exampleSummary: 'Klassisches Schrägstrich-Schema mit zweistelliger Funktionsziffer (Demo).',
    prefixes: { fw: 'Florian', rd: 'Rotkreuz', pol: 'Polizei' },
    sampleCity: 'München',
  },
  {
    id: 'ni',
    code: 'NI',
    name: 'Niedersachsen (Demo)',
    separator: '-',
    formula: '[Org-Rufname] [Kreis] [Wache]-[Typ]-[Nr]',
    exampleSummary: 'Landkreis-orientierte Nummerierung mit Bindestrich-Gliederung (Demo).',
    prefixes: { fw: 'Florian', rd: 'Akkon', pol: 'Polizei' },
    sampleCity: 'Hannover',
  },
  {
    id: 'bw',
    code: 'BW',
    name: 'Baden-Württemberg (Demo)',
    separator: '/',
    formula: '[Org-Rufname] [Ort] [Wache]/[Typ]-[Nr]',
    exampleSummary: 'Kompaktes Gemeinde-Schema mit Schrägstrich nach der Wache (Demo).',
    prefixes: { fw: 'Florian', rd: 'Rotkreuz', pol: 'Polizei' },
    sampleCity: 'Stuttgart',
  },
  {
    id: 'he',
    code: 'HE',
    name: 'Hessen (Demo)',
    separator: '-',
    formula: '[Org-Rufname] [Ort] [Wache]-[Typ]-[Nr]',
    exampleSummary: 'Gemeinde- und Ortsteil-Systematik mit klarer Ziffernfolge (Demo).',
    prefixes: { fw: 'Florian', rd: 'Johannes', pol: 'Polizei' },
    sampleCity: 'Frankfurt',
  },
  {
    id: 'be',
    code: 'BE',
    name: 'Berlin (Demo)',
    separator: ' ',
    formula: '[Org-Rufname] [Wache] [Typ] [Nr]',
    exampleSummary: 'Großstadt-Direktionsschema ohne Ortswiederholung (Demo).',
    prefixes: { fw: 'Florian Berlin', rd: 'Rettung Berlin', pol: 'Polizei Berlin' },
    sampleCity: 'Mitte',
  },
];

export const WIKI_FMS_STATUS_LIST: WikiFmsEntry[] = [
  {
    code: '0',
    title: 'Priorisierter Notruf / Sprechwunsch dringend',
    direction: 'Fahrzeug → Leitstelle',
    tone: 'danger',
    description:
      'Höchste Dringlichkeit bei akuter Eigengefährdung oder unmittelbarem Sofortbedarf an der Einsatzstelle.',
    dispatchNote: 'Sofort vorrangig annehmen und Rückmeldung sichern.',
  },
  {
    code: '1',
    title: 'Einsatzbereit über Funk',
    direction: 'Fahrzeug → Leitstelle',
    tone: 'ok',
    description:
      'Einheit befindet sich außerhalb der Wache (z. B. auf Rückfahrt), ist aber sofort neu alarmierbar.',
    dispatchNote: 'Ideal für zeitkritische Folgeeinsätze auf dem Rückweg.',
  },
  {
    code: '2',
    title: 'Einsatzbereit auf Wache',
    direction: 'Fahrzeug → Leitstelle',
    tone: 'ok',
    description:
      'Regelzustand einer besetzten Einheit am Standort. Vollständig aufgerüstet und bereit für Alarmierung.',
    dispatchNote: 'Standard-Verfügbarkeitsstatus in der Wachübersicht.',
  },
  {
    code: '3',
    title: 'Einsatz übernommen (Anfahrt)',
    direction: 'Fahrzeug → Leitstelle',
    tone: 'info',
    description:
      'Alarmierung wurde quittiert; das Fahrzeug befindet sich auf der Anfahrt zum Einsatzort.',
    dispatchNote: 'Fahrzeit-Tracking und Eintreffprognose laufen.',
  },
  {
    code: '4',
    title: 'Am Einsatzort eingetroffen',
    direction: 'Fahrzeug → Leitstelle',
    tone: 'info',
    description:
      'Einheit hat die Einsatzstelle erreicht und beginnt mit Erkundung bzw. Maßnahmen.',
    dispatchNote: 'Hilfsfrist-Messung endet mit Eintreffen der ersten geeigneten Einheit.',
  },
  {
    code: '5',
    title: 'Sprechwunsch',
    direction: 'Fahrzeug → Leitstelle',
    tone: 'warn',
    description:
      'Besatzung bittet um Funkgespräch (z. B. Lagemeldung, Nachforderung oder Rückfrage).',
    dispatchNote: 'Zeitnah im Funkkanal aufrufen und Rückmeldung dokumentieren.',
  },
  {
    code: '6',
    title: 'Nicht einsatzbereit',
    direction: 'Fahrzeug → Leitstelle',
    tone: 'neutral',
    description:
      'Fahrzeug steht temporär nicht zur Verfügung (Werkstatt, Desinfektion, Schichtwechsel oder Personalmangel).',
    dispatchNote: 'Wird bei automatischen Alarmierungsvorschlägen übersprungen.',
  },
  {
    code: '7',
    title: 'Patient aufgenommen (Transport)',
    direction: 'Fahrzeug → Leitstelle',
    tone: 'info',
    description:
      'Im Rettungsdienst: Patient befindet sich an Bord, Transport zur Zielklinik läuft.',
    dispatchNote: 'Klinik-Aufnahmebereitschaft und Fachabteilung im Blick behalten.',
  },
  {
    code: '8',
    title: 'Am Transportziel eingetroffen',
    direction: 'Fahrzeug → Leitstelle',
    tone: 'info',
    description:
      'Fahrzeug hat die Zielklinik oder Übergabestelle erreicht; Patientenübergabe läuft.',
    dispatchNote: 'Danach folgt üblicherweise Rückkehr in Status 1 oder Status 6 (Desinfektion).',
  },
  {
    code: '9',
    title: 'Handquittung / Fremdanmeldung',
    direction: 'Sonderstatus',
    tone: 'neutral',
    description:
      'Regional unterschiedlich belegt, z. B. für Quittierung oder Anmeldung in einem fremden Leitstellenbereich.',
    dispatchNote: 'Belegung richtet sich nach regionaler Leitstellen-Konfiguration.',
  },
];
