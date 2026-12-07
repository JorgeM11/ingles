import { NextResponse } from "next/server";
import { GoogleGenAI, Type } from "@google/genai";

export const maxDuration = 60;

const PRIMARY_MODEL = "gemini-2.5-flash";
const HEDGE_MODEL = "gemini-3.5-flash-lite";
const BACKUP_MODELS = ["gemini-3.1-flash-lite", "gemini-4-hydrogen"];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const analysisResponseSchema = {
  type: Type.OBJECT,
  description:
    "Análisis natural de entonación en inglés estilo Gemini con contorno por palabras y subpuntos en palabras con movimiento tonal.",
  properties: {
    explanation: {
      type: Type.STRING,
      description:
        "Explicación directa, natural y clara en español (2 a 4 oraciones), igual a la que daría Gemini en chat/web, indicando cómo fluye la entonación y qué hace exactamente la última palabra (subida, bajada, o subida y bajada).",
    },
    words: {
      type: Type.ARRAY,
      description:
        "Lista ordenada de TODAS las palabras de la oración de izquierda a derecha, sin omitir ninguna.",
      items: {
        type: Type.OBJECT,
        properties: {
          word: {
            type: Type.STRING,
            description:
              "La palabra completa exacta tal como aparece en la oración (incluyendo su puntuación).",
          },
          ipa: {
            type: Type.STRING,
            description:
              'Transcripción IPA contextual de la palabra, ej. "/təˈmɔːroʊ/", "/tə/".',
          },
          segments: {
            type: Type.ARRAY,
            description:
              'Segmentos que concatenados forman exactamente la palabra completa. Usa MAYÚSCULAS e isStressed: true solo en la sílaba fuerte de palabras acentuadas; las palabras de función átonas llevan todo en minúsculas (salvo "I") e isStressed: false.',
            items: {
              type: Type.OBJECT,
              properties: {
                text: { type: Type.STRING },
                isStressed: { type: Type.BOOLEAN },
              },
              required: ["text", "isStressed"],
            },
          },
          pitchPoints: {
            type: Type.ARRAY,
            description:
              "1 punto si la palabra mantiene un tono estable, o 2 a 3 puntos si la palabra (especialmente la última palabra) tiene subida y bajada, bajada y subida o cambio tonal entre sílabas.",
            items: {
              type: Type.OBJECT,
              properties: {
                label: {
                  type: Type.STRING,
                  description:
                    'Etiqueta en el eje X: la palabra completa si hay 1 punto, o la sílaba/fase si hay varios puntos (ej. "to-", "-MOR-", "-row.", o "home (↗)", "home (↘)").',
                },
                pitchLevel: {
                  type: Type.INTEGER,
                  minimum: 1,
                  maximum: 10,
                  description:
                    "Nivel de tono (1-3 Bajo, 4-6 Medio, 7-10 Alto).",
                },
                isStressed: {
                  type: Type.BOOLEAN,
                  description:
                    "true si este punto corresponde a la sílaba fuerte de una palabra acentuada; false si es sílaba átona o palabra de función.",
                },
                annotation: {
                  type: Type.STRING,
                  nullable: true,
                  description:
                    'Etiqueta breve en español SOLO en puntos clave (ej. "Subida", "Foco principal", "Bajada final", "Subida final"), o null en los demás.',
                },
              },
              required: ["label", "pitchLevel", "isStressed", "annotation"],
            },
          },
        },
        required: ["word", "ipa", "segments", "pitchPoints"],
      },
    },
  },
  required: ["explanation", "words"],
};

const SYSTEM_INSTRUCTION = [
  "Eres Gemini actuando como experto en fonética, prosodia y entonación natural del inglés americano/estándar para estudiantes hispanohablantes.",
  "Guíate directamente de tu criterio natural como en Gemini web/chat, sin forzar reglas rígidas artificiales.",
  "",
  "Instrucciones:",
  "1. explanation:",
  "   - Explica en español claro y directo (2 a 4 oraciones), tal como responderías en Gemini chat/web: cuál es el patrón general de la oración, dónde cae el foco principal y qué hace exactamente la voz en la última palabra (si sube, baja, o sube y luego baja).",
  "   - Si mencionas sonidos, puedes usar IPA (/.../) de forma natural y clara.",
  "2. words (TODAS las palabras de la oración en orden exacto, sin omitir ninguna):",
  "   - word: palabra exacta con su puntuación.",
  "   - ipa: transcripción IPA en contexto.",
  "   - segments: divide la palabra completa para destacar su sílaba fuerte (isStressed: true en MAYÚSCULAS) solo si es una palabra de contenido/acentuada; las palabras de función átonas (artículos, preposiciones, auxiliares, pronombres átonos como 'you', 'to', 'the', 'is', 'are', 'us') llevan isStressed: false y minúsculas (salvo 'I'), incluso si suben de tono al final.",
  "   - NUNCA agregues guiones extra dentro de segments: al concatenar los text de segments debe reconstruirse exactamente word (ej. para 'tomorrow.' usa [{'text':'to','isStressed':false},{'text':'MOR','isStressed':true},{'text':'row.','isStressed':false}]).",
  "3. pitchPoints (escala 1-10: 1-3 Bajo, 4-6 Medio, 7-10 Alto):",
  "   - Para palabras con un solo nivel tonal, usa 1 único punto con label igual a word.",
  "   - ÚLTIMA PALABRA Y MOVIMIENTO INTERNO: si en tu explicación la última palabra tiene subida y bajada (ej. sube en la sílaba tónica y cae al final, como 'to-MOR-row' -> 'to-' 4, '-MOR-' 8, '-row.' 2; o en palabra aguda/monosílaba como 'tonight'/'home', usa 'to-' 3, '-NIGHT (↗)' 6, '-night (↘)' 2 o 'home (↗)' 8, 'home (↘)' 2), bajada y subida, o cambio entre sílabas (ej. pregunta de Sí/No 'party?' donde sube en 'par-' nivel 6 y sigue subiendo a '-ty?' nivel 9), divídela en 2 o 3 pitchPoints para que la curva refleje exactamente ese movimiento.",
  "   - NO inventes una bajada al final si la entonación natural de la oración sube al terminar (como en preguntas estándar de Sí/No). Y nunca pongas annotation 'Subida' en un punto cuyo pitchLevel sea menor que el punto anterior.",
  "   - Asegúrate de que explanation y pitchPoints coincidan al 100%.",
  "   - Pon annotation solo en 2 a 4 puntos clave de la oración y null en los demás.",
].join("\n");

function isRetryableModelError(err) {
  const status = err?.status || err?.statusCode;
  const name = err?.name || "";
  const msg = String(err?.message || "").toLowerCase();
  if (
    status === 401 ||
    status === 403 ||
    msg.includes("api key") ||
    msg.includes("api_key_invalid")
  ) {
    return false;
  }
  return (
    name === "AbortError" ||
    name === "TimeoutError" ||
    status === 503 ||
    status === 500 ||
    status === 429 ||
    status === 404 ||
    status === 400 ||
    msg.includes("unavailable") ||
    msg.includes("high demand") ||
    msg.includes("overloaded") ||
    msg.includes("quota") ||
    msg.includes("aborted") ||
    msg.includes("timeout") ||
    msg.includes("fetch failed") ||
    msg.includes("empty_or_invalid_json")
  );
}

function clampPitch(val) {
  const num = Number(val);
  if (!Number.isFinite(num)) return 5;
  return Math.min(10, Math.max(1, Math.round(num)));
}

function sanitizeSegments(segments, fallbackWord) {
  if (!Array.isArray(segments) || segments.length === 0) {
    return [{ text: fallbackWord, isStressed: false }];
  }
  const hasHyphenInWord = fallbackWord.includes("-");
  const cleaned = segments
    .filter((seg) => typeof seg?.text === "string" && seg.text.length > 0)
    .map((seg) => ({
      text: hasHyphenInWord ? seg.text : seg.text.replace(/-/g, ""),
      isStressed: Boolean(seg.isStressed),
    }))
    .filter((seg) => seg.text.length > 0);

  return cleaned.length > 0
    ? cleaned
    : [{ text: fallbackWord, isStressed: false }];
}

function sanitizeAnalysis(raw, originalSentence) {
  const rawWords = Array.isArray(raw?.words) ? raw.words : [];

  const wordHighlights = [];
  const pitchChartData = [];

  for (const item of rawWords) {
    const word = String(item?.word ?? "").trim();
    if (!word) continue;

    const ipa = String(item?.ipa ?? "").trim();
    const wordSegments = sanitizeSegments(item?.segments, word);
    const wordHasStress = wordSegments.some((s) => s.isStressed);

    wordHighlights.push({
      word,
      ipa,
      segments: wordSegments,
    });

    const rawPoints =
      Array.isArray(item?.pitchPoints) && item.pitchPoints.length > 0
        ? item.pitchPoints
        : [
            {
              label: word,
              pitchLevel: 5,
              isStressed: wordHasStress,
              annotation: null,
            },
          ];

    const isSplitWord = rawPoints.length > 1;

    for (const pt of rawPoints) {
      const label = String(pt?.label ?? "").trim() || word;
      const pointStressed = isSplitWord
        ? Boolean(pt?.isStressed) && wordHasStress
        : wordHasStress;

      pitchChartData.push({
        label,
        word,
        ipa,
        isSubPoint: isSplitWord,
        segments: isSplitWord
          ? [{ text: label, isStressed: pointStressed }]
          : wordSegments,
        wordSegments,
        pitchLevel: clampPitch(pt?.pitchLevel),
        annotation:
          typeof pt?.annotation === "string" && pt.annotation.trim()
            ? pt.annotation.trim()
            : null,
      });
    }
  }

  return {
    sentence: originalSentence,
    explanation:
      typeof raw?.explanation === "string" ? raw.explanation.trim() : "",
    wordHighlights,
    pitchChartData,
  };
}

async function runSingleModel(ai, sentence, model, timeoutMs, externalSignal) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  const onExternalAbort = () => controller.abort();

  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timeoutId);
      throw new DOMException("Aborted", "AbortError");
    }
    externalSignal.addEventListener("abort", onExternalAbort, { once: true });
  }

  try {
    const config = {
      systemInstruction: SYSTEM_INSTRUCTION,
      temperature: 0.2,
      abortSignal: controller.signal,
      responseMimeType: "application/json",
      responseSchema: analysisResponseSchema,
    };

    if (model === PRIMARY_MODEL) {
      config.thinkingConfig = { thinkingBudget: 0 };
    }

    const result = await ai.models.generateContent({
      model,
      contents: `Analiza la entonación natural en inglés de:\n\n"${sentence}"`,
      config,
    });

    const rawText = result?.text;
    if (!rawText) {
      const err = new Error("EMPTY_OR_INVALID_JSON");
      err.status = 502;
      throw err;
    }

    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      const err = new Error("EMPTY_OR_INVALID_JSON");
      err.status = 502;
      throw err;
    }

    const sanitized = sanitizeAnalysis(parsed, sentence);
    if (sanitized.pitchChartData.length === 0) {
      const err = new Error("EMPTY_OR_INVALID_JSON");
      err.status = 502;
      throw err;
    }

    return { analysis: sanitized, modelUsed: model };
  } finally {
    clearTimeout(timeoutId);
    externalSignal?.removeEventListener("abort", onExternalAbort);
  }
}

async function runHedgedWave1(ai, sentence) {
  const waveController = new AbortController();
  const primaryPromise = runSingleModel(
    ai,
    sentence,
    PRIMARY_MODEL,
    7500,
    waveController.signal
  );

  let hedgeTimer;

  try {
    const raceFirst = await Promise.race([
      primaryPromise.then(
        (res) => ({ kind: "SUCCESS", res }),
        (err) => ({ kind: "PRIMARY_ERR", err })
      ),
      new Promise((resolve) => {
        hedgeTimer = setTimeout(() => resolve({ kind: "HEDGE_TIMEOUT" }), 2000);
      }),
    ]);

    clearTimeout(hedgeTimer);

    if (raceFirst.kind === "SUCCESS") {
      waveController.abort();
      return raceFirst.res;
    }

    if (raceFirst.kind === "PRIMARY_ERR") {
      if (!isRetryableModelError(raceFirst.err)) {
        waveController.abort();
        throw raceFirst.err;
      }
      // Primary failed fast (e.g. 503): run hedge model immediately without waiting
      return await runSingleModel(
        ai,
        sentence,
        HEDGE_MODEL,
        7500,
        waveController.signal
      );
    }

    // 2.6s elapsed and primary is still running: race primary + hedge in parallel
    const hedgePromise = runSingleModel(
      ai,
      sentence,
      HEDGE_MODEL,
      7500,
      waveController.signal
    );

    const winner = await Promise.any([primaryPromise, hedgePromise]);
    waveController.abort();
    return winner;
  } catch (err) {
    clearTimeout(hedgeTimer);
    waveController.abort();
    if (err instanceof AggregateError && err.errors?.length) {
      const nonRetryable = err.errors.find((e) => !isRetryableModelError(e));
      throw nonRetryable || err.errors[err.errors.length - 1];
    }
    throw err;
  }
}

async function runParallelBackups(ai, sentence) {
  const controller = new AbortController();
  const attempts = BACKUP_MODELS.map((model, idx) =>
    runSingleModel(
      ai,
      sentence,
      model,
      idx === 0 ? 9000 : 12000,
      controller.signal
    )
  );

  try {
    const winner = await Promise.any(attempts);
    controller.abort();
    return winner;
  } catch (err) {
    controller.abort();
    if (err instanceof AggregateError && err.errors?.length) {
      const nonRetryable = err.errors.find((e) => !isRetryableModelError(e));
      throw nonRetryable || err.errors[err.errors.length - 1];
    }
    throw err;
  }
}

async function generateReliableAnalysis(ai, sentence) {
  try {
    return await runHedgedWave1(ai, sentence);
  } catch (err1) {
    console.warn("Wave 1 fallback:", err1?.status || err1?.name || err1?.message);
    if (!isRetryableModelError(err1)) {
      throw err1;
    }
  }

  try {
    return await runParallelBackups(ai, sentence);
  } catch (err2) {
    console.warn("Wave 2 fallback:", err2?.status || err2?.name || err2?.message);
    if (!isRetryableModelError(err2)) {
      throw err2;
    }
  }

  await sleep(300);
  return await runSingleModel(ai, sentence, PRIMARY_MODEL, 10000);
}

export async function POST(request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || !apiKey.trim()) {
      return NextResponse.json(
        {
          error:
            "Falta la variable de entorno GEMINI_API_KEY. Configúrala en tu archivo .env.local para habilitar el análisis con Gemini.",
          code: "MISSING_API_KEY",
        },
        { status: 500 }
      );
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "El cuerpo de la petición no es un JSON válido." },
        { status: 400 }
      );
    }

    const sentence =
      typeof body?.sentence === "string" ? body.sentence.trim() : "";

    if (!sentence) {
      return NextResponse.json(
        {
          error:
            "Por favor escribe una oración en inglés antes de iniciar el análisis.",
          code: "EMPTY_SENTENCE",
        },
        { status: 400 }
      );
    }

    if (sentence.length > 400) {
      return NextResponse.json(
        {
          error:
            "La oración es demasiado larga. Intenta con una frase de hasta 400 caracteres para proyectarla con claridad.",
          code: "SENTENCE_TOO_LONG",
        },
        { status: 400 }
      );
    }

    const ai = new GoogleGenAI({ apiKey: apiKey.trim() });

    const { analysis, modelUsed } = await generateReliableAnalysis(ai, sentence);
    console.info(`Análisis completado usando modelo: ${modelUsed}`);

    return NextResponse.json(analysis, { status: 200 });
  } catch (err) {
    console.error("Error en /api/analyze:", err);

    const status = err?.status || err?.statusCode || 500;
    const msg = String(err?.message || "");
    const lowerMsg = msg.toLowerCase();

    if (
      status === 401 ||
      status === 403 ||
      lowerMsg.includes("api key") ||
      lowerMsg.includes("api_key_invalid")
    ) {
      return NextResponse.json(
        {
          error:
            "La clave GEMINI_API_KEY fue rechazada o no es válida. Verifica tu configuración en las variables de entorno.",
          code: "INVALID_API_KEY",
        },
        { status: 401 }
      );
    }

    if (
      status === 429 ||
      lowerMsg.includes("quota") ||
      lowerMsg.includes("resource_exhausted")
    ) {
      return NextResponse.json(
        {
          error:
            "Se alcanzó el límite de peticiones de la API de Gemini. Espera unos segundos e inténtalo de nuevo.",
          code: "RATE_LIMIT",
        },
        { status: 429 }
      );
    }

    if (
      status === 503 ||
      err?.name === "AbortError" ||
      err?.name === "TimeoutError" ||
      lowerMsg.includes("unavailable") ||
      lowerMsg.includes("high demand") ||
      lowerMsg.includes("overloaded") ||
      lowerMsg.includes("aborted") ||
      lowerMsg.includes("timeout")
    ) {
      return NextResponse.json(
        {
          error:
            "Los servidores de Gemini tienen alta demanda temporalmente. Intenta nuevamente en unos segundos.",
          code: "MODEL_OVERLOADED",
        },
        { status: 503 }
      );
    }

    return NextResponse.json(
      {
        error:
          "Ocurrió un error al consultar Gemini. Verifica tu conexión e inténtalo nuevamente.",
      },
      { status: 500 }
    );
  }
}
