import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  buildParsedFleetResult,
  classifyStationName,
  classifyVehicleCallsign,
  extractHeaderInfo,
  mergeHeaderInfo,
  parseFleetImport,
  parseGermanMoneyValue,
  type ParsedFleetResult,
  type ParsedStationItem,
  type ParsedVehicleItem,
  type StationOrgId,
  type VehicleOrgId,
} from '@/lib/fleetParser';

/**
 * Server-Route fuer CADKit Bestand (2-Schritte-Import: stationsText + vehiclesText).
 * Nutzt bei gesetztem serverseitigem GEMINI_API_KEY die Gemini API und liefert
 * exakt dieselbe ParsedFleetResult-Struktur wie lib/fleetParser.ts.
 * Ohne API-Key greift nahtlos der lokale Parser.
 */

const DEFAULT_GEMINI_MODEL = 'gemini-4-hydrogen';

function resolveGeminiModel(): string {
  const envModel = process.env.GEMINI_MODEL?.trim();
  if (
    !envModel ||
    /^gemini-(?:1\.5|2\.0|2\.5)-/i.test(envModel) ||
    envModel === 'gemini-pro'
  ) {
    return DEFAULT_GEMINI_MODEL;
  }
  return envModel;
}

function getConfiguredGeminiKey(): string | null {
  const raw = process.env.GEMINI_API_KEY?.trim();
  if (!raw || raw === 'MY_GEMINI_API_KEY' || raw.length < 10) {
    return null;
  }
  return raw;
}

function normalizeStationOrg(val: unknown, stationName: string): StationOrgId {
  if (typeof val === 'string') {
    const lower = val.toLowerCase().trim();
    if (lower === 'fw_rd' || (lower.includes('feuer') && lower.includes('rettung'))) {
      return 'fw_rd';
    }
    if (
      lower === 'klinik' ||
      lower.includes('klinik') ||
      lower.includes('hospital') ||
      lower.includes('krankenhaus')
    ) {
      return 'klinik';
    }
    if (lower === 'fw' || lower.includes('feuer')) return 'fw';
    if (lower === 'rd' || lower.includes('rettung')) return 'rd';
    if (lower === 'pol' || lower.includes('polizei')) return 'pol';
    if (lower === 'sonstige') return 'sonstige';
  }
  return classifyStationName(stationName).org;
}

function normalizeVehicleOrg(
  val: unknown,
  callsign: string,
  station?: ParsedStationItem | null
): VehicleOrgId {
  if (typeof val === 'string') {
    const lower = val.toLowerCase().trim();
    if (lower === 'fw' || lower.includes('feuer')) return 'fw';
    if (lower === 'rd' || lower.includes('rettung')) return 'rd';
    if (lower === 'pol' || lower.includes('polizei')) return 'pol';
    if (
      lower === 'klinik' ||
      lower.includes('klinik') ||
      lower.includes('hospital') ||
      lower.includes('krankenhaus')
    ) {
      return 'klinik';
    }
    if (lower === 'sonstige') return 'sonstige';
  }
  return classifyVehicleCallsign(callsign, station).org;
}

export async function GET() {
  const apiConfigured = getConfiguredGeminiKey() !== null;
  return NextResponse.json({
    apiConfigured,
    mode: apiConfigured ? 'gemini_active' : 'local_fallback',
  });
}

export async function POST(req: NextRequest) {
  let stationsText = '';
  let vehiclesText = '';

  try {
    const body = (await req.json()) as {
      stationsText?: unknown;
      vehiclesText?: unknown;
    };
    if (typeof body?.stationsText === 'string') {
      stationsText = body.stationsText.trim().slice(0, 250000);
    }
    if (typeof body?.vehiclesText === 'string') {
      vehiclesText = body.vehiclesText.trim().slice(0, 350000);
    }
  } catch {
    return NextResponse.json(
      { error: 'Ungültige Anfrage-Nutzlast.' },
      { status: 400 }
    );
  }

  if (!stationsText && !vehiclesText) {
    return NextResponse.json(
      { error: 'Bitte füge zunächst Text aus dem Wachen- oder Fahrzeug-Tab ein.' },
      { status: 400 }
    );
  }

  const apiKey = getConfiguredGeminiKey();
  if (!apiKey) {
    const localResult = parseFleetImport(stationsText, vehiclesText);
    return NextResponse.json({
      mode: 'local_fallback',
      apiConfigured: false,
      result: localResult,
    });
  }

  const model = resolveGeminiModel();
  const localHeader = mergeHeaderInfo(
    extractHeaderInfo(stationsText),
    extractHeaderInfo(vehiclesText)
  );

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const userPrompt = [
      'Werte die folgenden beiden Copy-Paste-Blöcke aus Rescue Operator / RescueOS strukturiert aus.',
      '',
      '=== SCHRITT 1: WACHEN-TAB ===',
      stationsText || '(nicht ausgefüllt)',
      '',
      '=== SCHRITT 2: FAHRZEUGE-TAB ===',
      vehiclesText || '(nicht ausgefüllt)',
    ].join('\n');

    const response = await ai.models.generateContent({
      model,
      contents: userPrompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        systemInstruction:
          'Du bist ein präziser Daten-Parser für Copy-Paste-Exporte (Strg+A, Strg+C) aus Rescue Operator / RescueOS. Ignoriere UI-Rauschen (x2, 0, OpenStreetMap/CARTO, Leitstelle besetzen, Feedback Button, Suchplatzhalter). Extrahiere Kopfdaten (Dein Geld, Tägl. Kosten, Leitstellen-Level), alle Wachen mit ihrem Wachen-Level, Kategorie und Organisation (fw, rd, pol, klinik, fw_rd, sonstige) sowie jedes einzelne Fahrzeug mit exaktem Funkrufnamen, FMS-Statusziffer (0 bis 9), erkanntem Fahrzeugtyp, Organisation (fw, rd, pol, klinik, sonstige), zugeordneter Wache und isCustomNamed (true bei Eigenbezeichnungen wie R, ÄNDERN, PKW). Verliere kein einziges Fahrzeug und erfinde nichts hinzu. Antworte strikt im vorgegebenen JSON-Schema ohne lange Gedankenstriche.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: {
              type: Type.STRING,
              description: 'Kurze sachliche Zusammenfassung in 1 Satz auf Deutsch.',
            },
            header: {
              type: Type.OBJECT,
              properties: {
                moneyDisplay: { type: Type.STRING },
                dailyCostsDisplay: { type: Type.STRING },
                dispatchLevel: { type: Type.INTEGER },
              },
            },
            stations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  level: { type: Type.INTEGER },
                  category: { type: Type.STRING },
                  org: {
                    type: Type.STRING,
                    description: 'fw, rd, pol, klinik, fw_rd oder sonstige',
                  },
                },
                required: ['name', 'category', 'org'],
              },
            },
            vehicles: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  callsign: { type: Type.STRING },
                  status: { type: Type.STRING, description: 'Einzelne Ziffer 0 bis 9' },
                  typeCode: { type: Type.STRING },
                  org: {
                    type: Type.STRING,
                    description: 'fw, rd, pol, klinik oder sonstige',
                  },
                  stationName: { type: Type.STRING },
                  isCustomNamed: { type: Type.BOOLEAN },
                },
                required: ['callsign', 'status', 'typeCode', 'org', 'stationName'],
              },
            },
          },
          required: ['summary', 'stations', 'vehicles'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      summary?: string;
      header?: {
        moneyDisplay?: string;
        dailyCostsDisplay?: string;
        dispatchLevel?: number;
      };
      stations?: Array<{
        name?: string;
        level?: number;
        category?: string;
        org?: string;
      }>;
      vehicles?: Array<{
        callsign?: string;
        status?: string;
        typeCode?: string;
        org?: string;
        stationName?: string;
        isCustomNamed?: boolean;
      }>;
    };

    const aiMoneyDisplay =
      typeof parsed.header?.moneyDisplay === 'string' &&
      parsed.header.moneyDisplay.trim().length > 0
        ? parsed.header.moneyDisplay.trim()
        : null;
    const aiCostsDisplay =
      typeof parsed.header?.dailyCostsDisplay === 'string' &&
      parsed.header.dailyCostsDisplay.trim().length > 0
        ? parsed.header.dailyCostsDisplay.trim()
        : null;
    const aiDispatchLevel =
      typeof parsed.header?.dispatchLevel === 'number' &&
      Number.isFinite(parsed.header.dispatchLevel)
        ? Math.max(1, Math.round(parsed.header.dispatchLevel))
        : null;

    const mergedHeader = {
      ...localHeader,
      moneyDisplay: localHeader.moneyDisplay ?? aiMoneyDisplay,
      moneyEur: localHeader.moneyEur ?? parseGermanMoneyValue(aiMoneyDisplay),
      dailyCostsDisplay: localHeader.dailyCostsDisplay ?? aiCostsDisplay,
      dailyCostsEur:
        localHeader.dailyCostsEur ?? parseGermanMoneyValue(aiCostsDisplay),
      dispatchLevel: localHeader.dispatchLevel ?? aiDispatchLevel,
      dispatchLevelDisplay:
        localHeader.dispatchLevelDisplay ??
        (aiDispatchLevel !== null ? `Level ${aiDispatchLevel}` : null),
    };

    const rawStations = Array.isArray(parsed.stations) ? parsed.stations : [];
    const stations: ParsedStationItem[] = rawStations
      .filter((s) => typeof s?.name === 'string' && s.name.trim().length > 0)
      .map((s, idx) => {
        const cleanName = s.name!.trim();
        const fallbackClass = classifyStationName(cleanName);
        return {
          id: `ai-st-${idx + 1}`,
          name: cleanName,
          level:
            typeof s.level === 'number' && Number.isFinite(s.level)
              ? Math.max(1, Math.round(s.level))
              : null,
          category:
            typeof s.category === 'string' && s.category.trim().length > 0
              ? s.category.trim()
              : fallbackClass.category,
          org: normalizeStationOrg(s.org, cleanName),
          vehicleCount: 0,
          vehicles: [],
        };
      });

    const stationByLower = new Map<string, ParsedStationItem>();
    for (const st of stations) {
      stationByLower.set(st.name.toLowerCase(), st);
    }

    const rawVehicles = Array.isArray(parsed.vehicles) ? parsed.vehicles : [];
    const vehicles: ParsedVehicleItem[] = rawVehicles
      .filter((v) => typeof v?.callsign === 'string' && v.callsign.trim().length > 0)
      .map((v, idx) => {
        const callsign = v.callsign!.trim();
        const stName =
          typeof v.stationName === 'string' && v.stationName.trim().length > 0
            ? v.stationName.trim()
            : 'Nicht zugeordnet';
        const matchedStation = stationByLower.get(stName.toLowerCase()) ?? null;
        const localClass = classifyVehicleCallsign(callsign, matchedStation);
        const statusDigit =
          typeof v.status === 'string' && /^[0-9]/.test(v.status.trim())
            ? v.status.trim().slice(0, 1)
            : '2';

        return {
          id: `ai-veh-${idx + 1}`,
          callsign,
          status: statusDigit,
          typeCode:
            typeof v.typeCode === 'string' && v.typeCode.trim().length > 0
              ? v.typeCode.trim()
              : localClass.typeCode,
          org: normalizeVehicleOrg(v.org, callsign, matchedStation),
          stationId: matchedStation?.id ?? null,
          stationName: matchedStation?.name ?? stName,
          isCustomNamed:
            typeof v.isCustomNamed === 'boolean'
              ? v.isCustomNamed
              : localClass.isCustomNamed,
        };
      });

    const result: ParsedFleetResult = buildParsedFleetResult({
      source: 'gemini',
      header: mergedHeader,
      stations,
      vehicles,
      customSummary:
        typeof parsed.summary === 'string' && parsed.summary.trim().length > 0
          ? parsed.summary.trim()
          : undefined,
    });

    return NextResponse.json({
      mode: 'gemini_active',
      apiConfigured: true,
      result,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unbekannter API-Fehler';
    return NextResponse.json(
      {
        mode: 'gemini_error',
        apiConfigured: true,
        error: `KI-Auswertung konnte nicht abgeschlossen werden (${message}).`,
      },
      { status: 502 }
    );
  }
}
