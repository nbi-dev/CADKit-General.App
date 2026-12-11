/**
 * Ebene-1 Client-Suche (lokale JSON- & Szenario-Suche) sowie reine
 * Demo-Funkrufnamen-Generierung für das CADKit Wiki.
 */

import wikiIndexRaw from '@/data/wikiIndex.json';
import {
  WIKI_STATE_RULES_DEMO,
  type WikiOrgId,
  type WikiSectionId,
} from '@/data/wikiData';

export interface WikiIndexEntry {
  id: string;
  title: string;
  sectionId: WikiSectionId;
  category: string;
  summary: string;
  keywords: string[];
  sampleQuestions: string[];
  contentSnippet: string;
}

export interface WikiSearchHit {
  entry: WikiIndexEntry;
  score: number;
  matchedTerms: string[];
}

export const WIKI_INDEX: WikiIndexEntry[] = wikiIndexRaw as WikiIndexEntry[];

const GERMAN_STOPWORDS = new Set([
  'der',
  'die',
  'das',
  'den',
  'dem',
  'des',
  'ein',
  'eine',
  'einen',
  'einem',
  'einer',
  'eines',
  'und',
  'oder',
  'ist',
  'sind',
  'war',
  'wie',
  'was',
  'wer',
  'wo',
  'welche',
  'welcher',
  'welches',
  'für',
  'fuer',
  'mit',
  'von',
  'im',
  'in',
  'am',
  'an',
  'auf',
  'zu',
  'zum',
  'zur',
  'bei',
  'nach',
  'über',
  'ueber',
  'es',
  'ich',
  'man',
  'mir',
  'mich',
  'hat',
  'haben',
  'wird',
  'werden',
  'kann',
  'gibt',
  'sich',
  'funktioniert',
  'bedeutet',
]);

export function normalizeGermanQuery(input: string): string {
  return input
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenizeWikiQuery(query: string): string[] {
  const normalized = normalizeGermanQuery(query);
  if (!normalized) return [];

  const rawTokens = normalized.split(/[\s-]+/).filter((t) => t.length > 0);
  const meaningful = rawTokens.filter(
    (token) =>
      !GERMAN_STOPWORDS.has(token) && (token.length >= 2 || /^\d$/.test(token))
  );

  // If user entered only short/stopword words, fall back to raw tokens
  return meaningful.length > 0 ? meaningful : rawTokens;
}

/**
 * Scores and ranks entries in WIKI_INDEX against a user query.
 * Pure, deterministic, zero external dependencies.
 */
export function searchWikiIndex(
  query: string,
  entries: WikiIndexEntry[] = WIKI_INDEX,
  limit = 6
): WikiSearchHit[] {
  const cleanQuery = query.trim();
  if (!cleanQuery) return [];

  const normalizedQuery = normalizeGermanQuery(cleanQuery);
  const tokens = tokenizeWikiQuery(cleanQuery);
  if (tokens.length === 0) return [];

  const hits: WikiSearchHit[] = [];

  for (const entry of entries) {
    let score = 0;
    const matchedTerms = new Set<string>();

    const titleNorm = normalizeGermanQuery(entry.title);
    const summaryNorm = normalizeGermanQuery(entry.summary);
    const snippetNorm = normalizeGermanQuery(entry.contentSnippet);
    const categoryNorm = normalizeGermanQuery(entry.category);
    const keywordsNorm = entry.keywords.map(normalizeGermanQuery);
    const questionsNorm = entry.sampleQuestions.map(normalizeGermanQuery);

    // Strong boost for exact or close sample-question match
    for (const q of questionsNorm) {
      if (q === normalizedQuery) {
        score += 90;
      } else if (q.includes(normalizedQuery) || normalizedQuery.includes(q)) {
        score += 48;
      }
    }

    // Full phrase match in title or keywords
    if (titleNorm.includes(normalizedQuery)) {
      score += 45;
    }
    if (keywordsNorm.some((kw) => kw === normalizedQuery)) {
      score += 55;
    }

    for (const token of tokens) {
      let tokenMatched = false;

      // Exact keyword hit
      if (keywordsNorm.some((kw) => kw === token)) {
        score += 28;
        tokenMatched = true;
      } else if (keywordsNorm.some((kw) => kw.includes(token) || (token.length >= 4 && token.includes(kw) && kw.length >= 3))) {
        score += 18;
        tokenMatched = true;
      }

      // Title match
      if (titleNorm.includes(token)) {
        score += 24;
        tokenMatched = true;
      }

      // Category match
      if (categoryNorm.includes(token)) {
        score += 12;
        tokenMatched = true;
      }

      // Summary / snippet / sample question match
      if (summaryNorm.includes(token)) {
        score += 11;
        tokenMatched = true;
      }
      if (snippetNorm.includes(token)) {
        score += 8;
        tokenMatched = true;
      }
      if (questionsNorm.some((q) => q.includes(token))) {
        score += 14;
        tokenMatched = true;
      }

      if (tokenMatched) {
        matchedTerms.add(token);
      }
    }

    // Multi-term coverage bonus
    if (tokens.length > 1 && matchedTerms.size === tokens.length) {
      score += 20;
    }

    if (score > 0) {
      hits.push({
        entry,
        score,
        matchedTerms: Array.from(matchedTerms),
      });
    }
  }

  return hits
    .sort((a, b) => b.score - a.score || a.entry.title.localeCompare(b.entry.title, 'de'))
    .slice(0, limit);
}

export interface CallsignInput {
  org: WikiOrgId;
  stateId: string;
  stationName: string;
  stationNumber: string;
  vehicleTypeCode: string;
  vehicleNumber: string;
}

export interface CallsignResult {
  callsign: string;
  formula: string;
  parts: Array<{ label: string; value: string; explanation: string }>;
}

/**
 * Generates a structured Demo callsign according to the selected state rule.
 */
export function generateDemoCallsign(input: CallsignInput): CallsignResult {
  const rule =
    WIKI_STATE_RULES_DEMO.find((s) => s.id === input.stateId) ??
    WIKI_STATE_RULES_DEMO[0];

  const prefix = rule.prefixes[input.org];
  const city = (input.stationName.trim() || rule.sampleCity).replace(/\s+/g, ' ');
  const stationNum = input.stationNumber.trim() || '01';
  const vehicleType = input.vehicleTypeCode.trim() || 'HLF20';
  const vehicleNum = input.vehicleNumber.trim() || '01';

  let callsign: string;
  if (rule.id === 'be') {
    callsign = `${prefix} ${stationNum} ${vehicleType} ${vehicleNum}`;
  } else if (rule.id === 'bw') {
    callsign = `${prefix} ${city} ${stationNum}/${vehicleType}-${vehicleNum}`;
  } else {
    callsign = `${prefix} ${city} ${stationNum}${rule.separator}${vehicleType}${rule.separator}${vehicleNum}`;
  }

  const parts: CallsignResult['parts'] = [
    {
      label: 'Organisations-Rufname',
      value: prefix,
      explanation: 'Kennzeichnet die jeweilige BOS-Organisation im gewählten Bundesland.',
    },
    ...(rule.id !== 'be'
      ? [
          {
            label: 'Ort / Kreis',
            value: city,
            explanation: 'Name der Gemeinde, Stadt oder des Landkreises der Leitstelle.',
          },
        ]
      : []),
    {
      label: 'Wachenkennung',
      value: stationNum,
      explanation: 'Nummer der Feuer-, Rettungs- oder Polizeiwache im Zuständigkeitsbereich.',
    },
    {
      label: 'Fahrzeugtyp',
      value: vehicleType,
      explanation: 'Taktikkennung oder Kurzbezeichnung des gewählten Einsatzmittels.',
    },
    {
      label: 'Laufende Nummer',
      value: vehicleNum,
      explanation: 'Unterscheidet mehrere baugleiche Fahrzeuge am selben Standort.',
    },
  ];

  return {
    callsign,
    formula: rule.formula,
    parts,
  };
}

export interface CallsignBatchRowInput {
  id: string;
  org: WikiOrgId;
  vehicleTypeCode: string;
  vehicleLabel: string;
  mode: 'count' | 'start';
  count: number;
  startNumber: number;
}

export interface GeneratedCallsignItem {
  id: string;
  rowId: string;
  org: WikiOrgId;
  vehicleTypeCode: string;
  vehicleLabel: string;
  vehicleNumber: string;
  callsign: string;
}

/**
 * Generates a full batch of callsigns for multiple station vehicles at once.
 */
export function generateCallsignBatch(params: {
  stateId: string;
  stationName: string;
  stationNumber: string;
  rows: CallsignBatchRowInput[];
}): GeneratedCallsignItem[] {
  const items: GeneratedCallsignItem[] = [];

  for (const row of params.rows) {
    const safeCount =
      row.mode === 'count'
        ? Math.max(1, Math.min(25, Math.floor(row.count || 1)))
        : 1;
    const baseStart = Math.max(1, Math.min(99, Math.floor(row.startNumber || 1)));

    for (let i = 0; i < safeCount; i += 1) {
      const numVal = row.mode === 'count' ? baseStart + i : baseStart;
      const paddedNum = String(numVal).padStart(2, '0');
      const generated = generateDemoCallsign({
        org: row.org,
        stateId: params.stateId,
        stationName: params.stationName,
        stationNumber: params.stationNumber,
        vehicleTypeCode: row.vehicleTypeCode,
        vehicleNumber: paddedNum,
      });

      items.push({
        id: `${row.id}-${paddedNum}-${i}`,
        rowId: row.id,
        org: row.org,
        vehicleTypeCode: row.vehicleTypeCode,
        vehicleLabel: cleanProductDisplayText(row.vehicleLabel),
        vehicleNumber: paddedNum,
        callsign: generated.callsign,
      });
    }
  }

  return items;
}

/**
 * Strips visible "(Demo)", "Demo-" prefixes, and em-dashes from internal data strings
 * so the UI presents a clean, finished product surface without altering data files.
 */
export function cleanProductDisplayText(text: string): string {
  return text
    .replace(/\s*\(Demo\)/gi, '')
    .replace(/\bDemo-Werte\s+/gi, '')
    .replace(/\bDemo-Wert\s+/gi, '')
    .replace(/\bDemo-Struktur\b/gi, 'Übersicht')
    .replace(/\bDemo-Katalog\b/gi, 'Katalog')
    .replace(/\bDemo-Systematik\b/gi, 'Systematik')
    .replace(/\bDemo-Übersicht\b/gi, 'Übersicht')
    .replace(/\bDemo-Kategorien\b/gi, 'Kategorien')
    .replace(/\bDemo-Fahrzeuge\b/gi, 'Fahrzeuge')
    .replace(/\bDemo-Funkrufnamen\b/gi, 'Funkrufnamen')
    .replace(/\bDemo-Funkrufname\b/gi, 'Funkrufname')
    .replace(/\bDemo-([A-ZÄÖÜ])/g, '$1')
    .replace(/\s*—\s*/g, ': ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

