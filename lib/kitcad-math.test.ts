import test from 'node:test';
import assert from 'node:assert/strict';
import {
  POLYGON_STAGES,
  evaluatePolygonBudget,
  evaluateInsolvency,
  evaluateHoseLine,
  auditModuleSlots,
  formatCurrencyDE,
  formatAreaDE,
  formatPercentDE,
  formatLengthDE,
  formatFlowDE,
} from './kitcad-math';
import {
  BERLIN_CENTER,
  BERLIN_SECTORS,
  BERLIN_SECTOR_DIVIDERS,
  BERLIN_MAJOR_STATIONS,
  DEFAULT_CARTO_API_KEY,
  resolveCartoApiKey,
  buildCartoVoyagerTileUrl,
  buildCartoDarkMatterTileUrl,
  buildCartoPositronTileUrl,
  buildCartoVoyagerVectorStyleUrl,
} from './berlin-map-data';
import {
  computeSphericalPolygonAreaKm2,
  createStagePolygonRing,
  parseOverpassElementsToStations,
  computeResponseEstimate,
  formatDurationDE,
  buildWorkspaceGeoJson,
  escapeHtml,
} from './gis-math';
import {
  decodeBase64Utf8,
  stripMarkdownHtmlComments,
  sortGithubContents,
  parseGithubBreadcrumbs,
  formatBytesDE,
  detectFileKind,
} from './github-explorer';
import {
  searchWikiIndex,
  generateDemoCallsign,
  generateCallsignBatch,
  cleanProductDisplayText,
  WIKI_INDEX,
} from './wikiSearch';
import {
  WIKI_DEMO_VEHICLES,
  WIKI_ORG_CARDS,
  WIKI_STATE_RULES_DEMO,
} from '../data/wikiData';
import {
  buildParsedFleetResult,
  parseFleetImport,
  parseGermanMoneyValue,
  buildStationsLivePreview,
  buildVehiclesLivePreview,
  stationMatchesOrgFilter,
} from './fleetParser';
import {
  STORAGE_KEYS,
  inspectCurrentStorage,
  buildSelectiveBackup,
  parseAndValidateBackup,
  applySelectiveBackup,
  clearStorageSection,
  clearAllCadkitData,
  formatBackupFilename,
  formatBytesKb,
  type StorageLike,
} from './backupManager';
import { generateLeitstelleName } from './leitstelleNamer';
import {
  FLEET_STATION_KINDS,
  GAME_PHASES,
  MAP_STATION_KINDS,
  PLANNER_VEHICLES,
  TACTICAL_FOCUSES,
} from '../data/plannerData';
import {
  computeCoverageMetrics,
  findOptimalNextStation,
  buildStationFleetRecommendation,
  formatFleetRecommendationText,
  haversineDistanceKm,
} from './stationPlanner';

test('DIN-5008 formatters output exact German punctuation and units', () => {
  assert.equal(formatCurrencyDE(140000), '140.000\u00A0€');
  assert.equal(formatCurrencyDE(-50000), '-50.000\u00A0€');
  assert.equal(formatCurrencyDE(142500, true), '+142.500\u00A0€');
  assert.equal(formatAreaDE(642.8, 1), '642,8\u00A0km²');
  assert.equal(formatPercentDE(94.2), '94,2\u00A0%');
  assert.equal(formatLengthDE(550), '550\u00A0m');
  assert.equal(formatFlowDE(200), '200\u00A0L/min');
});

test('Polygon stage table matches 90 % minimum thresholds for Stufe 1, 2, and 7', () => {
  const s1 = POLYGON_STAGES.find((s) => s.stage === 1)!;
  const s2 = POLYGON_STAGES.find((s) => s.stage === 2)!;
  const s7 = POLYGON_STAGES.find((s) => s.stage === 7)!;

  assert.equal(s1.radiusKm, 5);
  assert.equal(s1.minAreaKm2, 70.69);

  assert.equal(s2.radiusKm, 10);
  assert.equal(s2.minAreaKm2, 282.74);

  assert.equal(s7.radiusKm, 35);
  assert.equal(s7.minAreaKm2, 3463.61);
});

test('evaluatePolygonBudget detects safe, warning, and disqualified polygons', () => {
  const safe = evaluatePolygonBudget(2, 298.0);
  assert.equal(safe.status, 'safe');
  assert.equal(safe.ratioPercent >= 93, true);

  const warning = evaluatePolygonBudget(2, 286.0);
  assert.equal(warning.status, 'warning');

  const disqualified = evaluatePolygonBudget(2, 270.0);
  assert.equal(disqualified.status, 'disqualified');
  assert.equal(disqualified.deltaKm2 < 0, true);
});

test('evaluateInsolvency computes dispo buffer, org bonus, rest mode, and critical days', () => {
  const res = evaluateInsolvency({
    balanceEur: 92500,
    dailyUpkeepEur: 17500,
    dailyLoanRateEur: 0,
    orgBonusPercent: 0,
    restModeActive: false,
  });

  assert.equal(res.dispoBufferEur, 142500);
  assert.equal(res.netDailyBalanceEur, -17500);
  assert.equal(res.daysToInsolvency, 8);
  assert.equal(res.status, 'solvent');

  const critical = evaluateInsolvency({
    balanceEur: -35000,
    dailyUpkeepEur: 15000,
    dailyLoanRateEur: 0,
    orgBonusPercent: 0,
    restModeActive: false,
  });
  assert.equal(critical.dispoBufferEur, 15000);
  assert.equal(critical.daysToInsolvency, 1);
  assert.equal(critical.status, 'critical');

  const paused = evaluateInsolvency({
    balanceEur: 10000,
    dailyUpkeepEur: 15000,
    dailyLoanRateEur: 0,
    orgBonusPercent: 0,
    restModeActive: true,
  });
  assert.equal(paused.effectiveDailyCostEur, 0);
  assert.equal(paused.daysToInsolvency, null);
  assert.equal(paused.status, 'solvent');
});

test('evaluateHoseLine halves reach for double-line setup', () => {
  const doubleLine = evaluateHoseLine({
    totalHoseLengthM: 550,
    doubleLine: true,
    flowRateLMin: 200,
    pumpPressureBar: 8,
  });
  assert.equal(doubleLine.effectiveRadiusM, 275);
  assert.equal(doubleLine.bHoseCount20m, 28);
  assert.equal(doubleLine.boosterPumpNeeded, false);

  const singleLine = evaluateHoseLine({
    totalHoseLengthM: 550,
    doubleLine: false,
    flowRateLMin: 200,
    pumpPressureBar: 8,
  });
  assert.equal(singleLine.effectiveRadiusM, 550);
});

test('auditModuleSlots flags GW-G 2-slot overflow conflicts', () => {
  const conflict = auditModuleSlots(2, ['CSA-Satz', 'Dekon-P', 'Mess-Kit']);
  assert.equal(conflict.hasConflict, true);
  assert.equal(conflict.remainingSlots, -1);

  const valid = auditModuleSlots(2, ['CSA-Satz', 'Dekon-P']);
  assert.equal(valid.hasConflict, false);
  assert.equal(valid.remainingSlots, 0);
});

test('Berlin Hero map defines 3 sectors and 3 major Berlin BOS stations', () => {
  assert.equal(BERLIN_SECTORS.length, 3);
  assert.equal(BERLIN_SECTOR_DIVIDERS.length, 2);
  assert.equal(BERLIN_MAJOR_STATIONS.length, 3);

  const orgs = new Set(BERLIN_MAJOR_STATIONS.map((s) => s.org));
  assert.equal(orgs.has('FW'), true);
  assert.equal(orgs.has('POL'), true);
  assert.equal(orgs.has('RD'), true);

  // Confirm all stations sit inside greater Berlin latitude/longitude bounds
  for (const s of BERLIN_MAJOR_STATIONS) {
    assert.ok(s.lat > 52.35 && s.lat < 52.68);
    assert.ok(s.lon > 13.1 && s.lon < 13.7);
  }
  assert.ok(BERLIN_CENTER[0] > 52.45 && BERLIN_CENTER[0] < 52.56);
});

test('CARTO key resolver formats Dark Matter, Positron @2x, and Voyager URLs', () => {
  assert.equal(resolveCartoApiKey(undefined), DEFAULT_CARTO_API_KEY);
  assert.equal(resolveCartoApiKey('   '), DEFAULT_CARTO_API_KEY);
  assert.equal(resolveCartoApiKey(' custom_key_123 '), 'custom_key_123');

  assert.equal(
    buildCartoDarkMatterTileUrl(resolveCartoApiKey(undefined)),
    `https://basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png?key=${DEFAULT_CARTO_API_KEY}`
  );
  assert.equal(
    buildCartoPositronTileUrl('my_key'),
    'https://basemaps.cartocdn.com/light_all/{z}/{x}/{y}@2x.png?key=my_key'
  );
  assert.equal(
    buildCartoVoyagerTileUrl(resolveCartoApiKey(undefined)),
    `https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png?key=${DEFAULT_CARTO_API_KEY}`
  );
  assert.equal(
    buildCartoVoyagerVectorStyleUrl('my_key'),
    'https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json?key=my_key'
  );
});

test('Geodesic spherical area matches Rescue Operator stage circle areas accurately', () => {
  // Stage 1: 5 km radius -> full circle ~ 78.54 km²
  const ringS1 = createStagePolygonRing(52.52, 13.405, 5, 36, 1.0);
  const areaS1 = computeSphericalPolygonAreaKm2(ringS1);
  assert.ok(areaS1 > 77.0 && areaS1 < 79.5, `Expected ~78.54 km², got ${areaS1}`);

  // Stage 3: 15 km radius -> full circle ~ 706.86 km²
  const ringS3 = createStagePolygonRing(51.756, 8.04, 15, 36, 1.0);
  const areaS3 = computeSphericalPolygonAreaKm2(ringS3);
  assert.ok(areaS3 > 698 && areaS3 < 714, `Expected ~706.86 km², got ${areaS3}`);

  assert.equal(computeSphericalPolygonAreaKm2([[52.5, 13.4], [52.51, 13.41]]), 0);
});

test('Overpass parser classifies FW/FF/RD/POL, deduplicates nearby node+way, and escapes HTML', () => {
  const stations = parseOverpassElementsToStations([
    {
      type: 'way',
      id: 289448248,
      center: { lat: 51.7565, lon: 8.0326 },
      tags: {
        amenity: 'fire_station',
        name: 'Freiwillige Feuerwehr Beckum',
        'addr:street': 'Kettelerstraße',
        'addr:housenumber': '12',
        'addr:city': 'Beckum',
      },
    },
    {
      // Duplicate node 20m away for same station
      type: 'node',
      id: 999111,
      lat: 51.7566,
      lon: 8.0327,
      tags: { amenity: 'fire_station' },
    },
    {
      type: 'node',
      id: 100200,
      lat: 51.752,
      lon: 8.044,
      tags: { amenity: 'hospital', name: 'St. Elisabeth-Hospital' },
    },
    {
      type: 'node',
      id: 100300,
      lat: 51.758,
      lon: 8.037,
      tags: { amenity: 'police', name: 'Polizeiwache Beckum' },
    },
  ]);

  assert.equal(stations.length, 3);
  const fw = stations.find((s) => s.org === 'FW')!;
  assert.equal(fw.isVolunteer, true);
  assert.equal(fw.responseDelaySec, 210);
  assert.equal(fw.address, 'Kettelerstraße 12, Beckum');
  assert.equal(fw.osmId, 'way/289448248');

  assert.equal(escapeHtml('<script>"alert"</script>'), '&lt;script&gt;&quot;alert&quot;&lt;/script&gt;');
});

test('OSRM response estimator applies Sonderrechte and FF-Ausrückzeit accurately and exports valid GeoJSON', () => {
  const bf = computeResponseEstimate(4200, 360, false, true, true);
  assert.equal(bf.adjustedDriveSec, 288);
  assert.equal(bf.dispatchDelaySec, 45);
  assert.equal(bf.totalArrivalSec, 333);
  assert.equal(bf.withinEightMin, true);
  assert.equal(formatDurationDE(bf.totalArrivalSec), '5:33\u00A0Min.');

  const ff = computeResponseEstimate(4200, 360, true, true, false);
  assert.equal(ff.adjustedDriveSec, 360);
  assert.equal(ff.dispatchDelaySec, 210);
  assert.equal(ff.totalArrivalSec, 570);
  assert.equal(ff.withinEightMin, false);

  const ring = createStagePolygonRing(52.52, 13.405, 5, 6, 0.98);
  const geo = JSON.parse(
    buildWorkspaceGeoJson(ring, [], {
      stage: 1,
      areaKm2: 75.2,
      ratioPercent: 95.7,
      regionName: 'Berlin',
    })
  );
  assert.equal(geo.type, 'FeatureCollection');
  assert.equal(geo.features.length, 1);
  assert.equal(geo.features[0].geometry.type, 'Polygon');
});

test('GitHub Explorer helpers decode UTF-8 base64, sort dirs before files, and parse paths', () => {
  const encoded = Buffer.from('# CADKit Übersicht — Größe & Prüfung\n', 'utf-8').toString('base64');
  assert.equal(decodeBase64Utf8(encoded), '# CADKit Übersicht — Größe & Prüfung\n');

  const sorted = sortGithubContents([
    { type: 'file', name: 'README.md' },
    { type: 'dir', name: 'src' },
    { type: 'file', name: '.gitignore' },
    { type: 'dir', name: 'app' },
  ]);
  assert.deepEqual(
    sorted.map((item) => item.name),
    ['app', 'src', '.gitignore', 'README.md']
  );

  assert.deepEqual(parseGithubBreadcrumbs('components/docs/reader'), [
    { label: 'components', path: 'components' },
    { label: 'docs', path: 'components/docs' },
    { label: 'reader', path: 'components/docs/reader' },
  ]);

  assert.equal(formatBytesDE(512), '512 B');
  assert.equal(formatBytesDE(2048), '2,0\u00A0KB');
  assert.equal(detectFileKind('README.md'), 'markdown');
  assert.equal(detectFileKind('Navbar.tsx'), 'code');
  assert.equal(detectFileKind('logo.png'), 'binary');
  assert.equal(detectFileKind('LICENSE'), 'text');

  const mdWithComments =
    '# Fahrzeuge\n<!-- interner Vorlagenkommentar -->\nText\n<!--\nmehrzeiliger\nKommentar\n-->\nEnde';
  assert.equal(
    stripMarkdownHtmlComments(mdWithComments),
    '# Fahrzeuge\n\nText\n\nEnde'
  );
});

test('Level-1 Wiki search ranks HLF, Status 2, NRW, and non-public queries accurately', () => {
  const hlfHits = searchWikiIndex('Was kostet ein HLF?');
  assert.ok(hlfHits.length > 0);
  assert.equal(hlfHits[0].entry.id, 'vehicle-fw-hlf20');

  const statusHits = searchWikiIndex('Wie funktioniert Status 2?');
  assert.ok(statusHits.length > 0);
  assert.equal(statusHits[0].entry.id, 'knowledge-fms-status');

  const nrwHits = searchWikiIndex('Funkrufnamen in NRW');
  assert.ok(nrwHits.length > 0);
  assert.equal(nrwHits[0].entry.id, 'assistant-callsign-guide');

  const disclaimerHits = searchWikiIndex('Welche Daten sind nicht öffentlich?');
  assert.ok(disclaimerHits.length > 0);
  assert.equal(disclaimerHits[0].entry.id, 'article-methodology');

  assert.deepEqual(searchWikiIndex('   '), []);
});

test('Demo callsign generator formats NRW, Bayern, and Berlin schemas cleanly', () => {
  const nrw = generateDemoCallsign({
    org: 'fw',
    stateId: 'nrw',
    stationName: 'Beckum',
    stationNumber: '01',
    vehicleTypeCode: 'HLF20',
    vehicleNumber: '01',
  });
  assert.equal(nrw.callsign, 'Florian Beckum 01-HLF20-01');
  assert.equal(nrw.parts.length, 5);

  const by = generateDemoCallsign({
    org: 'rd',
    stateId: 'by',
    stationName: 'München',
    stationNumber: '71',
    vehicleTypeCode: 'RTW',
    vehicleNumber: '02',
  });
  assert.equal(by.callsign, 'Rotkreuz München 71/RTW/02');

  const be = generateDemoCallsign({
    org: 'fw',
    stateId: 'be',
    stationName: 'Mitte',
    stationNumber: '1100',
    vehicleTypeCode: 'LHF',
    vehicleNumber: '1',
  });
  assert.equal(be.callsign, 'Florian Berlin 1100 LHF 1');
  assert.equal(be.parts.length, 4);
});

test('cleanProductDisplayText strips all Demo markers and em-dashes from internal data', () => {
  const allStrings = [
    ...WIKI_ORG_CARDS.map((c) => c.description),
    ...WIKI_DEMO_VEHICLES.flatMap((v) => [
      v.name,
      v.description,
      ...v.compatibleModules.flatMap((m) => [m.name, m.summary, ...(m.conflictWith ?? [])]),
    ]),
    ...WIKI_STATE_RULES_DEMO.flatMap((s) => [s.name, s.exampleSummary]),
    ...WIKI_INDEX.flatMap((e) => [e.title, e.summary, e.contentSnippet]),
  ];

  for (const raw of allStrings) {
    const cleaned = cleanProductDisplayText(raw);
    assert.equal(/\bdemo\b/i.test(cleaned), false, `Unexpected Demo token in: ${cleaned}`);
    assert.equal(cleaned.includes('—'), false, `Unexpected em-dash in: ${cleaned}`);
  }
});

test('generateCallsignBatch generates consecutive numbered callsigns across multiple vehicles', () => {
  const batch = generateCallsignBatch({
    stateId: 'nrw',
    stationName: 'Beckum',
    stationNumber: '01',
    rows: [
      {
        id: 'r1',
        org: 'fw',
        vehicleTypeCode: 'HLF20',
        vehicleLabel: 'HLF 20',
        mode: 'count',
        count: 2,
        startNumber: 1,
      },
      {
        id: 'r2',
        org: 'rd',
        vehicleTypeCode: 'RTW',
        vehicleLabel: 'RTW',
        mode: 'start',
        count: 1,
        startNumber: 4,
      },
    ],
  });

  assert.equal(batch.length, 3);
  assert.equal(batch[0].callsign, 'Florian Beckum 01-HLF20-01');
  assert.equal(batch[1].callsign, 'Florian Beckum 01-HLF20-02');
  assert.equal(batch[2].callsign, 'Rettung Beckum 01-RTW-04');
});

test('parseGermanMoneyValue handles Mio, Tsd, exact Euro, and negative daily costs', () => {
  assert.equal(parseGermanMoneyValue('2,4 Mio €'), 2400000);
  assert.equal(parseGermanMoneyValue('850 Tsd €'), 850000);
  assert.equal(parseGermanMoneyValue('125.000 €'), 125000);
  assert.equal(parseGermanMoneyValue('-124.450 €'), -124450);
  assert.equal(parseGermanMoneyValue(''), null);
});

test('parseFleetImport parses real RescueOS 2-step stations and vehicles accurately', () => {
  const stationsCopy = `
x2
0
© OpenStreetMap contributors © CARTO
Leitstelle besetzen
Feedback Button
Dein Geld
2,4 Mio €
Tägl. Kosten
-124.450 €
Level
2
RescueOS
Leitstellenübersicht
Einsätze
Wachen
Fahrzeuge
Wachen (7)
Wache, Fahrzeug, Rufzeichen, Modul suchen...
Alle
Feuer- und Rettungswache Beckum
Level 2
Freiwillige Feuerwehr Neubeckum
Level 1
Feuerwache Roland
Level 1
DRK Rettungswache Ost
Level 1
Polizeiwache Beckum
Level 1
St. Elisabeth-Hospital Beckum
Level 1
Standort Reserve Nord
Level 1
  `;

  const vehiclesCopy = `
x2
0
© OpenStreetMap contributors © CARTO
Leitstelle besetzen
Feedback Button
Dein Geld
2,4 Mio €
Tägl. Kosten
-124.450 €
Level
2
RescueOS
Leitstellenübersicht
Einsätze
Wachen
Fahrzeuge
Fahrzeuge (10/12 verfügbar)
Suche nach Wache, Fahrzeug oder Rufzeichen …
Alle
Feuer- und Rettungswache Beckum
2
Florian Beckum 1 HLF 20 1
2
Florian Beckum 1 ELW 1 1
3
Florian Beckum 1 GWG 1
2
Rettung Beckum 1 RTW 4
Freiwillige Feuerwehr Neubeckum
2
Florian Neubeckum LF20 1
2
PKW
DRK Rettungswache Ost
2
RTWRTW
1
Rettung Ost NEF 1
Polizeiwache Beckum
2
Pony 13/31
2
Streife 13/32
St. Elisabeth-Hospital Beckum
2
R
6
ÄNDERN
  `;

  const step1Preview = buildStationsLivePreview(stationsCopy);
  assert.equal(step1Preview.stations.length, 7);
  assert.equal(step1Preview.header.moneyDisplay, '2,4 Mio €');
  assert.equal(step1Preview.header.moneyEur, 2400000);
  assert.equal(step1Preview.header.dailyCostsDisplay, '-124.450 €');
  assert.equal(step1Preview.header.dailyCostsEur, -124450);
  assert.equal(step1Preview.header.dispatchLevel, 2);
  assert.equal(
    step1Preview.summaryText,
    '7 Wachen, Kontostand 2,4 Mio €, Tägl. Kosten -124.450 € und Level 2 erkannt'
  );

  const parsed = parseFleetImport(stationsCopy, vehiclesCopy);
  assert.equal(parsed.totals.stationCount, 7);
  assert.equal(parsed.totals.vehicleCount, 12);
  assert.equal(parsed.totals.availableCount, 10);
  assert.equal(parsed.totals.unavailableCount, 2);
  assert.equal(parsed.totals.statusBreakdown['2'], 9);
  assert.equal(parsed.totals.statusBreakdown['1'], 1);
  assert.equal(parsed.totals.statusBreakdown['3'], 1);
  assert.equal(parsed.totals.statusBreakdown['6'], 1);

  // Station classifications
  const frw = parsed.stations.find((s) => s.name === 'Feuer- und Rettungswache Beckum')!;
  assert.equal(frw.category, 'Feuer- & Rettungswache');
  assert.equal(frw.org, 'fw_rd');
  assert.equal(frw.level, 2);
  assert.equal(frw.vehicleCount, 4);
  assert.equal(stationMatchesOrgFilter(frw.org, 'fw'), true);
  assert.equal(stationMatchesOrgFilter(frw.org, 'rd'), true);
  assert.equal(stationMatchesOrgFilter(frw.org, 'pol'), false);

  const ff = parsed.stations.find((s) => s.name === 'Freiwillige Feuerwehr Neubeckum')!;
  assert.equal(ff.category, 'Freiwillige Feuerwehr');
  assert.equal(ff.org, 'fw');

  const hospital = parsed.stations.find((s) => s.name === 'St. Elisabeth-Hospital Beckum')!;
  assert.equal(hospital.category, 'Krankenhaus / Klinik');
  assert.equal(hospital.org, 'klinik');
  assert.equal(hospital.vehicleCount, 2);

  // Vehicle classifications & overrides
  const rtwOnFrw = frw.vehicles.find((v) => v.callsign === 'Rettung Beckum 1 RTW 4')!;
  assert.equal(rtwOnFrw.typeCode, 'RTW');
  assert.equal(rtwOnFrw.org, 'rd');

  const gwg = frw.vehicles.find((v) => v.callsign === 'Florian Beckum 1 GWG 1')!;
  assert.equal(gwg.typeCode, 'GW-G');
  assert.equal(gwg.org, 'fw');

  const doubleRtw = parsed.vehicles.find((v) => v.callsign === 'RTWRTW')!;
  assert.equal(doubleRtw.typeCode, 'RTW');
  assert.equal(doubleRtw.org, 'rd');

  const pkwOnFf = ff.vehicles.find((v) => v.callsign === 'PKW')!;
  assert.equal(pkwOnFf.org, 'fw');
  assert.equal(pkwOnFf.typeCode, 'PKW / Zubringer');
  assert.equal(pkwOnFf.isCustomNamed, true);

  const polStation = parsed.stations.find((s) => s.name === 'Polizeiwache Beckum')!;
  assert.equal(polStation.vehicles.length, 2);
  assert.equal(polStation.vehicles[0].org, 'pol');
  assert.equal(polStation.vehicles[0].typeCode, 'Polizei / Streifenwagen');
  assert.equal(polStation.vehicles[1].org, 'pol');
  assert.equal(polStation.vehicles[1].typeCode, 'Polizei / Streifenwagen');

  const klinikCustom = hospital.vehicles.find((v) => v.callsign === 'ÄNDERN')!;
  assert.equal(klinikCustom.org, 'klinik');
  assert.equal(klinikCustom.typeCode, 'Klinik-Einheit / Sonstiges');
  assert.equal(klinikCustom.isCustomNamed, true);

  // Total vehicles across type groups equals exact vehicle count (zero vehicles lost)
  const groupedSum = parsed.vehicleTypeGroups.reduce((sum, g) => sum + g.count, 0);
  assert.equal(groupedSum, 12);

  const step2Preview = buildVehiclesLivePreview(stationsCopy, vehiclesCopy);
  assert.equal(step2Preview.vehicleCount, 12);
  assert.equal(step2Preview.availableCount, 10);
  assert.equal(step2Preview.matchedToStep1Count, 12);
  assert.ok(step2Preview.summaryText.includes('12 Fahrzeuge (10/12 verfügbar)'));
});

test('parseFleetImport auto-detects stations from Step 2 when Step 1 is left empty', () => {
  const vehiclesOnly = `
Fahrzeuge (3/3 verfügbar)
Alle
Polizeiwache Mitte
2
Pony 11/10
2
FuStW 11/12
Rettungswache West
2
Rettung West RTW 1
  `;

  const parsed = parseFleetImport('', vehiclesOnly);
  assert.equal(parsed.totals.stationCount, 2);
  assert.equal(parsed.totals.vehicleCount, 3);
  assert.equal(parsed.totals.vehiclesByOrg.pol, 2);
  assert.equal(parsed.totals.vehiclesByOrg.rd, 1);
  assert.equal(parsed.stations[0].name, 'Polizeiwache Mitte');
  assert.equal(parsed.stations[0].vehicleCount, 2);
});

test('plannerData contains zero Demo labels, zero em-dashes, and valid radii/costs', () => {
  const allCopy = [
    ...MAP_STATION_KINDS.flatMap((k) => [k.label, k.description]),
    ...FLEET_STATION_KINDS.flatMap((k) => [k.label, k.description]),
    ...GAME_PHASES.flatMap((p) => [p.label, p.description]),
    ...TACTICAL_FOCUSES.flatMap((f) => [f.label, f.description]),
    ...PLANNER_VEHICLES.flatMap((v) => [
      v.code,
      v.name,
      v.defaultRationale,
      ...v.recommendedModules,
      ...v.capabilities,
    ]),
  ];

  for (const str of allCopy) {
    assert.equal(/\bdemo\b|platzhalter/i.test(str), false, `Unexpected placeholder word in: ${str}`);
    assert.equal(str.includes('—'), false, `Unexpected em-dash in: ${str}`);
  }

  assert.ok(
    MAP_STATION_KINDS.find((k) => k.id === 'bf')!.coverageRadiusKm >
      MAP_STATION_KINDS.find((k) => k.id === 'ff')!.coverageRadiusKm
  );
  for (const v of PLANNER_VEHICLES) {
    assert.ok(v.purchaseCostEur > 0);
    assert.ok(v.dailyUpkeepEur > 0);
  }
});

test('stationPlanner coverage grid and optimal gap-finder improve coverage cleanly inside stage radius', () => {
  const center: [number, number] = [52.52, 13.405];
  const stageRadiusKm = 10;

  const emptyCov = computeCoverageMetrics(center, stageRadiusKm, []);
  assert.equal(emptyCov.byOrg.fw, 0);
  assert.equal(emptyCov.byOrg.rd, 0);
  assert.equal(emptyCov.byOrg.pol, 0);
  assert.ok(emptyCov.totalGridPoints > 200);

  const initialStations = [
    {
      id: 'st-1',
      name: 'Berufsfeuerwehr Südwest',
      kind: 'bf' as const,
      lat: 52.475,
      lon: 13.33,
    },
  ];

  const afterOne = computeCoverageMetrics(center, stageRadiusKm, initialStations);
  assert.ok(afterOne.byOrg.fw > 10 && afterOne.byOrg.fw < 40);
  assert.equal(afterOne.byOrg.rd, 0);
  assert.equal(afterOne.byOrg.pol, 0);

  const suggestion = findOptimalNextStation(
    center,
    stageRadiusKm,
    initialStations,
    'fw',
    'bf'
  );
  assert.equal(suggestion.org, 'fw');
  assert.equal(suggestion.recommendedKind, 'bf');
  assert.ok(suggestion.projectedCoveragePercent > suggestion.currentCoveragePercent);
  assert.ok(suggestion.gainPercent > 10);
  assert.ok(
    haversineDistanceKm(center[0], center[1], suggestion.lat, suggestion.lon) <=
      stageRadiusKm
  );
  assert.equal(suggestion.rationale.includes('—'), false);
});

test('buildStationFleetRecommendation generates exact slots, supports manual overrides, and formats plain text', () => {
  const rec = buildStationFleetRecommendation({
    stationKind: 'combined_fw_rd',
    slotCount: 6,
    phase: 'growth',
    focus: 'balanced',
  });

  assert.equal(rec.slots.length, 6);
  assert.ok(rec.totalPurchaseCostEur > 500000);
  assert.ok(rec.totalDailyUpkeepEur > 1000);
  assert.ok(rec.capabilities.includes('Brand'));
  assert.ok(rec.capabilities.includes('Notfallrettung'));

  const customized = buildStationFleetRecommendation({
    stationKind: 'combined_fw_rd',
    slotCount: 6,
    phase: 'growth',
    focus: 'balanced',
    manualOverrides: { 6: 'gwg' },
  });
  assert.equal(customized.slots[5].vehicle.id, 'gwg');
  assert.equal(customized.slots[5].isCustomized, true);
  assert.ok(customized.capabilities.includes('Gefahrgut'));

  const textExport = formatFleetRecommendationText(customized, 'Hauptwache Mitte');
  assert.ok(textExport.includes('Hauptwache Mitte'));
  assert.ok(textExport.includes('Stellplatz 6: GW-G'));
  assert.equal(textExport.includes('—'), false);
  assert.equal(/\bdemo\b/i.test(textExport), false);
});

test('generateLeitstelleName detects cities, Kreis Steinburg, Pinneberg, Umland, and slot fallback', () => {
  assert.equal(
    generateLeitstelleName(
      [
        { name: 'Feuer- und Rettungswache Beckum' },
        { name: 'Freiwillige Feuerwehr Neubeckum' },
        { name: 'Polizeiwache Beckum' },
      ],
      [{ callsign: 'Florian Beckum 1 HLF 20 1' }],
      1
    ),
    'Leitstelle Beckum'
  );

  assert.equal(
    generateLeitstelleName(
      [
        { name: 'Freiwillige Feuerwehr Oelixdorf' },
        { name: 'Freiwillige Feuerwehr Breitenburg' },
        { name: 'Freiwillige Feuerwehr Münsterdorf' },
        { name: 'Freiwillige Feuerwehr Altenmoor' },
      ],
      [
        { callsign: 'Fl ST 24/42-1' },
        { callsign: 'Fl ST 8/11-1' },
        { callsign: 'Fl ST 12/44-1' },
      ],
      2
    ),
    'Leitstelle Kreis Steinburg'
  );

  assert.equal(
    generateLeitstelleName(
      [{ name: 'FF PI Mitte' }, { name: 'Rettungswache PI Ost' }],
      [{ callsign: 'Fl PI 10/44-1' }, { callsign: 'Fl PI 20/83-1' }],
      3
    ),
    'Leitstelle Pinneberg'
  );

  assert.equal(
    generateLeitstelleName([{ name: 'Berufsfeuerwehr Hamburg Wache 11' }], [], 1),
    'Leitstelle Hamburg'
  );
  assert.equal(
    generateLeitstelleName([{ name: 'Feuerwache Leverkusen' }], [], 1),
    'Leitstelle Leverkusen'
  );
  assert.equal(
    generateLeitstelleName([{ name: 'Feuer- und Rettungswache Hamm' }], [], 1),
    'Leitstelle Hamm'
  );

  // Widely scattered towns -> "& Umland"
  assert.equal(
    generateLeitstelleName(
      [
        { name: 'Feuerwache Kassel' },
        { name: 'Feuerwache Kassel Nord' },
        { name: 'Feuerwache Göttingen' },
        { name: 'Feuerwache Paderborn' },
        { name: 'Feuerwache Fulda' },
        { name: 'Feuerwache Marburg' },
      ],
      [],
      1
    ),
    'Leitstelle Kassel & Umland'
  );

  // Generic names only -> Slot fallback
  assert.equal(
    generateLeitstelleName([{ name: 'Feuerwache 1' }, { name: 'Rettungswache 2' }], [], 4),
    'Leitstelle 4'
  );
});

test('parseFleetImport preserves duplicate station names without loss and classifies numeric BOS callsigns', () => {
  // Build 237 stations including duplicate station names
  const stationLines = ['Wachen (237)', 'Alle'];
  for (let i = 1; i <= 235; i++) {
    stationLines.push(`Freiwillige Feuerwehr Ort ${i}`, 'Level 1');
  }
  // Add 2 duplicate-named stations (exact same name as Ort 1 and Ort 2)
  stationLines.push('Freiwillige Feuerwehr Ort 1', 'Level 2');
  stationLines.push('Freiwillige Feuerwehr Ort 2', 'Level 1');

  const stationsText = stationLines.join('\n');
  const preview = buildStationsLivePreview(stationsText);
  assert.equal(preview.stations.length, 237);
  const uniqueIds = new Set(preview.stations.map((s) => s.id));
  assert.equal(uniqueIds.size, 237);

  const vehiclesText = [
    'Fahrzeuge (12/12 verfügbar)',
    'Alle',
    'Freiwillige Feuerwehr Ort 1',
    '2', 'Fl ST 24/42-1',
    '2', 'Fl ST 8/11-1',
    '2', 'Fl ST 3/14-1',
    '2', 'Fl ST 4/23-1',
    '2', 'Fl ST 1/30-1',
    '2', 'Fl ST 2/52-1',
    '2', 'Fl ST 5/58-1',
    '2', 'Fl ST 6/64-1',
    '2', 'Rettung 1/82-1',
    '2', 'Rettung 1/83-1',
    '2', 'Rettung 1/85-1',
    'Standort Neutral',
    '2', 'Unbekanntes Sonderfahrzeug',
  ].join('\n');

  const parsed = parseFleetImport(stationsText, vehiclesText);
  assert.equal(parsed.totals.stationCount, 238); // 237 from Step 1 + 1 auto-detected Standort Neutral
  assert.equal(parsed.totals.vehicleCount, 12);

  const byCallsign = new Map(parsed.vehicles.map((v) => [v.callsign, v]));
  assert.equal(byCallsign.get('Fl ST 24/42-1')?.typeCode, 'LF / HLF');
  assert.equal(byCallsign.get('Fl ST 24/42-1')?.org, 'fw');
  assert.equal(byCallsign.get('Fl ST 8/11-1')?.typeCode, 'ELW');
  assert.equal(byCallsign.get('Fl ST 3/14-1')?.typeCode, 'MTW');
  assert.equal(byCallsign.get('Fl ST 4/23-1')?.typeCode, 'TLF');
  assert.equal(byCallsign.get('Fl ST 1/30-1')?.typeCode, 'DLK');
  assert.equal(byCallsign.get('Fl ST 2/52-1')?.typeCode, 'RW');
  assert.equal(byCallsign.get('Fl ST 5/58-1')?.typeCode, 'GW');
  assert.equal(byCallsign.get('Fl ST 6/64-1')?.typeCode, 'SW / Logistik');
  assert.equal(byCallsign.get('Rettung 1/82-1')?.typeCode, 'NEF');
  assert.equal(byCallsign.get('Rettung 1/82-1')?.org, 'rd');
  assert.equal(byCallsign.get('Rettung 1/83-1')?.typeCode, 'RTW');
  assert.equal(byCallsign.get('Rettung 1/85-1')?.typeCode, 'KTW');
  assert.equal(byCallsign.get('Unbekanntes Sonderfahrzeug')?.org, 'sonstige');

  // Verify sum of all orgs equals 100% of total vehicles
  const orgSum =
    parsed.totals.vehiclesByOrg.fw +
    parsed.totals.vehiclesByOrg.rd +
    parsed.totals.vehiclesByOrg.pol +
    parsed.totals.vehiclesByOrg.klinik +
    parsed.totals.vehiclesByOrg.sonstige;
  assert.equal(orgSum, parsed.totals.vehicleCount);
});

function createMemoryStorage(initial: Record<string, string> = {}): StorageLike {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? map.get(key)! : null),
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

test('buildParsedFleetResult preserves deduplicated vehicle modules cleanly', () => {
  const res = buildParsedFleetResult({
    source: 'local',
    header: {
      moneyDisplay: '500.000 €',
      moneyEur: 500000,
      dailyCostsDisplay: '-12.000 €',
      dailyCostsEur: -12000,
      dispatchLevel: 2,
      dispatchLevelDisplay: 'Level 2',
      reportedStationCount: 1,
      reportedAvailableCount: 1,
      reportedTotalVehicles: 1,
    },
    stations: [
      {
        id: 'st-1',
        name: 'Feuerwache Beckum',
        level: 2,
        category: 'Feuerwache',
        org: 'fw',
        vehicleCount: 0,
        vehicles: [],
      },
    ],
    vehicles: [
      {
        id: 'veh-1',
        callsign: 'Florian Beckum 1 HLF20 1',
        status: '2',
        typeCode: 'HLF 20',
        org: 'fw',
        stationId: 'st-1',
        stationName: 'Feuerwache Beckum',
        isCustomNamed: false,
        modules: ['TH-Satz Standard', 'Wärmebildkamera', 'TH-Satz Standard', '  '],
      },
    ],
  });

  assert.deepEqual(res.vehicles[0].modules, ['TH-Satz Standard', 'Wärmebildkamera']);
  assert.deepEqual(res.stations[0].vehicles[0].modules, ['TH-Satz Standard', 'Wärmebildkamera']);
});

test('backupManager inspects storage, builds selective JSON, validates corrupt input, and formats filenames', () => {
  const sampleWorkspace = {
    version: 1,
    activeSlotId: 'slot-1',
    workspaceMode: 'use',
    tutorialCompleted: true,
    couplings: {
      wachplaner: true,
      map: true,
      calc: true,
      rufnamen: true,
      notruf: true,
    },
    slots: {
      'slot-1': {
        id: 'slot-1',
        name: 'Leitstelle Beckum',
        autoGeneratedName: 'Leitstelle Beckum',
        updatedAt: '2026-04-12T10:30:00.000Z',
        balanceText: '2,4 Mio €',
        balanceNumeric: 2400000,
        dailyCostsText: '-124.450 €',
        dailyCostsNumeric: -124450,
        level: 2,
        stations: [
          {
            id: 'st-1',
            name: 'Feuer- und Rettungswache Beckum',
            level: 2,
            category: 'Feuer- & Rettungswache',
            org: 'fw_rd',
            vehicleCount: 1,
          },
        ],
        vehicles: [
          {
            id: 'veh-1',
            callsign: 'Florian Beckum 1 HLF20 1',
            status: '2',
            type: 'HLF 20',
            org: 'fw',
            stationId: 'st-1',
            stationName: 'Feuer- und Rettungswache Beckum',
            modules: ['TH-Satz Standard', 'Atemschutz'],
            isCustomNamed: false,
          },
        ],
        rawStationsText: 'Wachen (1)\nFeuer- und Rettungswache Beckum\nLevel 2',
        rawVehiclesText: 'Fahrzeuge (1/1 verfügbar)\nFeuer- und Rettungswache Beckum\n2\nFlorian Beckum 1 HLF20 1',
      },
      'slot-2': null,
      'slot-3': null,
      'slot-4': null,
      'slot-5': null,
    },
  };

  const storage = createMemoryStorage({
    [STORAGE_KEYS.workspace]: JSON.stringify(sampleWorkspace),
    [STORAGE_KEYS.wachplaner]: JSON.stringify({
      cityLabel: 'Beckum',
      stations: [{ id: 'wp-1', name: 'Wache Nord', kind: 'bf', lat: 51.75, lon: 8.04 }],
    }),
    [STORAGE_KEYS.theme]: 'light',
  });

  const inventory = inspectCurrentStorage(storage);
  assert.equal(inventory.slots[0].occupied, true);
  assert.equal(inventory.slots[0].statusLabel, 'Slot 1: Leitstelle Beckum (1 Wache, 1 Fahrzeug)');
  assert.equal(inventory.slots[1].occupied, false);
  assert.equal(inventory.slots[1].statusLabel, 'Slot 2: Leer');
  assert.equal(inventory.minitools.find((m) => m.id === 'wachplaner')?.hasData, true);
  assert.equal(inventory.minitools.find((m) => m.id === 'map')?.hasData, false);
  assert.equal(inventory.settings.theme, 'light');
  assert.ok(inventory.totalBytes > 100);
  assert.ok(formatBytesKb(inventory.totalBytes).endsWith(' KB'));

  assert.equal(
    formatBackupFilename(new Date(2026, 3, 5)),
    'cadkit-backup-2026-04-05.json'
  );

  // Selective export: only slot-1 and settings (skip wachplaner)
  const backup = buildSelectiveBackup(
    { slots: ['slot-1', 'slot-2'], minitools: [], includeSettings: true },
    storage
  );
  assert.equal(backup.app, 'CADKit');
  assert.equal(backup.schemaVersion, 1);
  assert.deepEqual(backup.includedSections, ['slot-1', 'settings']);
  assert.equal(backup.data.wachplaner, undefined);
  assert.equal(backup.data.slots?.['slot-1']?.vehicles[0].modules.length, 2);

  // Validation error cases
  assert.equal(parseAndValidateBackup('').ok, false);
  assert.equal(parseAndValidateBackup('{not json').ok, false);
  assert.equal(parseAndValidateBackup(JSON.stringify({ app: 'OtherApp', schemaVersion: 1, data: {} })).ok, false);
  assert.equal(parseAndValidateBackup(JSON.stringify({ app: 'CADKit', schemaVersion: 99, data: {} })).ok, false);
  assert.equal(parseAndValidateBackup(JSON.stringify({ app: 'CADKit', schemaVersion: 1, data: {} })).ok, false);

  // Valid roundtrip parse
  const parsed = parseAndValidateBackup(JSON.stringify(backup));
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.preview.slots.length, 1);
    assert.equal(parsed.preview.slots[0].name, 'Leitstelle Beckum');
    assert.equal(parsed.preview.hasSettings, true);
  }
});

test('backupManager supports fill_empty, overwrite, skipped full slots, section clearing, and full reset', () => {
  const mkSlot = (id: 'slot-1' | 'slot-2' | 'slot-3' | 'slot-4' | 'slot-5', name: string) => ({
    id,
    name,
    autoGeneratedName: name,
    updatedAt: '2026-04-12T10:00:00.000Z',
    balanceText: '100.000 €',
    balanceNumeric: 100000,
    dailyCostsText: '-5.000 €',
    dailyCostsNumeric: -5000,
    level: 1,
    stations: [],
    vehicles: [],
    rawStationsText: '',
    rawVehiclesText: '',
  });

  const existingStorage = createMemoryStorage({
    [STORAGE_KEYS.workspace]: JSON.stringify({
      version: 1,
      activeSlotId: 'slot-1',
      workspaceMode: 'use',
      tutorialCompleted: false,
      slots: {
        'slot-1': mkSlot('slot-1', 'Leitstelle Bestand A'),
        'slot-2': null,
        'slot-3': null,
        'slot-4': null,
        'slot-5': null,
      },
    }),
    [STORAGE_KEYS.theme]: 'dark',
  });

  const incomingJson = JSON.stringify({
    app: 'CADKit',
    schemaVersion: 1,
    exportedAt: '2026-04-12T12:00:00.000Z',
    includedSections: ['slot-1', 'wachplaner', 'settings'],
    data: {
      slots: {
        'slot-1': mkSlot('slot-1', 'Leitstelle Import B'),
      },
      wachplaner: { cityLabel: 'Hamburg', stations: [] },
      settings: { theme: 'light', activeSlotId: 'slot-2' },
    },
  });

  const validated = parseAndValidateBackup(incomingJson);
  assert.equal(validated.ok, true);
  if (!validated.ok) return;

  // Mode 1: fill_empty keeps slot-1 untouched and writes incoming slot-1 into slot-2
  const fillResult = applySelectiveBackup(
    validated.payload,
    { slots: ['slot-1'], minitools: ['wachplaner'], includeSettings: false },
    'fill_empty',
    existingStorage
  );
  assert.equal(fillResult.importedSlots, 1);
  assert.equal(fillResult.skippedSlots, 0);
  assert.deepEqual(fillResult.importedMinitools, ['wachplaner']);
  assert.equal(fillResult.importedSettings, false);

  const afterFill = inspectCurrentStorage(existingStorage);
  assert.equal(afterFill.slots[0].name, 'Leitstelle Bestand A');
  assert.equal(afterFill.slots[1].name, 'Leitstelle Import B');
  assert.equal(afterFill.minitools.find((m) => m.id === 'wachplaner')?.hasData, true);
  assert.equal(afterFill.settings.theme, 'dark');

  // Mode 2: overwrite replaces slot-1 and applies settings
  const overwriteResult = applySelectiveBackup(
    validated.payload,
    { slots: ['slot-1'], minitools: [], includeSettings: true },
    'overwrite',
    existingStorage
  );
  assert.equal(overwriteResult.importedSlots, 1);
  assert.equal(overwriteResult.importedSettings, true);
  const afterOverwrite = inspectCurrentStorage(existingStorage);
  assert.equal(afterOverwrite.slots[0].name, 'Leitstelle Import B');
  assert.equal(afterOverwrite.settings.theme, 'light');

  // Fill remaining slots to test skippedSlots when all 5 are occupied
  const fullStorage = createMemoryStorage({
    [STORAGE_KEYS.workspace]: JSON.stringify({
      version: 1,
      activeSlotId: 'slot-1',
      slots: {
        'slot-1': mkSlot('slot-1', 'S1'),
        'slot-2': mkSlot('slot-2', 'S2'),
        'slot-3': mkSlot('slot-3', 'S3'),
        'slot-4': mkSlot('slot-4', 'S4'),
        'slot-5': mkSlot('slot-5', 'S5'),
      },
    }),
  });
  const skippedRes = applySelectiveBackup(
    validated.payload,
    { slots: ['slot-1'], minitools: [], includeSettings: false },
    'fill_empty',
    fullStorage
  );
  assert.equal(skippedRes.importedSlots, 0);
  assert.equal(skippedRes.skippedSlots, 1);

  // Clear single section vs clear all
  clearStorageSection('slot-2', existingStorage);
  assert.equal(inspectCurrentStorage(existingStorage).slots[1].occupied, false);
  assert.equal(inspectCurrentStorage(existingStorage).slots[0].occupied, true);

  clearAllCadkitData(existingStorage);
  const afterClearAll = inspectCurrentStorage(existingStorage);
  assert.equal(afterClearAll.slots.every((s) => !s.occupied), true);
  assert.equal(afterClearAll.minitools.every((m) => !m.hasData), true);
  assert.equal(afterClearAll.totalBytes, 0);
});





