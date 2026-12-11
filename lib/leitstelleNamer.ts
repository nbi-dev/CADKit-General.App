/**
 * Automatische Leitstellen-Benennung anhand importierter Wachen und Fahrzeuge.
 * Filtert BOS-Organisations- und Strukturwoerter heraus, erkennt deutsche Staedte,
 * Landkreise sowie Kfz-/BOS-Kreiskuerzel und liefert realistische Leitstellennamen.
 */

export interface NamerStationInput {
  name: string;
}

export interface NamerVehicleInput {
  callsign: string;
  stationName?: string;
}

const STOP_WORDS = new Set<string>([
  'feuerwehr',
  'freiwillige',
  'freiwilligen',
  'berufsfeuerwehr',
  'feuerwache',
  'feuerwehrwache',
  'hauptfeuerwache',
  'hauptwache',
  'feuer',
  'feuer-und',
  'und',
  'rettungswache',
  'rettungsdienstwache',
  'rettungsdienst',
  'rettung',
  'notarztstandort',
  'notarzt',
  'polizeiwache',
  'polizeirevier',
  'polizeikommissariat',
  'polizeidirektion',
  'polizeiinspektion',
  'polizeipräsidium',
  'polizei',
  'revier',
  'kommissariat',
  'klinik',
  'kliniken',
  'klinikum',
  'hospital',
  'krankenhaus',
  'uniklinik',
  'universitätsklinikum',
  'medizin',
  'medizinisches',
  'zentrum',
  'wache',
  'standort',
  'dienststelle',
  'zug',
  'löschzug',
  'löschgruppe',
  'ortsfeuerwehr',
  'stadtteil',
  'abteilung',
  'einheit',
  'gruppe',
  'basis',
  'stützpunkt',
  'lz',
  'lg',
  'of',
  'ofw',
  'ff',
  'ffw',
  'bf',
  'fw',
  'rd',
  'pol',
  'drk',
  'asb',
  'juh',
  'mhd',
  'brk',
  'thw',
  'dlrg',
  'florian',
  'fl',
  'rotkreuz',
  'sama',
  'akkon',
  'johannes',
  'christoph',
  'kater',
  'heros',
  'pelikan',
  'pony',
  'streife',
  'rtw',
  'rtwrtw',
  'nef',
  'ktw',
  'itw',
  'naw',
  'rth',
  'hlf',
  'lf',
  'tlf',
  'dlk',
  'elw',
  'rw',
  'sw',
  'gw',
  'gwg',
  'gwa',
  'gwl',
  'gwm',
  'mtw',
  'kdow',
  'tsf',
  'mlf',
  'wlf',
  'fustw',
  'grukw',
  'gefkw',
  'lebefkw',
  'pkw',
  'lkw',
  'level',
  'st',
  'sankt',
  'elisabeth',
  'marien',
  'josef',
  'joseph',
  'franziskus',
  'vinzenz',
  'katholisches',
  'evangelisches',
  'nord',
  'süd',
  'ost',
  'west',
  'mitte',
  'stadt',
  'stadtmitte',
  'innenstadt',
  'altstadt',
  'neustadt',
  'am',
  'an',
  'der',
  'die',
  'das',
  'im',
  'in',
  'zu',
  'zur',
  'zum',
  'bei',
  'von',
  'für',
  'mit',
  'ohne',
  'reserve',
  'sonstige',
  'sonstiges',
  'ändern',
  'r',
]);

// Town -> District (Landkreis) mapping for realistic Kreis-Leitstellen
const TOWN_TO_DISTRICT: Record<string, string> = {
  // Kreis Steinburg (SH)
  oelixdorf: 'Kreis Steinburg',
  breitenburg: 'Kreis Steinburg',
  münsterdorf: 'Kreis Steinburg',
  altenmoor: 'Kreis Steinburg',
  itzehoe: 'Kreis Steinburg',
  glückstadt: 'Kreis Steinburg',
  wilster: 'Kreis Steinburg',
  kellinghusen: 'Kreis Steinburg',
  hohenlockstedt: 'Kreis Steinburg',
  lägerdorf: 'Kreis Steinburg',
  krempe: 'Kreis Steinburg',
  horst: 'Kreis Steinburg',
  brokdorf: 'Kreis Steinburg',
  wewelsfleth: 'Kreis Steinburg',
  beidenfleth: 'Kreis Steinburg',
  dägeling: 'Kreis Steinburg',
  heiligenstedten: 'Kreis Steinburg',
  hohenaspe: 'Kreis Steinburg',
  neuenbrook: 'Kreis Steinburg',
  rethwisch: 'Kreis Steinburg',
  steinburg: 'Kreis Steinburg',

  // Kreis Pinneberg (SH)
  pinneberg: 'Pinneberg',
  elmshorn: 'Pinneberg',
  wedel: 'Pinneberg',
  uetersen: 'Pinneberg',
  quickborn: 'Pinneberg',
  halstenbek: 'Pinneberg',
  rellingen: 'Pinneberg',
  tornesch: 'Pinneberg',
  barmstedt: 'Pinneberg',
  schenefeld: 'Pinneberg',

  // Kreis Steinfurt (NRW)
  steinfurt: 'Kreis Steinfurt',
  rheine: 'Kreis Steinfurt',
  ibbenbüren: 'Kreis Steinfurt',
  emsdetten: 'Kreis Steinfurt',
  greven: 'Kreis Steinfurt',
  ochtrup: 'Kreis Steinfurt',
  lengerich: 'Kreis Steinfurt',

  // Kreis Warendorf (NRW) — keep Beckum directly as Beckum if dominant, map villages if spread
  neubeckum: 'Beckum',
  vellern: 'Beckum',
  roland: 'Beckum',
};

// Known German major cities, towns, and federal states (canonical casing)
const KNOWN_PLACES: Record<string, string> = {
  berlin: 'Berlin',
  hamburg: 'Hamburg',
  münchen: 'München',
  köln: 'Köln',
  frankfurt: 'Frankfurt',
  stuttgart: 'Stuttgart',
  düsseldorf: 'Düsseldorf',
  leipzig: 'Leipzig',
  dortmund: 'Dortmund',
  essen: 'Essen',
  bremen: 'Bremen',
  dresden: 'Dresden',
  hannover: 'Hannover',
  nürnberg: 'Nürnberg',
  duisburg: 'Duisburg',
  bochum: 'Bochum',
  wuppertal: 'Wuppertal',
  bielefeld: 'Bielefeld',
  bonn: 'Bonn',
  münster: 'Münster',
  mannheim: 'Mannheim',
  karlsruhe: 'Karlsruhe',
  augsburg: 'Augsburg',
  wiesbaden: 'Wiesbaden',
  mönchengladbach: 'Mönchengladbach',
  gelsenkirchen: 'Gelsenkirchen',
  aachen: 'Aachen',
  braunschweig: 'Braunschweig',
  kiel: 'Kiel',
  chemnitz: 'Chemnitz',
  halle: 'Halle',
  magdeburg: 'Magdeburg',
  freiburg: 'Freiburg',
  krefeld: 'Krefeld',
  mainz: 'Mainz',
  lübeck: 'Lübeck',
  erfurt: 'Erfurt',
  oberhausen: 'Oberhausen',
  rostock: 'Rostock',
  kassel: 'Kassel',
  hagen: 'Hagen',
  potsdam: 'Potsdam',
  saarbrücken: 'Saarbrücken',
  hamm: 'Hamm',
  ludwigshafen: 'Ludwigshafen',
  mülheim: 'Mülheim',
  oldenburg: 'Oldenburg',
  osnabrück: 'Osnabrück',
  leverkusen: 'Leverkusen',
  solingen: 'Solingen',
  darmstadt: 'Darmstadt',
  heidelberg: 'Heidelberg',
  herne: 'Herne',
  neuss: 'Neuss',
  regensburg: 'Regensburg',
  paderborn: 'Paderborn',
  ingolstadt: 'Ingolstadt',
  offenbach: 'Offenbach',
  fürth: 'Fürth',
  würzburg: 'Würzburg',
  ulm: 'Ulm',
  heilbronn: 'Heilbronn',
  pforzheim: 'Pforzheim',
  wolfsburg: 'Wolfsburg',
  göttingen: 'Göttingen',
  bottrop: 'Bottrop',
  reutlingen: 'Reutlingen',
  koblenz: 'Koblenz',
  bremerhaven: 'Bremerhaven',
  recklinghausen: 'Recklinghausen',
  erlangen: 'Erlangen',
  jena: 'Jena',
  remscheid: 'Remscheid',
  trier: 'Trier',
  salzgitter: 'Salzgitter',
  moers: 'Moers',
  siegen: 'Siegen',
  hildesheim: 'Hildesheim',
  cottbus: 'Cottbus',
  gütersloh: 'Gütersloh',
  beckum: 'Beckum',
  ahlen: 'Ahlen',
  warendorf: 'Warendorf',
  oelde: 'Oelde',
  ennigerloh: 'Ennigerloh',
  pinneberg: 'Pinneberg',
  flensburg: 'Flensburg',
  neumünster: 'Neumünster',
  norderstedt: 'Norderstedt',
  stade: 'Stade',
  lüneburg: 'Lüneburg',
  celle: 'Celle',
  unna: 'Unna',
  soest: 'Soest',
  lippstadt: 'Lippstadt',
  arnsberg: 'Arnsberg',
  iserlohn: 'Iserlohn',
  minden: 'Minden',
  detmold: 'Detmold',
  düren: 'Düren',
  wesel: 'Wesel',
  kleve: 'Kleve',
  viersen: 'Viersen',
  borken: 'Borken',
  coesfeld: 'Coesfeld',
  schleswig: 'Schleswig-Holstein',
  bayern: 'Bayern',
  nrw: 'Nordrhein-Westfalen',
  hessen: 'Hessen',
  sachsen: 'Sachsen',
  niedersachsen: 'Niedersachsen',
  brandenburg: 'Brandenburg',
  thüringen: 'Thüringen',
  saarland: 'Saarland',
};

// BOS / Kfz district short codes (matched uppercase or after Fl/Florian/Rettung)
const DISTRICT_CODE_MAP: Record<string, string> = {
  IZ: 'Kreis Steinburg',
  PI: 'Pinneberg',
  SE: 'Kreis Segeberg',
  OD: 'Kreis Stormarn',
  RZ: 'Herzogtum Lauenburg',
  NF: 'Nordfriesland',
  HEI: 'Dithmarschen',
  PLÖ: 'Kreis Plön',
  OH: 'Ostholstein',
  SL: 'Schleswig-Flensburg',
  WAF: 'Kreis Warendorf',
  HAM: 'Hamm',
  LEV: 'Leverkusen',
  HH: 'Hamburg',
  HB: 'Bremen',
  KI: 'Kiel',
  HL: 'Lübeck',
  FL: 'Flensburg',
  NMS: 'Neumünster',
  DO: 'Dortmund',
  MS: 'Münster',
  BI: 'Bielefeld',
  BN: 'Bonn',
  AC: 'Aachen',
  DD: 'Dresden',
  RE: 'Kreis Recklinghausen',
  UN: 'Kreis Unna',
  EN: 'Ennepe-Ruhr-Kreis',
  ME: 'Kreis Mettmann',
  GL: 'Rheinisch-Bergischer Kreis',
  GM: 'Oberbergischer Kreis',
  SU: 'Rhein-Sieg-Kreis',
  BM: 'Rhein-Erft-Kreis',
  BOR: 'Kreis Borken',
  COE: 'Kreis Coesfeld',
  GT: 'Kreis Gütersloh',
  PB: 'Kreis Paderborn',
  SO: 'Kreis Soest',
  HSK: 'Hochsauerlandkreis',
  MK: 'Märkischer Kreis',
  OE: 'Kreis Olpe',
  SI: 'Siegen-Wittgenstein',
  STD: 'Landkreis Stade',
  LG: 'Landkreis Lüneburg',
};

function tokenizeText(input: string): string[] {
  return input
    .replace(/[()[\],.:;!?/\\+&]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0);
}

function isPureNumberOrCode(token: string): boolean {
  if (/^\d+$/.test(token)) return true;
  if (/^\d+[-/]\d+/.test(token)) return true;
  if (/^(?:hlf|lf|tlf|dlk|elw|sw|gw|rw|rtw|nef|ktw)\d*$/i.test(token)) return true;
  return false;
}

function capitalizePlace(token: string): string {
  if (!token) return token;
  return token
    .split('-')
    .map((part) =>
      part.length > 0
        ? part.charAt(0).toUpperCase() + part.slice(1).toLowerCase()
        : part
    )
    .join('-');
}

/**
 * Generiert automatisch den realistischsten Leitstellennamen aus Wachen und Fahrzeugen.
 */
export function generateLeitstelleName(
  stations: NamerStationInput[],
  vehicles: NamerVehicleInput[],
  slotNumber = 1
): string {
  const fallback = `Leitstelle ${slotNumber}`;
  if (stations.length === 0 && vehicles.length === 0) {
    return fallback;
  }

  const placeCounts = new Map<string, number>();
  const districtCounts = new Map<string, number>();
  const codeCounts = new Map<string, number>();
  let stCodeCount = 0;
  let steinburgTownHits = 0;
  let steinfurtTownHits = 0;

  const addScore = (map: Map<string, number>, key: string, weight: number) => {
    map.set(key, (map.get(key) ?? 0) + weight);
  };

  const inspectText = (text: string, weight: number, isCallsign: boolean) => {
    // Check explicit radio district codes after "Fl" or "Florian" (e.g. "Fl ST 24/42-1", "Fl PI 10/44-1")
    const radioCodeMatch = text.match(/\b(?:Fl|Florian|Rettung|Rotkreuz|Akkon|Sama)\s+([A-ZÄÖÜ]{2,3})\b/);
    if (radioCodeMatch) {
      const code = radioCodeMatch[1].toUpperCase();
      if (code === 'ST') {
        stCodeCount += weight;
      } else if (DISTRICT_CODE_MAP[code]) {
        addScore(codeCounts, DISTRICT_CODE_MAP[code], weight);
      }
    }

    const tokens = tokenizeText(text);
    for (const rawToken of tokens) {
      if (isPureNumberOrCode(rawToken)) continue;

      // Uppercase 2-3 char Kfz/BOS district codes in station names or callsigns
      if (/^[A-ZÄÖÜ]{2,3}$/.test(rawToken)) {
        const upper = rawToken.toUpperCase();
        if (upper === 'ST' && !/\bst\./i.test(text)) {
          stCodeCount += weight;
          continue;
        }
        if (
          DISTRICT_CODE_MAP[upper] &&
          upper !== 'FL' &&
          upper !== 'LG' &&
          !STOP_WORDS.has(upper.toLowerCase())
        ) {
          addScore(codeCounts, DISTRICT_CODE_MAP[upper], weight);
          continue;
        }
      }

      const lower = rawToken.toLowerCase();
      if (lower.length < 3 || STOP_WORDS.has(lower)) continue;

      // Compound hyphenated names like "St. Elisabeth-Hospital" -> strip Hospital/Klinik parts
      if (
        /(?:hospital|klinik|krankenhaus|feuerwehr|feuerwache|rettungswache|polizeiwache|wache)$/i.test(
          lower
        )
      ) {
        continue;
      }

      const mappedDistrict = TOWN_TO_DISTRICT[lower];
      if (mappedDistrict) {
        addScore(districtCounts, mappedDistrict, weight);
        if (mappedDistrict === 'Kreis Steinburg') steinburgTownHits += weight;
        if (mappedDistrict === 'Kreis Steinfurt') steinfurtTownHits += weight;
        if (mappedDistrict === 'Beckum') {
          addScore(placeCounts, 'Beckum', weight);
        }
      }

      const knownPlace = KNOWN_PLACES[lower];
      if (knownPlace) {
        addScore(placeCounts, knownPlace, weight * 1.4);
        continue;
      }

      // Skip noisy short callsign tokens that aren't known places
      if (isCallsign && rawToken.length <= 3) continue;

      // Keep capitalized proper place candidates from station names and callsigns
      if (/^[A-ZÄÖÜ][a-zäöüß-]+$/.test(rawToken)) {
        const canonical = capitalizePlace(rawToken);
        addScore(placeCounts, canonical, weight);
      }
    }
  };

  // Stations carry stronger geographic signal than individual vehicle callsigns
  for (const st of stations) {
    if (st.name) inspectText(st.name, 3, false);
  }
  for (const v of vehicles) {
    if (v.callsign) inspectText(v.callsign, 1, true);
  }

  // Disambiguate BOS code "ST": Steinburg vs. Steinfurt
  if (stCodeCount > 0) {
    if (steinburgTownHits > 0 || (steinfurtTownHits === 0 && stCodeCount >= 2)) {
      addScore(districtCounts, 'Kreis Steinburg', stCodeCount * 1.5);
    } else if (steinfurtTownHits > 0) {
      addScore(districtCounts, 'Kreis Steinfurt', stCodeCount * 1.5);
    }
  }

  // Fold district code hits into districtCounts
  for (const [dist, score] of codeCounts.entries()) {
    addScore(districtCounts, dist, score * 1.5);
  }

  const sortedDistricts = Array.from(districtCounts.entries()).sort(
    (a, b) => b[1] - a[1]
  );
  const sortedPlaces = Array.from(placeCounts.entries()).sort(
    (a, b) => b[1] - a[1]
  );

  // 1. Strong recognized Landkreis / District (e.g. Kreis Steinburg, Pinneberg)
  if (sortedDistricts.length > 0) {
    const [topDistrict, topDistrictScore] = sortedDistricts[0];
    const topPlaceScore = sortedPlaces[0]?.[1] ?? 0;
    const topPlaceName = sortedPlaces[0]?.[0] ?? '';

    // If a recognized Landkreis clearly explains the stations/codes (and isn't just Beckum -> Beckum)
    if (
      topDistrict !== topPlaceName &&
      topDistrictScore >= Math.max(4, topPlaceScore * 0.85)
    ) {
      return `Leitstelle ${topDistrict}`;
    }
  }

  // 2. Dominant city / town
  if (sortedPlaces.length > 0) {
    const [topPlace, topScore] = sortedPlaces[0];
    const totalPlaceScore = sortedPlaces.reduce((sum, [, sc]) => sum + sc, 0);
    const dominanceRatio = totalPlaceScore > 0 ? topScore / totalPlaceScore : 1;

    // Widely scattered across 4+ distinct places without a single dominant city -> "& Umland"
    if (sortedPlaces.length >= 4 && dominanceRatio < 0.42 && topScore >= 3) {
      return `Leitstelle ${topPlace} & Umland`;
    }

    return `Leitstelle ${topPlace}`;
  }

  // 3. Fallback to any detected district code
  if (sortedDistricts.length > 0) {
    return `Leitstelle ${sortedDistricts[0][0]}`;
  }

  return fallback;
}
