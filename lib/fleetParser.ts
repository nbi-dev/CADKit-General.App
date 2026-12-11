/**
 * Deterministischer 2-Schritte-Parser fuer Copy-Paste-Exporte (Strg+A, Strg+C)
 * aus Rescue Operator / RescueOS ("Wachen"-Tab + "Fahrzeuge"-Tab).
 * Laeuft vollstaendig lokal im Browser ohne externe Abhaengigkeiten.
 */

export type StationOrgId = 'fw' | 'rd' | 'pol' | 'klinik' | 'fw_rd' | 'sonstige';
export type VehicleOrgId = 'fw' | 'rd' | 'pol' | 'klinik' | 'sonstige';
export type FilterOrgId = 'all' | 'fw' | 'rd' | 'pol' | 'klinik' | 'sonstige';

export interface FleetHeaderInfo {
  moneyDisplay: string | null;
  moneyEur: number | null;
  dailyCostsDisplay: string | null;
  dailyCostsEur: number | null;
  dispatchLevel: number | null;
  dispatchLevelDisplay: string | null;
  reportedStationCount: number | null;
  reportedAvailableCount: number | null;
  reportedTotalVehicles: number | null;
}

export interface ParsedVehicleItem {
  id: string;
  callsign: string;
  status: string;
  typeCode: string;
  org: VehicleOrgId;
  stationId: string | null;
  stationName: string;
  isCustomNamed: boolean;
  modules?: string[];
}

export interface ParsedStationItem {
  id: string;
  name: string;
  level: number | null;
  category: string;
  org: StationOrgId;
  vehicleCount: number;
  vehicles: ParsedVehicleItem[];
}

export interface VehicleTypeGroup {
  id: string;
  typeCode: string;
  org: VehicleOrgId;
  count: number;
  availableCount: number;
  isCustomNamed: boolean;
  sampleCallsigns: string[];
}

export interface ParsedFleetResult {
  source: 'local' | 'gemini';
  summary: string;
  header: FleetHeaderInfo;
  stations: ParsedStationItem[];
  vehicles: ParsedVehicleItem[];
  vehicleTypeGroups: VehicleTypeGroup[];
  totals: {
    stationCount: number;
    vehicleCount: number;
    availableCount: number;
    unavailableCount: number;
    statusBreakdown: Record<string, number>;
    stationsByOrg: Record<StationOrgId, number>;
    vehiclesByOrg: Record<VehicleOrgId, number>;
    customNamedCount: number;
  };
}

export interface StationsPreviewInfo {
  header: FleetHeaderInfo;
  stations: ParsedStationItem[];
  summaryText: string;
}

export interface VehiclesPreviewInfo {
  header: FleetHeaderInfo;
  vehicleCount: number;
  availableCount: number;
  matchedToStep1Count: number;
  autoDetectedStationsCount: number;
  summaryText: string;
}

const UI_NOISE_PATTERNS: RegExp[] = [
  /^x\d+$/i,
  /^©\s*OpenStreetMap/i,
  /^OpenStreetMap/i,
  /^©\s*CARTO$/i,
  /^Leitstelle\s+besetzen$/i,
  /^Feedback\s*Button$/i,
  /^RescueOS$/i,
  /^Leitstellenübersicht$/i,
  /^Einsätze(?:\s*\(.*\))?$/i,
  /^Wachen(?:\s*\(\d+\))?$/i,
  /^Fahrzeuge(?:\s*\(.*\))?$/i,
  /^Dein\s+Geld$/i,
  /^Tägl\.?\s*Kosten$/i,
  /^Tägliche\s+Kosten$/i,
  /^Wache,\s*Fahrzeug,\s*Rufzeichen/i,
  /^Suche\s+nach\s+Wache/i,
  /^Alle$/i,
];

const FILTER_CHIP_NOISE = /^(?:alle|verfügbar|im einsatz|nicht einsatzbereit|alle wachen|alle fahrzeuge|status\s*\d)$/i;

export function isUiNoiseLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return true;
  return UI_NOISE_PATTERNS.some((re) => re.test(trimmed));
}

/**
 * Parst deutsche Geldbetraege aus RescueOS wie "2,4 Mio €", "850 Tsd €",
 * "-124.450 €" oder "125.000,50 EUR" in einen numerischen Euro-Wert.
 */
export function parseGermanMoneyValue(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw
    .replace(/\u00A0/g, ' ')
    .replace(/−/g, '-')
    .trim();
  if (!cleaned) return null;

  const sign = cleaned.startsWith('-') ? -1 : 1;
  const unsigned = cleaned.replace(/^[+-]\s*/, '');

  let multiplier = 1;
  if (/\b(?:mrd|milliarde|milliarden)\b/i.test(unsigned)) {
    multiplier = 1_000_000_000;
  } else if (/\b(?:mio|million|millionen)\b/i.test(unsigned)) {
    multiplier = 1_000_000;
  } else if (/\b(?:tsd|tausend)\b|\bk\b/i.test(unsigned)) {
    multiplier = 1_000;
  }

  const numMatch = unsigned.match(/(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)/);
  if (!numMatch) return null;

  let numStr = numMatch[1];
  if (multiplier > 1) {
    // e.g. "2,4 Mio €" or "2.4 Mio €"
    if (numStr.includes(',')) {
      numStr = numStr.replace(/\./g, '').replace(',', '.');
    }
  } else {
    // e.g. "124.450 €" or "125.000,50 €"
    if (/^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/.test(numStr)) {
      numStr = numStr.replace(/\./g, '').replace(',', '.');
    } else {
      numStr = numStr.replace(',', '.');
    }
  }

  const parsed = Number.parseFloat(numStr);
  if (!Number.isFinite(parsed)) return null;
  return Math.round(sign * parsed * multiplier * 100) / 100;
}

function splitNonEmptyLines(rawText: string): string[] {
  return rawText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

/**
 * Extrahiert die Kopfzeilen-Werte (Dein Geld, Taegl. Kosten, Leitstellen-Level,
 * gemeldete Wachen- und Fahrzeuganzahl) aus dem RescueOS Copy-Paste-Block.
 */
export function extractHeaderInfo(rawText: string): FleetHeaderInfo {
  const lines = splitNonEmptyLines(rawText);
  let moneyDisplay: string | null = null;
  let moneyEur: number | null = null;
  let dailyCostsDisplay: string | null = null;
  let dailyCostsEur: number | null = null;
  let dispatchLevel: number | null = null;
  let dispatchLevelDisplay: string | null = null;
  let reportedStationCount: number | null = null;
  let reportedAvailableCount: number | null = null;
  let reportedTotalVehicles: number | null = null;

  // Determine where the top RescueOS header ends (before station/vehicle lists)
  let headerBoundary = lines.length;
  for (let i = 0; i < lines.length; i++) {
    if (
      /^(?:RescueOS|Leitstellenübersicht|Wachen\s*\(\d+\)|Fahrzeuge\s*\(.+\)|Alle)$/i.test(
        lines[i]
      )
    ) {
      headerBoundary = i;
      break;
    }
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (moneyDisplay === null && /^Dein\s+Geld$/i.test(line) && i + 1 < lines.length) {
      const candidate = lines[i + 1];
      if (candidate && !isUiNoiseLine(candidate)) {
        moneyDisplay = candidate;
        moneyEur = parseGermanMoneyValue(candidate);
      }
    }

    if (
      dailyCostsDisplay === null &&
      /^Tägl\.?\s*Kosten$|^Tägliche\s+Kosten$/i.test(line) &&
      i + 1 < lines.length
    ) {
      const candidate = lines[i + 1];
      if (candidate && !isUiNoiseLine(candidate)) {
        dailyCostsDisplay = candidate;
        dailyCostsEur = parseGermanMoneyValue(candidate);
      }
    }

    // Dispatch level must come from the upper header before RescueOS / Leitstellenuebersicht
    if (dispatchLevel === null && i < headerBoundary) {
      if (/^Level$/i.test(line) && i + 1 < lines.length && /^\d+$/.test(lines[i + 1])) {
        dispatchLevel = Number.parseInt(lines[i + 1], 10);
        dispatchLevelDisplay = `Level ${dispatchLevel}`;
      } else {
        const inlineLvl = line.match(/^Level\s+(\d+)$/i);
        if (inlineLvl) {
          dispatchLevel = Number.parseInt(inlineLvl[1], 10);
          dispatchLevelDisplay = `Level ${dispatchLevel}`;
        }
      }
    }

    if (reportedStationCount === null) {
      const stMatch = line.match(/^Wachen\s*\(\s*(\d+)\s*\)$/i);
      if (stMatch) {
        reportedStationCount = Number.parseInt(stMatch[1], 10);
      }
    }

    if (reportedTotalVehicles === null) {
      const vehAvailMatch = line.match(
        /^Fahrzeuge\s*\(\s*(\d+)\s*\/\s*(\d+)\s*(?:verf[üu]gbar|einsatzbereit)?\s*\)$/i
      );
      if (vehAvailMatch) {
        reportedAvailableCount = Number.parseInt(vehAvailMatch[1], 10);
        reportedTotalVehicles = Number.parseInt(vehAvailMatch[2], 10);
      } else {
        const vehSimpleMatch = line.match(/^Fahrzeuge\s*\(\s*(\d+)\s*\)$/i);
        if (vehSimpleMatch) {
          reportedTotalVehicles = Number.parseInt(vehSimpleMatch[1], 10);
        }
      }
    }
  }

  return {
    moneyDisplay,
    moneyEur,
    dailyCostsDisplay,
    dailyCostsEur,
    dispatchLevel,
    dispatchLevelDisplay,
    reportedStationCount,
    reportedAvailableCount,
    reportedTotalVehicles,
  };
}

export function mergeHeaderInfo(
  primary: FleetHeaderInfo,
  secondary: FleetHeaderInfo
): FleetHeaderInfo {
  return {
    moneyDisplay: primary.moneyDisplay ?? secondary.moneyDisplay,
    moneyEur: primary.moneyEur ?? secondary.moneyEur,
    dailyCostsDisplay: primary.dailyCostsDisplay ?? secondary.dailyCostsDisplay,
    dailyCostsEur: primary.dailyCostsEur ?? secondary.dailyCostsEur,
    dispatchLevel: primary.dispatchLevel ?? secondary.dispatchLevel,
    dispatchLevelDisplay:
      primary.dispatchLevelDisplay ?? secondary.dispatchLevelDisplay,
    reportedStationCount:
      primary.reportedStationCount ?? secondary.reportedStationCount,
    reportedAvailableCount:
      primary.reportedAvailableCount ?? secondary.reportedAvailableCount,
    reportedTotalVehicles:
      primary.reportedTotalVehicles ?? secondary.reportedTotalVehicles,
  };
}

/**
 * Klassifiziert eine Wache anhand von Schluesselwoertern im Namen.
 */
export function classifyStationName(name: string): {
  category: string;
  org: StationOrgId;
} {
  const lower = name.toLowerCase();
  const hasFeuer = lower.includes('feuer');
  const hasRettung = lower.includes('rettung');

  if (hasFeuer && hasRettung) {
    return { category: 'Feuer- & Rettungswache', org: 'fw_rd' };
  }
  if (/hospital|klinik|krankenhaus|uniklinik|medizin/i.test(name)) {
    return { category: 'Krankenhaus / Klinik', org: 'klinik' };
  }
  if (
    /freiwillige|löschzug|\bffw\b/i.test(name) ||
    /(?:^|[\s\-/])(?:ff|lz)(?:[\s\-/]|$)/i.test(name)
  ) {
    return { category: 'Freiwillige Feuerwehr', org: 'fw' };
  }
  if (
    hasFeuer ||
    /berufsfeuerwehr/i.test(name) ||
    /(?:^|[\s\-/])bf(?:[\s\-/]|$)/i.test(name)
  ) {
    return { category: 'Feuerwache', org: 'fw' };
  }
  if (
    hasRettung ||
    /(?:^|[\s\-/])(?:drk|asb|juh|mhd|brk)(?:[\s\-/]|$)/i.test(name)
  ) {
    return { category: 'Rettungswache', org: 'rd' };
  }
  if (/polizei|revier|kommissariat/i.test(name)) {
    return { category: 'Polizeiwache', org: 'pol' };
  }
  return { category: 'Sonstige Wache', org: 'sonstige' };
}

/**
 * Schritt 1 Parser: Liest alle Wachenpaare (<Wachenname> + <Level X>)
 * aus dem RescueOS "Wachen"-Tab.
 */
export function parseStationsBlock(stationsText: string): {
  header: FleetHeaderInfo;
  stations: ParsedStationItem[];
} {
  const header = extractHeaderInfo(stationsText);
  const lines = splitNonEmptyLines(stationsText);
  if (lines.length === 0) {
    return { header, stations: [] };
  }

  // Locate optional "Wachen (N)" heading and start after "Alle" (only if Alle appears before the first Level X line)
  let searchStart = 0;
  const wachenHeaderIdx = lines.findIndex((line) => /^Wachen\s*\(\d+\)$/i.test(line));
  if (wachenHeaderIdx >= 0) {
    searchStart = wachenHeaderIdx + 1;
  }

  const isInvalidStationCandidate = (line: string): boolean => {
    if (isUiNoiseLine(line)) return true;
    if (/^Level(?:[\s\u00A0]+\d+)?$/i.test(line)) return true;
    if (/^[+-]?\d[\d.,\s]*$/.test(line)) return true;
    if (/[€$£]|(?:\bEUR\b)/i.test(line)) return true;
    return false;
  };

  const firstLevelPairIdx = lines.findIndex(
    (line, idx) =>
      idx > searchStart &&
      /^Level[\s\u00A0]+(\d+)$/i.test(line) &&
      !isInvalidStationCandidate(lines[idx - 1])
  );
  const alleIdx = lines.findIndex(
    (line, idx) =>
      idx >= searchStart &&
      (firstLevelPairIdx < 0 || idx < firstLevelPairIdx) &&
      /^Alle$/i.test(line)
  );
  const startIdx = alleIdx >= 0 ? alleIdx + 1 : searchStart;

  const stations: ParsedStationItem[] = [];

  for (let i = startIdx; i < lines.length - 1; i++) {
    const candidateName = lines[i];
    const nextLine = lines[i + 1];
    const levelMatch = nextLine.match(/^Level[\s\u00A0]+(\d+)$/i);

    if (levelMatch && !isInvalidStationCandidate(candidateName)) {
      const { category, org } = classifyStationName(candidateName);
      stations.push({
        id: `st-${stations.length + 1}`,
        name: candidateName,
        level: Number.parseInt(levelMatch[1], 10),
        category,
        org,
        vehicleCount: 0,
        vehicles: [],
      });
      i += 1; // Consume the Level line
    }
  }

  return { header, stations };
}

interface VehiclePatternRule {
  typeCode: string;
  org: VehicleOrgId;
  regex: RegExp;
}

// Specific rules checked in order; supports both separated ("HLF 20", "GW-G")
// and concatenated ("HLF20", "GWG", "RTWRTW") tokens.
const VEHICLE_PATTERN_RULES: VehiclePatternRule[] = [
  // Rettungsdienst (checked early so RTW/NEF on a Feuerwache/Hospital always get org='rd')
  { typeCode: 'RTW', org: 'rd', regex: /RTW/i },
  { typeCode: 'NEF', org: 'rd', regex: /(?:^|[^a-zäöüß])NEF(?:[^a-zäöüß]|$)/i },
  { typeCode: 'KTW', org: 'rd', regex: /(?:^|[^a-zäöüß])KTW(?:[\s/-]*B)?(?:[^a-zäöüß]|$)/i },
  { typeCode: 'ITW', org: 'rd', regex: /(?:^|[^a-zäöüß])ITW(?:[^a-zäöüß]|$)/i },
  { typeCode: 'RTH', org: 'rd', regex: /(?:^|[^a-zäöüß])RTH(?:[^a-zäöüß]|$)/i },
  { typeCode: 'NAW', org: 'rd', regex: /(?:^|[^a-zäöüß])NAW(?:[^a-zäöüß]|$)/i },
  { typeCode: 'GW-San', org: 'rd', regex: /(?:^|[^a-zäöüß])GW[\s/-]*San(?:[^a-zäöüß]|$)/i },

  // Feuerwehr
  { typeCode: 'HLF 20', org: 'fw', regex: /HLF[\s/-]*20(?:[^0-9]|$)/i },
  { typeCode: 'HLF 10', org: 'fw', regex: /HLF[\s/-]*10(?:[^0-9]|$)/i },
  { typeCode: 'HLF', org: 'fw', regex: /(?:^|[^a-zäöüß])HLF(?:[^a-zäöüß]|$)/i },
  { typeCode: 'TLF 4000', org: 'fw', regex: /TLF[\s/-]*4000(?:[^0-9]|$)/i },
  { typeCode: 'TLF 3000', org: 'fw', regex: /TLF[\s/-]*3000(?:[^0-9]|$)/i },
  { typeCode: 'TLF', org: 'fw', regex: /(?:^|[^a-zäöüß])TLF(?:[^a-zäöüß]|$)/i },
  { typeCode: 'LF 20', org: 'fw', regex: /(?:^|[^a-zäöüß])LF[\s/-]*20(?:[^0-9]|$)/i },
  { typeCode: 'LF 10', org: 'fw', regex: /(?:^|[^a-zäöüß])LF[\s/-]*10(?:[^0-9]|$)/i },
  { typeCode: 'LF', org: 'fw', regex: /(?:^|[^a-zäöüß])LF(?:[^a-zäöüß]|$)/i },
  { typeCode: 'DLK 23', org: 'fw', regex: /DLK[\s/-]*23(?:[\s/-]*12)?(?:[^0-9]|$)/i },
  { typeCode: 'DLK', org: 'fw', regex: /(?:^|[^a-zäöüß])DLK(?:[^a-zäöüß]|$)/i },
  { typeCode: 'ELW 2', org: 'fw', regex: /ELW[\s/-]*2(?:[^0-9]|$)/i },
  { typeCode: 'ELW 1', org: 'fw', regex: /ELW[\s/-]*1(?:[^0-9]|$)/i },
  { typeCode: 'ELW', org: 'fw', regex: /(?:^|[^a-zäöüß])ELW(?:[^a-zäöüß]|$)/i },
  { typeCode: 'SW 2000', org: 'fw', regex: /(?:^|[^a-zäöüß])SW[\s/-]*2000(?:[^0-9]|$)/i },
  { typeCode: 'SW', org: 'fw', regex: /(?:^|[^a-zäöüß])SW(?:[^a-zäöüß]|$)/i },
  { typeCode: 'GW-G', org: 'fw', regex: /(?:^|[^a-zäöüß])GW[\s/-]*G(?:efahrgut)?(?:[^a-zäöüß]|$)/i },
  { typeCode: 'GW-A', org: 'fw', regex: /(?:^|[^a-zäöüß])GW[\s/-]*A(?:temschutz)?(?:[^a-zäöüß]|$)/i },
  { typeCode: 'GW-L', org: 'fw', regex: /(?:^|[^a-zäöüß])GW[\s/-]*L(?:[\s/-]*[12])?(?:[^a-zäöüß]|$)/i },
  { typeCode: 'GW-M', org: 'fw', regex: /(?:^|[^a-zäöüß])GW[\s/-]*M(?:ess)?(?:[^a-zäöüß]|$)/i },
  { typeCode: 'GW', org: 'fw', regex: /(?:^|[^a-zäöüß])GW(?:[^a-zäöüß]|$)/i },
  { typeCode: 'RW', org: 'fw', regex: /\bRW\b/i },
  { typeCode: 'MTW', org: 'fw', regex: /(?:^|[^a-zäöüß])MTW(?:[^a-zäöüß]|$)/i },
  { typeCode: 'KdoW', org: 'fw', regex: /(?:^|[^a-zäöüß])KdoW(?:[^a-zäöüß]|$)/i },

  // Polizei
  { typeCode: 'FuStW', org: 'pol', regex: /FuStW/i },
  { typeCode: 'GruKw', org: 'pol', regex: /GruKw/i },
  { typeCode: 'GefKw', org: 'pol', regex: /GefKw/i },
  { typeCode: 'LeBefKw', org: 'pol', regex: /LeBefKw/i },
  { typeCode: 'Polizei / Streifenwagen', org: 'pol', regex: /polizei|\bpony\b/i },
];

export function classifyVehicleCallsign(
  callsign: string,
  station?: Pick<ParsedStationItem, 'org' | 'category'> | null
): {
  typeCode: string;
  org: VehicleOrgId;
  isCustomNamed: boolean;
} {
  for (const rule of VEHICLE_PATTERN_RULES) {
    if (rule.regex.test(callsign)) {
      return {
        typeCode: rule.typeCode,
        org: rule.org,
        isCustomNamed: false,
      };
    }
  }

  // Numeric BOS radio callsign detection (e.g. "Fl ST 24/42-1", "Fl ST 8/11-1", "1/83-1")
  const hasFlPrefix = /(?:^|\s)(?:fl|florian)\b/i.test(callsign);
  const bosCodeMatch = callsign.match(
    /(?:^|\s|\b)\d{1,3}\/(\d{2})(?:[-\/]\d{1,2})?(?=$|\s|[^0-9])/i
  );

  if (bosCodeMatch) {
    const code = Number.parseInt(bosCodeMatch[1], 10);
    if (code === 82) {
      return { typeCode: 'NEF', org: 'rd', isCustomNamed: false };
    }
    if (code === 83) {
      return { typeCode: 'RTW', org: 'rd', isCustomNamed: false };
    }
    if (code === 85) {
      return { typeCode: 'KTW', org: 'rd', isCustomNamed: false };
    }

    // Apply Feuerwehr tactical radio codes unless this is a police patrol callsign on a Polizeiwache
    if (hasFlPrefix || station?.org !== 'pol') {
      if (code === 10 || code === 11 || code === 12) {
        return { typeCode: 'ELW', org: 'fw', isCustomNamed: false };
      }
      if (code === 14 || code === 19) {
        return { typeCode: 'MTW', org: 'fw', isCustomNamed: false };
      }
      if (code >= 21 && code <= 26) {
        return { typeCode: 'TLF', org: 'fw', isCustomNamed: false };
      }
      if (code === 30 || code === 33) {
        return { typeCode: 'DLK', org: 'fw', isCustomNamed: false };
      }
      if (code >= 40 && code <= 49) {
        return { typeCode: 'LF / HLF', org: 'fw', isCustomNamed: false };
      }
      if (code === 51 || code === 52) {
        return { typeCode: 'RW', org: 'fw', isCustomNamed: false };
      }
      if (code >= 55 && code <= 59) {
        return { typeCode: 'GW', org: 'fw', isCustomNamed: false };
      }
      if (code >= 60 && code <= 69) {
        return { typeCode: 'SW / Logistik', org: 'fw', isCustomNamed: false };
      }
    }
  }

  // Explicit "Fl" / "Florian" prefix always indicates Feuerwehr even without a standard tactical code
  if (hasFlPrefix) {
    return {
      typeCode: 'Feuerwehr-Fahrzeug',
      org: 'fw',
      isCustomNamed: true,
    };
  }

  // Explicit "Rettung" keyword in callsign overrides station context to RD
  if (/rettung/i.test(callsign)) {
    return {
      typeCode: 'Rettungsdienst (Sonstiges)',
      org: 'rd',
      isCustomNamed: true,
    };
  }

  const isPkw = /\bPKW\b/i.test(callsign);

  // Station context fallback
  if (station) {
    if (station.org === 'pol') {
      return {
        typeCode: 'Polizei / Streifenwagen',
        org: 'pol',
        isCustomNamed: false,
      };
    }
    if (station.org === 'klinik') {
      return {
        typeCode: 'Klinik-Einheit / Sonstiges',
        org: 'klinik',
        isCustomNamed: true,
      };
    }
    if (station.org === 'fw' || station.org === 'fw_rd') {
      return {
        typeCode: isPkw ? 'PKW / Zubringer' : 'Sonstiges (Eigenbezeichnung)',
        org: 'fw',
        isCustomNamed: true,
      };
    }
    if (station.org === 'rd') {
      return {
        typeCode: isPkw ? 'PKW / Zubringer' : 'Rettungsdienst (Eigenbezeichnung)',
        org: 'rd',
        isCustomNamed: true,
      };
    }
  }

  if (isPkw) {
    return {
      typeCode: 'PKW / Zubringer',
      org: 'sonstige',
      isCustomNamed: true,
    };
  }

  return {
    typeCode: 'Sonstiges (Eigenbezeichnung)',
    org: 'sonstige',
    isCustomNamed: true,
  };
}

export function isAvailableFmsStatus(status: string): boolean {
  const trimmed = status.trim();
  return trimmed === '1' || trimmed === '2';
}

/**
 * Gemeinsamer Result-Builder fuer den lokalen Parser und die Gemini-API-Route,
 * damit beide exakt dieselbe Datenstruktur erzeugen.
 */
export function buildParsedFleetResult(params: {
  source: 'local' | 'gemini';
  header: FleetHeaderInfo;
  stations: ParsedStationItem[];
  vehicles: ParsedVehicleItem[];
  customSummary?: string;
}): ParsedFleetResult {
  const { source, header, customSummary } = params;

  // Rebuild clean station copies with assigned vehicles
  const stationById = new Map<string, ParsedStationItem>();
  const stationByLower = new Map<string, ParsedStationItem>();

  const stations: ParsedStationItem[] = params.stations.map((st, idx) => {
    const cleanSt: ParsedStationItem = {
      id: st.id || `st-${idx + 1}`,
      name: st.name.trim(),
      level: typeof st.level === 'number' && Number.isFinite(st.level) ? st.level : null,
      category: st.category || classifyStationName(st.name).category,
      org: st.org || classifyStationName(st.name).org,
      vehicleCount: 0,
      vehicles: [],
    };
    stationById.set(cleanSt.id, cleanSt);
    stationByLower.set(cleanSt.name.toLowerCase(), cleanSt);
    return cleanSt;
  });

  const vehicles: ParsedVehicleItem[] = params.vehicles.map((v, idx) => {
    const matchedStation =
      (v.stationId ? stationById.get(v.stationId) : undefined) ??
      (v.stationName ? stationByLower.get(v.stationName.trim().toLowerCase()) : undefined);

    const cleanModules = Array.isArray(v.modules)
      ? Array.from(
          new Set(
            v.modules
              .filter((m): m is string => typeof m === 'string')
              .map((m) => m.trim())
              .filter(Boolean)
          )
        )
      : [];

    const item: ParsedVehicleItem = {
      id: v.id || `veh-${idx + 1}`,
      callsign: v.callsign.trim(),
      status: String(v.status ?? '2').trim().slice(0, 1) || '2',
      typeCode: v.typeCode.trim(),
      org: v.org,
      stationId: matchedStation?.id ?? null,
      stationName: matchedStation?.name ?? (v.stationName?.trim() || 'Nicht zugeordnet'),
      isCustomNamed: Boolean(v.isCustomNamed),
      modules: cleanModules,
    };

    if (matchedStation) {
      matchedStation.vehicles.push(item);
      matchedStation.vehicleCount = matchedStation.vehicles.length;
    }

    return item;
  });

  // Group vehicle types cleanly
  const groupMap = new Map<string, VehicleTypeGroup>();
  const statusBreakdown: Record<string, number> = {};
  const vehiclesByOrg: Record<VehicleOrgId, number> = {
    fw: 0,
    rd: 0,
    pol: 0,
    klinik: 0,
    sonstige: 0,
  };
  let computedAvailable = 0;
  let customNamedCount = 0;

  for (const v of vehicles) {
    vehiclesByOrg[v.org] += 1;
    statusBreakdown[v.status] = (statusBreakdown[v.status] ?? 0) + 1;
    const avail = isAvailableFmsStatus(v.status);
    if (avail) computedAvailable += 1;
    if (v.isCustomNamed) customNamedCount += 1;

    const gKey = `${v.isCustomNamed ? 'custom' : 'std'}::${v.org}::${v.typeCode}`;
    const existing = groupMap.get(gKey);
    if (existing) {
      existing.count += 1;
      if (avail) existing.availableCount += 1;
      if (
        existing.sampleCallsigns.length < 6 &&
        !existing.sampleCallsigns.includes(v.callsign)
      ) {
        existing.sampleCallsigns.push(v.callsign);
      }
    } else {
      groupMap.set(gKey, {
        id: `grp-${groupMap.size + 1}`,
        typeCode: v.typeCode,
        org: v.org,
        count: 1,
        availableCount: avail ? 1 : 0,
        isCustomNamed: v.isCustomNamed,
        sampleCallsigns: [v.callsign],
      });
    }
  }

  const vehicleTypeGroups = Array.from(groupMap.values()).sort((a, b) => {
    if (a.isCustomNamed !== b.isCustomNamed) return a.isCustomNamed ? 1 : -1;
    if (b.count !== a.count) return b.count - a.count;
    return a.typeCode.localeCompare(b.typeCode, 'de');
  });

  const stationsByOrg: Record<StationOrgId, number> = {
    fw: 0,
    rd: 0,
    pol: 0,
    klinik: 0,
    fw_rd: 0,
    sonstige: 0,
  };
  for (const st of stations) {
    stationsByOrg[st.org] += 1;
  }

  const vehicleCount = vehicles.length;
  const availableCount =
    vehicleCount > 0 ? computedAvailable : (header.reportedAvailableCount ?? 0);
  const unavailableCount = Math.max(0, vehicleCount - availableCount);

  let summary = customSummary?.trim() ?? '';
  if (!summary) {
    const parts: string[] = [];
    if (stations.length > 0) {
      parts.push(`${stations.length} ${stations.length === 1 ? 'Wache' : 'Wachen'}`);
    }
    if (vehicleCount > 0) {
      parts.push(
        `${vehicleCount} ${vehicleCount === 1 ? 'Fahrzeug' : 'Fahrzeuge'} (${availableCount}/${vehicleCount} verfügbar)`
      );
    }
    if (header.moneyDisplay) {
      parts.push(`Kontostand ${header.moneyDisplay}`);
    }
    summary =
      parts.length > 0
        ? `Auswertung abgeschlossen: ${parts.join(', ')}.`
        : 'Keine Wachen oder Fahrzeuge im eingefügten Text erkannt.';
  }

  return {
    source,
    summary: summary.replace(/\s*—\s*/g, ': '),
    header,
    stations,
    vehicles,
    vehicleTypeGroups,
    totals: {
      stationCount: stations.length,
      vehicleCount,
      availableCount,
      unavailableCount,
      statusBreakdown,
      stationsByOrg,
      vehiclesByOrg,
      customNamedCount,
    },
  };
}

/**
 * Vollstaendiger 2-Schritte-Parser fuer RescueOS: kombiniert "Wachen" (Schritt 1)
 * und "Fahrzeuge" (Schritt 2) in einer konsistenten Auswertung.
 */
export function parseFleetImport(
  stationsText: string,
  vehiclesText: string
): ParsedFleetResult {
  const step1 = parseStationsBlock(stationsText);
  const step2Header = extractHeaderInfo(vehiclesText);
  const mergedHeader = mergeHeaderInfo(step1.header, step2Header);

  const stations: ParsedStationItem[] = step1.stations.map((st) => ({
    ...st,
    vehicles: [],
    vehicleCount: 0,
  }));
  const stationsByLower = new Map<string, ParsedStationItem[]>();
  for (const st of stations) {
    const key = st.name.toLowerCase();
    const list = stationsByLower.get(key) ?? [];
    list.push(st);
    stationsByLower.set(key, list);
  }
  const duplicateCursor = new Map<string, number>();

  const vehicles: ParsedVehicleItem[] = [];
  const vehLines = splitNonEmptyLines(vehiclesText);

  if (vehLines.length > 0) {
    let searchStart = 0;
    const vehHeaderIdx = vehLines.findIndex((line) =>
      /^Fahrzeuge\s*\(.+\)$/i.test(line)
    );
    if (vehHeaderIdx >= 0) {
      searchStart = vehHeaderIdx + 1;
    }

    const alleIdx = vehLines.findIndex(
      (line, idx) => idx >= searchStart && /^Alle$/i.test(line)
    );
    const startIdx = alleIdx >= 0 ? alleIdx + 1 : searchStart;

    let currentStation: ParsedStationItem | null = null;

    for (let i = startIdx; i < vehLines.length; i++) {
      const line = vehLines[i];
      const lower = line.toLowerCase();

      // 1. Exact station match from Step 1 (cycles through duplicate-named stations cleanly)
      const knownList = stationsByLower.get(lower);
      if (knownList && knownList.length > 0) {
        const cursorIdx = duplicateCursor.get(lower) ?? 0;
        const matched = knownList[Math.min(cursorIdx, knownList.length - 1)];
        duplicateCursor.set(lower, cursorIdx + 1);
        currentStation = matched;
        continue;
      }

      if (isUiNoiseLine(line)) {
        continue;
      }

      // 2. Single-digit FMS status line (0-9) followed by vehicle callsign
      if (/^[0-9]$/.test(line) && i + 1 < vehLines.length) {
        const nextLine = vehLines[i + 1];
        if (
          nextLine &&
          !isUiNoiseLine(nextLine) &&
          !stationsByLower.has(nextLine.toLowerCase()) &&
          !/^[0-9]$/.test(nextLine)
        ) {
          const classified = classifyVehicleCallsign(nextLine, currentStation);
          vehicles.push({
            id: `veh-${vehicles.length + 1}`,
            callsign: nextLine,
            status: line,
            typeCode: classified.typeCode,
            org: classified.org,
            stationId: currentStation?.id ?? null,
            stationName: currentStation?.name ?? 'Nicht zugeordnet',
            isCustomNamed: classified.isCustomNamed,
          });
          i += 1; // Consume callsign line
          continue;
        }
      }

      // 3. Fallback station detection (when Step 1 was empty or a station only appears in Step 2):
      // A non-digit line immediately followed by a single-digit FMS status (0-9) and a valid callsign.
      if (
        !/^[0-9]$/.test(line) &&
        !FILTER_CHIP_NOISE.test(line) &&
        i + 2 < vehLines.length &&
        /^[0-9]$/.test(vehLines[i + 1]) &&
        !isUiNoiseLine(vehLines[i + 2]) &&
        !/^[0-9]$/.test(vehLines[i + 2])
      ) {
        const existingList = stationsByLower.get(lower);
        if (existingList && existingList.length > 0) {
          currentStation = existingList[0];
        } else {
          const { category, org } = classifyStationName(line);
          const created: ParsedStationItem = {
            id: `st-${stations.length + 1}`,
            name: line,
            level: null,
            category,
            org,
            vehicleCount: 0,
            vehicles: [],
          };
          stations.push(created);
          stationsByLower.set(lower, [created]);
          currentStation = created;
        }
      }
    }
  }

  return buildParsedFleetResult({
    source: 'local',
    header: mergedHeader,
    stations,
    vehicles,
  });
}

/**
 * Live-Vorschau fuer Schritt 1 ("Wachen") direkt unter dem Eingabefeld.
 */
export function buildStationsLivePreview(stationsText: string): StationsPreviewInfo {
  const { header, stations } = parseStationsBlock(stationsText);
  const parts: string[] = [];

  if (stations.length > 0) {
    parts.push(`${stations.length} ${stations.length === 1 ? 'Wache' : 'Wachen'}`);
  }
  if (header.moneyDisplay) {
    parts.push(`Kontostand ${header.moneyDisplay}`);
  }
  if (header.dailyCostsDisplay) {
    parts.push(`Tägl. Kosten ${header.dailyCostsDisplay}`);
  }
  if (header.dispatchLevelDisplay) {
    parts.push(header.dispatchLevelDisplay);
  }

  let summaryText = '';
  if (parts.length === 1) {
    summaryText = `${parts[0]} erkannt`;
  } else if (parts.length > 1) {
    const last = parts[parts.length - 1];
    summaryText = `${parts.slice(0, -1).join(', ')} und ${last} erkannt`;
  }

  return {
    header,
    stations,
    summaryText,
  };
}

/**
 * Live-Vorschau fuer Schritt 2 ("Fahrzeuge") inklusive Zuordnung zu Schritt 1.
 */
export function buildVehiclesLivePreview(
  stationsText: string,
  vehiclesText: string
): VehiclesPreviewInfo {
  const step1 = parseStationsBlock(stationsText);
  const step1Names = new Set(step1.stations.map((s) => s.name.toLowerCase()));
  const parsed = parseFleetImport(stationsText, vehiclesText);

  const matchedToStep1Count = parsed.vehicles.filter(
    (v) => v.stationName && step1Names.has(v.stationName.toLowerCase())
  ).length;
  const autoDetectedStationsCount = parsed.stations.filter(
    (s) => !step1Names.has(s.name.toLowerCase())
  ).length;

  let summaryText = '';
  if (parsed.totals.vehicleCount > 0) {
    const base = `${parsed.totals.vehicleCount} ${
      parsed.totals.vehicleCount === 1 ? 'Fahrzeug' : 'Fahrzeuge'
    } (${parsed.totals.availableCount}/${parsed.totals.vehicleCount} verfügbar) erkannt`;

    if (step1.stations.length > 0 && matchedToStep1Count > 0) {
      summaryText = `${base} und den Wachen aus Schritt 1 zugeordnet`;
    } else if (parsed.stations.length > 0) {
      summaryText = `${base} auf ${parsed.stations.length} ${
        parsed.stations.length === 1 ? 'erkannter Wache' : 'erkannten Wachen'
      }`;
    } else {
      summaryText = base;
    }
  }

  return {
    header: parsed.header,
    vehicleCount: parsed.totals.vehicleCount,
    availableCount: parsed.totals.availableCount,
    matchedToStep1Count,
    autoDetectedStationsCount,
    summaryText,
  };
}

/**
 * Prueft, ob eine Wache zum ausgewaehlten Organisations-Filter passt.
 * Eine "Feuer- & Rettungswache" (fw_rd) passt sowohl zu "fw" als auch zu "rd".
 */
export function stationMatchesOrgFilter(
  stationOrg: StationOrgId,
  filter: FilterOrgId
): boolean {
  if (filter === 'all') return true;
  if (stationOrg === filter) return true;
  if (stationOrg === 'fw_rd' && (filter === 'fw' || filter === 'rd')) return true;
  return false;
}
