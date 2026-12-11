/**
 * Zentrale Planungsdaten für CADKit Wachplaner.
 * Alle Fahrzeug-, Kosten-, Modul- und Radienwerte sind an dieser Stelle gebündelt,
 * sodass sie jederzeit ohne UI-Änderungen aktualisiert werden können.
 */

export type PlannerOrg = 'fw' | 'rd' | 'pol';

export type MapStationKind = 'bf' | 'ff' | 'rd' | 'pol';

export type FleetStationKind = 'ff' | 'bf' | 'rd' | 'pol' | 'combined_fw_rd';

export type GamePhase = 'start' | 'growth' | 'major';

export type TacticalFocus = 'balanced' | 'high_frequency' | 'special_ops';

export interface MapStationKindSpec {
  id: MapStationKind;
  label: string;
  shortLabel: string;
  org: PlannerOrg;
  /** Effektiver taktischer Abdeckungsradius in Kilometern */
  coverageRadiusKm: number;
  /** Typische Ausrückzeit in Sekunden */
  turnoutSeconds: number;
  colorHex: string;
  fillOpacity: number;
  description: string;
  defaultFleetKind: FleetStationKind;
}

export interface FleetStationKindSpec {
  id: FleetStationKind;
  label: string;
  shortLabel: string;
  orgs: PlannerOrg[];
  accentHex: string;
  description: string;
}

export interface PlannerVehicleSpec {
  id: string;
  code: string;
  name: string;
  org: PlannerOrg;
  purchaseCostEur: number;
  dailyUpkeepEur: number;
  moduleSlots: number;
  recommendedModules: string[];
  capabilities: string[];
  defaultRationale: string;
}

export const PLANNER_ORG_META: Record<
  PlannerOrg,
  { id: PlannerOrg; label: string; short: string; colorHex: string }
> = {
  fw: { id: 'fw', label: 'Feuerwehr', short: 'FW', colorHex: '#DC2626' },
  rd: { id: 'rd', label: 'Rettungsdienst', short: 'RD', colorHex: '#F59E0B' },
  pol: { id: 'pol', label: 'Polizei', short: 'POL', colorHex: '#2563EB' },
};

/**
 * Wachentypen für die interaktive Karten-Abdeckungsplanung (Tab 1).
 */
export const MAP_STATION_KINDS: MapStationKindSpec[] = [
  {
    id: 'bf',
    label: 'Berufsfeuerwehr',
    shortLabel: 'BF',
    org: 'fw',
    coverageRadiusKm: 4.5,
    turnoutSeconds: 45,
    colorHex: '#DC2626',
    fillOpacity: 0.16,
    description: 'Schneller Ausrückradius für städtische Kernbereiche und hohe Einsatzdichte.',
    defaultFleetKind: 'bf',
  },
  {
    id: 'ff',
    label: 'Freiwillige Feuerwehr',
    shortLabel: 'FF',
    org: 'fw',
    coverageRadiusKm: 3.4,
    turnoutSeconds: 180,
    colorHex: '#EA580C',
    fillOpacity: 0.15,
    description: 'Kompakter effektiver Radius aufgrund der längeren Ausrückzeit.',
    defaultFleetKind: 'ff',
  },
  {
    id: 'rd',
    label: 'Rettungswache',
    shortLabel: 'RD',
    org: 'rd',
    coverageRadiusKm: 4.8,
    turnoutSeconds: 60,
    colorHex: '#F59E0B',
    fillOpacity: 0.16,
    description: 'Stellt kurze Hilfsfristen für RTW, NEF und Krankentransport sicher.',
    defaultFleetKind: 'rd',
  },
  {
    id: 'pol',
    label: 'Polizeiwache',
    shortLabel: 'POL',
    org: 'pol',
    coverageRadiusKm: 5.5,
    turnoutSeconds: 50,
    colorHex: '#2563EB',
    fillOpacity: 0.15,
    description: 'Großräumige Präsenz für Streifenfahrten und schnelle Gefahrenabwehr.',
    defaultFleetKind: 'pol',
  },
];

export const MAP_STATION_KIND_BY_ID: Record<MapStationKind, MapStationKindSpec> = {
  bf: MAP_STATION_KINDS[0],
  ff: MAP_STATION_KINDS[1],
  rd: MAP_STATION_KINDS[2],
  pol: MAP_STATION_KINDS[3],
};

/**
 * Wachentypen für den Stellplatz- & Flottenplaner (Tab 2).
 */
export const FLEET_STATION_KINDS: FleetStationKindSpec[] = [
  {
    id: 'ff',
    label: 'Freiwillige Feuerwehr',
    shortLabel: 'FF',
    orgs: ['fw'],
    accentHex: '#EA580C',
    description: 'Flächenabdeckung, Erstangriff und kosteneffiziente Verstärkung.',
  },
  {
    id: 'bf',
    label: 'Berufsfeuerwehr',
    shortLabel: 'BF',
    orgs: ['fw'],
    accentHex: '#DC2626',
    description: 'Löschzug, Höhenrettung, technische Hilfe und Sonderkomponenten.',
  },
  {
    id: 'rd',
    label: 'Rettungswache',
    shortLabel: 'RD',
    orgs: ['rd'],
    accentHex: '#F59E0B',
    description: 'Notfallrettung, Notarzt-Rendezvous und strukturierter Krankentransport.',
  },
  {
    id: 'pol',
    label: 'Polizeiwache',
    shortLabel: 'POL',
    orgs: ['pol'],
    accentHex: '#2563EB',
    description: 'Streifendienst, Einsatzlagen, Personentransport und Führung.',
  },
  {
    id: 'combined_fw_rd',
    label: 'Kombinierte Feuer- & Rettungswache',
    shortLabel: 'FW + RD',
    orgs: ['fw', 'rd'],
    accentHex: '#10B981',
    description: 'Gemeinsamer Standort für schnelle Lösch- und Rettungsketten.',
  },
];

export const GAME_PHASES: Array<{
  id: GamePhase;
  label: string;
  description: string;
}> = [
  {
    id: 'start',
    label: 'Startphase',
    description: 'Günstig und robust: maximale Grundabdeckung für Standard-Einsätze.',
  },
  {
    id: 'growth',
    label: 'Wachstum',
    description: 'Ausgewogener Mix aus Standard- und ersten Sonderfahrzeugen.',
  },
  {
    id: 'major',
    label: 'Großleitstelle',
    description: 'Volle taktische Tiefe inklusive Führungs- und Sonderkomponenten.',
  },
];

export const TACTICAL_FOCUSES: Array<{
  id: TacticalFocus;
  label: string;
  description: string;
}> = [
  {
    id: 'balanced',
    label: 'Ausgewogen',
    description: 'Saubere Balance zwischen Tagesgeschäft und Spezialanforderungen.',
  },
  {
    id: 'high_frequency',
    label: 'Hohe Einsatzfrequenz',
    description: 'Priorisiert schnelle Mehrzweck-Einheiten gegen Rückstau.',
  },
  {
    id: 'special_ops',
    label: 'Sonder- & Großlagen',
    description: 'Stärkt Führung, Gefahrgut, schwere TH und Sonderkomponenten.',
  },
];

/**
 * Zentrale Fahrzeugdatenbank für den Wachplaner.
 */
export const PLANNER_VEHICLES: PlannerVehicleSpec[] = [
  // Feuerwehr
  {
    id: 'hlf20',
    code: 'HLF 20',
    name: 'Hilfeleistungslöschgruppenfahrzeug 20',
    org: 'fw',
    purchaseCostEur: 320000,
    dailyUpkeepEur: 480,
    moduleSlots: 2,
    recommendedModules: ['TH-Satz Standard', 'Wärmebildkamera'],
    capabilities: ['Brand', 'TH'],
    defaultRationale:
      'Deckt Brandbekämpfung und einfache technische Hilfe zuverlässig in einem Fahrzeug ab.',
  },
  {
    id: 'lf20',
    code: 'LF 20',
    name: 'Löschgruppenfahrzeug 20',
    org: 'fw',
    purchaseCostEur: 240000,
    dailyUpkeepEur: 360,
    moduleSlots: 1,
    recommendedModules: ['B-Schlauchpaket'],
    capabilities: ['Brand', 'Wasserförderung'],
    defaultRationale:
      'Kostengünstiger Kern für Brandeinsätze und stabile Wasserversorgung im Erstangriff.',
  },
  {
    id: 'lf10',
    code: 'LF 10',
    name: 'Löschgruppenfahrzeug 10',
    org: 'fw',
    purchaseCostEur: 185000,
    dailyUpkeepEur: 280,
    moduleSlots: 1,
    recommendedModules: ['Schnellangriff'],
    capabilities: ['Brand'],
    defaultRationale:
      'Wirtschaftliches Löschfahrzeug für kleinere Wachen und hohe Grundverfügbarkeit.',
  },
  {
    id: 'dlk23',
    code: 'DLK 23/12',
    name: 'Drehleiter mit Korb 23/12',
    org: 'fw',
    purchaseCostEur: 410000,
    dailyUpkeepEur: 540,
    moduleSlots: 1,
    recommendedModules: ['Krankentragenlagerung'],
    capabilities: ['Höhenrettung', 'Brand'],
    defaultRationale:
      'Sichert Menschenrettung aus Obergeschossen und vervollständigt den klassischen Löschzug.',
  },
  {
    id: 'elw1',
    code: 'ELW 1',
    name: 'Einsatzleitwagen 1',
    org: 'fw',
    purchaseCostEur: 120000,
    dailyUpkeepEur: 210,
    moduleSlots: 1,
    recommendedModules: ['Führungsmittel-Paket'],
    capabilities: ['Führung'],
    defaultRationale:
      'Koordiniert mehrzügige Einsätze und verkürzt die Abarbeitung bei größeren Lagen.',
  },
  {
    id: 'tlf4000',
    code: 'TLF 4000',
    name: 'Tanklöschfahrzeug 4000',
    org: 'fw',
    purchaseCostEur: 275000,
    dailyUpkeepEur: 390,
    moduleSlots: 1,
    recommendedModules: ['Schaummittel-Modul'],
    capabilities: ['Brand', 'Wasserförderung'],
    defaultRationale:
      'Liefert große Löschwasserreserven für Flächen-, Industrie- und Autobahnbrände.',
  },
  {
    id: 'rw',
    code: 'RW',
    name: 'Rüstwagen',
    org: 'fw',
    purchaseCostEur: 350000,
    dailyUpkeepEur: 460,
    moduleSlots: 2,
    recommendedModules: ['Schwerer TH-Satz', 'Seilwinde'],
    capabilities: ['TH', 'Schwere TH'],
    defaultRationale:
      'Übernimmt anspruchsvolle technische Hilfeleistungen bei LKW-Unfällen und eingeklemmten Personen.',
  },
  {
    id: 'gwg',
    code: 'GW-G',
    name: 'Gerätewagen Gefahrgut',
    org: 'fw',
    purchaseCostEur: 380000,
    dailyUpkeepEur: 510,
    moduleSlots: 2,
    recommendedModules: ['CSA-Ausstattung', 'Messtechnik'],
    capabilities: ['Gefahrgut'],
    defaultRationale:
      'Deckt Gefahrstoffaustritte, Dekontamination und spezialisierte ABC-Einsätze ab.',
  },
  {
    id: 'gwa',
    code: 'GW-A',
    name: 'Gerätewagen Atemschutz',
    org: 'fw',
    purchaseCostEur: 260000,
    dailyUpkeepEur: 350,
    moduleSlots: 1,
    recommendedModules: ['Atemschutz-Reserve'],
    capabilities: ['Atemschutz', 'Brand'],
    defaultRationale:
      'Sichert Nachschub an Atemschutzgeräten bei langwierigen Gebäude- und Kellerbränden.',
  },
  {
    id: 'mtw',
    code: 'MTW',
    name: 'Mannschaftstransportwagen',
    org: 'fw',
    purchaseCostEur: 75000,
    dailyUpkeepEur: 140,
    moduleSlots: 0,
    recommendedModules: [],
    capabilities: ['Personaltransport'],
    defaultRationale:
      'Bringt zügig zusätzliches Personal an die Einsatzstelle bei geringem Unterhalt.',
  },

  // Rettungsdienst
  {
    id: 'rtw',
    code: 'RTW',
    name: 'Rettungswagen',
    org: 'rd',
    purchaseCostEur: 165000,
    dailyUpkeepEur: 320,
    moduleSlots: 1,
    recommendedModules: ['Notfall-Monitor'],
    capabilities: ['Notfallrettung'],
    defaultRationale:
      'Trägt die Hauptlast medizinischer Notfälle und sichert schnelle Patientenversorgung.',
  },
  {
    id: 'nef',
    code: 'NEF',
    name: 'Notarzteinsatzfahrzeug',
    org: 'rd',
    purchaseCostEur: 115000,
    dailyUpkeepEur: 290,
    moduleSlots: 1,
    recommendedModules: ['Notarzt-Rucksack'],
    capabilities: ['Notarzt', 'Notfallrettung'],
    defaultRationale:
      'Ergänzt den RTW im Rendezvous-System bei lebensbedrohlichen internistischen und Trauma-Lagen.',
  },
  {
    id: 'ktw',
    code: 'KTW',
    name: 'Krankentransportwagen',
    org: 'rd',
    purchaseCostEur: 110000,
    dailyUpkeepEur: 195,
    moduleSlots: 0,
    recommendedModules: [],
    capabilities: ['Krankentransport'],
    defaultRationale:
      'Entlastet die RTW-Flotte zuverlässig von planbaren und nicht-zeitkritischen Transporten.',
  },
  {
    id: 'orgl',
    code: 'OrgL',
    name: 'Organisatorischer Leiter RD',
    org: 'rd',
    purchaseCostEur: 95000,
    dailyUpkeepEur: 220,
    moduleSlots: 1,
    recommendedModules: ['MANV-Führungssatz'],
    capabilities: ['Führung RD'],
    defaultRationale:
      'Strukturiert Patientenablagen und Transportprioritäten bei Lagen mit mehreren Verletzten.',
  },
  {
    id: 'lna',
    code: 'LNA',
    name: 'Leitender Notarzt',
    org: 'rd',
    purchaseCostEur: 105000,
    dailyUpkeepEur: 245,
    moduleSlots: 1,
    recommendedModules: ['Sichtungs-Set'],
    capabilities: ['Notarzt', 'Führung RD'],
    defaultRationale:
      'Übernimmt die medizinische Gesamtleitung und Sichtung bei Großschadenslagen.',
  },
  {
    id: 'gwsan',
    code: 'GW-San',
    name: 'Gerätewagen Sanität',
    org: 'rd',
    purchaseCostEur: 220000,
    dailyUpkeepEur: 310,
    moduleSlots: 2,
    recommendedModules: ['Behandlungsplatz', 'Zelt-Modul'],
    capabilities: ['MANV', 'Notfallrettung'],
    defaultRationale:
      'Versorgt größere Patientenzahlen direkt vor Ort bis zum geordneten Abtransport.',
  },

  // Polizei
  {
    id: 'fustw',
    code: 'FuStW',
    name: 'Funkstreifenwagen',
    org: 'pol',
    purchaseCostEur: 95000,
    dailyUpkeepEur: 230,
    moduleSlots: 1,
    recommendedModules: ['Verkehrssicherung'],
    capabilities: ['Streife', 'Gefahrenabwehr'],
    defaultRationale:
      'Unverzichtbares Rückgrat für Verkehrsunfälle, Streifenlagen und schnelle Erstmaßnahmen.',
  },
  {
    id: 'zivil',
    code: 'Zivilstreife',
    name: 'Zivilstreifenwagen',
    org: 'pol',
    purchaseCostEur: 110000,
    dailyUpkeepEur: 250,
    moduleSlots: 1,
    recommendedModules: ['Zivil-Signalanlage'],
    capabilities: ['Streife', 'Fahndung'],
    defaultRationale:
      'Eignet sich für unauffällige Aufklärung, Fahndungslagen und flexible Verstärkung.',
  },
  {
    id: 'dhfkw',
    code: 'DHfKw',
    name: 'Diensthundeführer-Kraftwagen',
    org: 'pol',
    purchaseCostEur: 125000,
    dailyUpkeepEur: 275,
    moduleSlots: 1,
    recommendedModules: ['Spürhund-Ausstattung'],
    capabilities: ['Personensuche', 'Sonderlage POL'],
    defaultRationale:
      'Unterstützt gezielt bei Vermisstensuchen, Durchsuchungen und Objektabsicherungen.',
  },
  {
    id: 'grukw',
    code: 'GruKw',
    name: 'Gruppenkraftwagen',
    org: 'pol',
    purchaseCostEur: 165000,
    dailyUpkeepEur: 320,
    moduleSlots: 1,
    recommendedModules: ['Absperr-Set'],
    capabilities: ['Einsatzhundertschaft', 'Gefahrenabwehr'],
    defaultRationale:
      'Stellt starke Personalreserven für Versammlungen, Absperrungen und größere Polizeilagen.',
  },
  {
    id: 'lebefkw',
    code: 'leBefKw',
    name: 'Leichter Befehlskraftwagen',
    org: 'pol',
    purchaseCostEur: 180000,
    dailyUpkeepEur: 340,
    moduleSlots: 1,
    recommendedModules: ['Lageführung POL'],
    capabilities: ['Führung POL'],
    defaultRationale:
      'Bündelt die Einsatzleitung mehrerer Streifen- und Sonderkräfte bei komplexen Lagen.',
  },
  {
    id: 'gefkw',
    code: 'GefKw',
    name: 'Gefangenenkraftwagen',
    org: 'pol',
    purchaseCostEur: 145000,
    dailyUpkeepEur: 260,
    moduleSlots: 0,
    recommendedModules: [],
    capabilities: ['Gefangenentransport'],
    defaultRationale:
      'Übernimmt den geordneten Abtransport mehrerer festgenommener Personen ohne Streifenbindung.',
  },
];

export const PLANNER_VEHICLE_BY_ID: Record<string, PlannerVehicleSpec> =
  Object.fromEntries(PLANNER_VEHICLES.map((v) => [v.id, v]));

/**
 * Prioritäts-Sequenzen pro Wachentyp, Spielphase und Schwerpunkt.
 * Bei mehr Stellplätzen als Sequenz-Einträgen wird der Kern-Zyklus sinnvoll aufgefüllt.
 */
export const FLEET_RECOMMENDATION_SEQUENCES: Record<
  FleetStationKind,
  Record<GamePhase, Record<TacticalFocus, string[]>>
> = {
  ff: {
    start: {
      balanced: ['lf10', 'hlf20', 'mtw', 'lf20', 'tlf4000', 'elw1', 'dlk23', 'rw'],
      high_frequency: ['hlf20', 'lf10', 'lf20', 'hlf20', 'mtw', 'lf20', 'tlf4000', 'elw1'],
      special_ops: ['hlf20', 'tlf4000', 'rw', 'elw1', 'lf20', 'dlk23', 'gwg', 'mtw'],
    },
    growth: {
      balanced: ['hlf20', 'lf20', 'dlk23', 'elw1', 'tlf4000', 'rw', 'mtw', 'gwa', 'lf20', 'gwg'],
      high_frequency: ['hlf20', 'hlf20', 'lf20', 'dlk23', 'elw1', 'lf20', 'tlf4000', 'mtw', 'hlf20', 'rw'],
      special_ops: ['hlf20', 'dlk23', 'rw', 'elw1', 'tlf4000', 'gwg', 'gwa', 'lf20', 'mtw', 'hlf20'],
    },
    major: {
      balanced: ['hlf20', 'dlk23', 'hlf20', 'elw1', 'tlf4000', 'rw', 'gwg', 'gwa', 'lf20', 'mtw'],
      high_frequency: ['hlf20', 'hlf20', 'dlk23', 'elw1', 'hlf20', 'lf20', 'tlf4000', 'rw', 'hlf20', 'mtw'],
      special_ops: ['hlf20', 'dlk23', 'elw1', 'rw', 'gwg', 'gwa', 'tlf4000', 'hlf20', 'lf20', 'mtw'],
    },
  },
  bf: {
    start: {
      balanced: ['hlf20', 'dlk23', 'lf20', 'elw1', 'hlf20', 'tlf4000', 'rw', 'mtw'],
      high_frequency: ['hlf20', 'hlf20', 'dlk23', 'elw1', 'lf20', 'hlf20', 'tlf4000', 'rw'],
      special_ops: ['hlf20', 'dlk23', 'elw1', 'rw', 'tlf4000', 'gwg', 'hlf20', 'gwa'],
    },
    growth: {
      balanced: ['hlf20', 'dlk23', 'elw1', 'hlf20', 'tlf4000', 'rw', 'gwa', 'lf20', 'gwg', 'mtw'],
      high_frequency: ['hlf20', 'hlf20', 'dlk23', 'elw1', 'hlf20', 'tlf4000', 'dlk23', 'rw', 'lf20', 'mtw'],
      special_ops: ['hlf20', 'dlk23', 'elw1', 'rw', 'gwg', 'gwa', 'tlf4000', 'hlf20', 'dlk23', 'mtw'],
    },
    major: {
      balanced: ['hlf20', 'dlk23', 'elw1', 'hlf20', 'rw', 'tlf4000', 'gwg', 'gwa', 'dlk23', 'hlf20'],
      high_frequency: ['hlf20', 'hlf20', 'dlk23', 'elw1', 'hlf20', 'hlf20', 'dlk23', 'tlf4000', 'rw', 'gwa'],
      special_ops: ['hlf20', 'dlk23', 'elw1', 'rw', 'gwg', 'gwa', 'tlf4000', 'hlf20', 'gwg', 'dlk23'],
    },
  },
  rd: {
    start: {
      balanced: ['rtw', 'rtw', 'nef', 'ktw', 'rtw', 'ktw', 'nef', 'rtw'],
      high_frequency: ['rtw', 'rtw', 'rtw', 'nef', 'rtw', 'ktw', 'rtw', 'nef'],
      special_ops: ['rtw', 'nef', 'rtw', 'orgl', 'ktw', 'lna', 'gwsan', 'rtw'],
    },
    growth: {
      balanced: ['rtw', 'rtw', 'nef', 'ktw', 'rtw', 'orgl', 'rtw', 'nef', 'ktw', 'gwsan'],
      high_frequency: ['rtw', 'rtw', 'rtw', 'nef', 'rtw', 'ktw', 'rtw', 'nef', 'rtw', 'orgl'],
      special_ops: ['rtw', 'nef', 'rtw', 'orgl', 'lna', 'gwsan', 'rtw', 'nef', 'ktw', 'rtw'],
    },
    major: {
      balanced: ['rtw', 'rtw', 'nef', 'rtw', 'ktw', 'orgl', 'lna', 'gwsan', 'rtw', 'nef'],
      high_frequency: ['rtw', 'rtw', 'rtw', 'nef', 'rtw', 'rtw', 'ktw', 'nef', 'orgl', 'rtw'],
      special_ops: ['rtw', 'nef', 'orgl', 'lna', 'gwsan', 'rtw', 'rtw', 'nef', 'gwsan', 'ktw'],
    },
  },
  pol: {
    start: {
      balanced: ['fustw', 'fustw', 'fustw', 'zivil', 'fustw', 'dhfkw', 'gefkw', 'fustw'],
      high_frequency: ['fustw', 'fustw', 'fustw', 'fustw', 'zivil', 'fustw', 'fustw', 'gefkw'],
      special_ops: ['fustw', 'fustw', 'dhfkw', 'grukw', 'lebefkw', 'gefkw', 'zivil', 'fustw'],
    },
    growth: {
      balanced: ['fustw', 'fustw', 'fustw', 'zivil', 'dhfkw', 'grukw', 'gefkw', 'lebefkw', 'fustw', 'fustw'],
      high_frequency: ['fustw', 'fustw', 'fustw', 'fustw', 'zivil', 'fustw', 'dhfkw', 'gefkw', 'fustw', 'grukw'],
      special_ops: ['fustw', 'fustw', 'dhfkw', 'grukw', 'lebefkw', 'gefkw', 'grukw', 'zivil', 'fustw', 'dhfkw'],
    },
    major: {
      balanced: ['fustw', 'fustw', 'fustw', 'zivil', 'dhfkw', 'grukw', 'lebefkw', 'gefkw', 'grukw', 'fustw'],
      high_frequency: ['fustw', 'fustw', 'fustw', 'fustw', 'zivil', 'fustw', 'grukw', 'lebefkw', 'gefkw', 'fustw'],
      special_ops: ['fustw', 'fustw', 'lebefkw', 'grukw', 'grukw', 'dhfkw', 'gefkw', 'zivil', 'grukw', 'fustw'],
    },
  },
  combined_fw_rd: {
    start: {
      balanced: ['hlf20', 'rtw', 'lf20', 'rtw', 'dlk23', 'nef', 'elw1', 'ktw'],
      high_frequency: ['hlf20', 'rtw', 'rtw', 'hlf20', 'nef', 'lf20', 'rtw', 'dlk23'],
      special_ops: ['hlf20', 'rtw', 'dlk23', 'nef', 'elw1', 'rw', 'orgl', 'tlf4000'],
    },
    growth: {
      balanced: ['hlf20', 'rtw', 'dlk23', 'rtw', 'elw1', 'nef', 'hlf20', 'ktw', 'rw', 'orgl'],
      high_frequency: ['hlf20', 'rtw', 'rtw', 'hlf20', 'dlk23', 'nef', 'rtw', 'elw1', 'lf20', 'ktw'],
      special_ops: ['hlf20', 'rtw', 'dlk23', 'nef', 'elw1', 'rw', 'orgl', 'gwg', 'lna', 'tlf4000'],
    },
    major: {
      balanced: ['hlf20', 'dlk23', 'elw1', 'rtw', 'rtw', 'nef', 'hlf20', 'rw', 'orgl', 'gwa'],
      high_frequency: ['hlf20', 'rtw', 'hlf20', 'rtw', 'dlk23', 'nef', 'elw1', 'rtw', 'tlf4000', 'ktw'],
      special_ops: ['hlf20', 'dlk23', 'elw1', 'rtw', 'nef', 'rw', 'gwg', 'orgl', 'lna', 'gwsan'],
    },
  },
};

export const DEFAULT_PLANNER_CENTER: [number, number] = [52.52, 13.405];
export const DEFAULT_PLANNER_CITY = 'Berlin';
