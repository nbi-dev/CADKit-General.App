import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI, Type } from '@google/genai';
import { WIKI_INDEX, cleanProductDisplayText } from '@/lib/wikiSearch';

/**
 * Ebene-2 KI-API-Slot für die CADKit Wiki-Suche.
 * Liest serverseitig `process.env.GEMINI_API_KEY` (niemals NEXT_PUBLIC_)
 * und optional `process.env.GEMINI_MODEL` (Default: gemini-2.5-flash).
 *
 * Wenn kein gültiger API-Key gesetzt ist, antwortet die Route sauber mit
 * `{ mode: "local_fallback", apiConfigured: false }` (HTTP 200), sodass das
 * Frontend nahtlos auf die kostenlose lokale Ebene-1-Suche zurückfällt.
 */

const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';

function getConfiguredGeminiKey(): string | null {
  const raw = process.env.GEMINI_API_KEY?.trim();
  if (!raw || raw === 'MY_GEMINI_API_KEY' || raw.length < 10) {
    return null;
  }
  return raw;
}

export async function GET() {
  const apiConfigured = getConfiguredGeminiKey() !== null;
  return NextResponse.json({
    apiConfigured,
    mode: apiConfigured ? 'gemini_active' : 'local_fallback',
  });
}

export async function POST(req: NextRequest) {
  let query = '';
  try {
    const body = (await req.json()) as { query?: unknown };
    if (typeof body?.query === 'string') {
      query = body.query.trim().slice(0, 320);
    }
  } catch {
    return NextResponse.json(
      { error: 'Ungültige Anfrage-Nutzlast.' },
      { status: 400 }
    );
  }

  if (!query) {
    return NextResponse.json(
      { error: 'Bitte gib eine Frage oder ein Suchwort ein.' },
      { status: 400 }
    );
  }

  const apiKey = getConfiguredGeminiKey();
  if (!apiKey) {
    return NextResponse.json({
      mode: 'local_fallback',
      apiConfigured: false,
    });
  }

  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;

  // Compact context payload built directly from wikiIndex.json
  const compactIndex = WIKI_INDEX.map((item) => ({
    id: item.id,
    title: cleanProductDisplayText(item.title),
    sectionId: item.sectionId,
    category: item.category,
    summary: cleanProductDisplayText(item.summary),
    contentSnippet: cleanProductDisplayText(item.contentSnippet),
  }));

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const response = await ai.models.generateContent({
      model,
      contents: `Nutzerfrage: "${query}"\n\nCADKit Wiki-Index (JSON):\n${JSON.stringify(compactIndex)}`,
      config: {
        systemInstruction:
          'Du bist der sachliche Such-Assistent für das unabhängige CADKit BOS-Wiki. Antworte auf Deutsch in maximal 2 bis 3 kurzen, klaren Sätzen ausschließlich auf Basis des mitgegebenen Wiki-Index. Verwende keine langen Gedankenstriche und erwähne niemals das Wort Demo. Erfinde keine nicht enthaltenen Fakten. Wähle die 1 bis 3 passendsten Artikel-IDs (`id`) aus dem Index für `recommendedSectionIds`.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            answer: {
              type: Type.STRING,
              description:
                'Kurze, direkte Antwort auf Deutsch in 2 bis 3 Sätzen auf Basis der Wiki-Daten.',
            },
            recommendedSectionIds: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description:
                'Array der 1 bis 3 passendsten Artikel-IDs (Feld "id") aus dem mitgegebenen Wiki-Index.',
            },
            confidence: {
              type: Type.NUMBER,
              description: 'Sicherheit zwischen 0.0 und 1.0.',
            },
          },
          required: ['answer', 'recommendedSectionIds', 'confidence'],
        },
      },
    });

    const rawText = (response.text ?? '').trim();
    const parsed = JSON.parse(rawText) as {
      answer?: string;
      recommendedSectionIds?: string[];
      confidence?: number;
    };

    const validIds = new Set(WIKI_INDEX.map((item) => item.id));
    const filteredIds = Array.isArray(parsed.recommendedSectionIds)
      ? parsed.recommendedSectionIds.filter((id) => validIds.has(id)).slice(0, 4)
      : [];

    return NextResponse.json({
      mode: 'gemini_active',
      apiConfigured: true,
      answer:
        typeof parsed.answer === 'string' && parsed.answer.trim().length > 0
          ? parsed.answer.trim()
          : 'Passende Einträge aus dem CADKit Wiki findest du direkt unten.',
      recommendedSectionIds: filteredIds,
      confidence:
        typeof parsed.confidence === 'number' && Number.isFinite(parsed.confidence)
          ? Math.max(0, Math.min(1, parsed.confidence))
          : 0.75,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Unbekannter API-Fehler';
    return NextResponse.json(
      {
        mode: 'local_fallback',
        apiConfigured: true,
        error: `KI-Suche temporär nicht erreichbar (${message}). Lokale Suche wird genutzt.`,
      },
      { status: 200 }
    );
  }
}
