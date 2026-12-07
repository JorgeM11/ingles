import { NextResponse } from "next/server";
import { GoogleGenAI, Type } from "@google/genai";

export const maxDuration = 60;

const PRIMARY_MODEL = "gemini-2.5-flash";

const MODEL_ATTEMPTS = [
  { model: PRIMARY_MODEL, timeoutMs: 14000 },
  { model: PRIMARY_MODEL, timeoutMs: 14000, delayBeforeMs: 500 },
  { model: "gemini-3.5-flash", timeoutMs: 10000 },
  { model: "gemini-3.5-flash-lite", timeoutMs: 10000 },
  { model: "gemini-3.8-flash", timeoutMs: 10000 },
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function isRetryableModelError(err) {
  const status = err?.status || err?.statusCode;
  const name = err?.name || "";
  const msg = String(err?.message || "").toLowerCase();
  if (status === 401 || status === 403 || msg.includes("api key") || msg.includes("api_key_invalid")) {
    return false;
  }
  return (
    name === "AbortError" ||
    name === "TimeoutError" ||
    status === 503 ||
    status === 500 ||
    status === 429 ||
    status === 404 ||
    msg.includes("unavailable") ||
    msg.includes("high demand") ||
    msg.includes("overloaded") ||
    msg.includes("quota") ||
    msg.includes("aborted") ||
    msg.includes("timeout") ||
    msg.includes("fetch failed")
  );
}

async function generateWithFallback(ai, sentence) {
  let lastError;
  for (const attempt of MODEL_ATTEMPTS) {
    if (attempt.delayBeforeMs) {
      await sleep(attempt.delayBeforeMs);
    }
    try {
      const config = {
        systemInstruction: SYSTEM_INSTRUCTION,
        temperature: 0.2,
        abortSignal: AbortSignal.timeout(attempt.timeoutMs),
        responseMimeType: "application/json",
        responseSchema: analysisResponseSchema,
      };
      if (attempt.model === PRIMARY_MODEL) {
        config.thinkingConfig = { thinkingBudget: 0 };
      }

      const result = await ai.models.generateContent({
        model: attempt.model,
        contents: `Analiza la entonación, el ritmo, las palabras de contenido/función y la transcripción en IPA de la siguiente oración en inglés:\n\n"${sentence}"`,
        config,
      });
      return { response: result, modelUsed: attempt.model };
    } catch (err) {
      lastError = err;
      console.warn(
        `Fallo en modelo ${attempt.model}:`,
        err?.status || err?.name || err?.message
      );
      if (!isRetryableModelError(err)) {
        throw err;
      }
    }
  }
  throw lastError;
}

const analysisResponseSchema = {
  type: Type.OBJECT,
  description:
    "Análisis fonético en IPA, rítmico y de entonación de una oración en inglés para proyección en clase.",
  properties: {
    sentence: {
      type: Type.STRING,
      description: "La oración original exacta ingresada por el usuario.",
    },
    sentenceIpa: {
      type: Type.STRING,
      description:
        'Transcripción fonética completa de la oración en Alfabeto Fonético Internacional (IPA) reflejando habla natural conectada, marcas de acento (ˈ, ˌ) y formas débiles, encerrada entre barras, ej. "/ˈsʌmbədi ɪz ˈɡoʊɪŋ tə ɡɛt ˈhɜːrt/".',
    },
    contentWords: {
      type: Type.ARRAY,
      description:
        "Lista de palabras de contenido (sustantivos, verbos principales, adjetivos, adverbios, interrogativos, negativos, pronombres indefinidos con carga semántica) que llevan acento rítmico.",
      items: {
        type: Type.OBJECT,
        properties: {
          word: {
            type: Type.STRING,
            description: "Palabra o contracción en inglés.",
          },
          ipa: {
            type: Type.STRING,
            description:
              'Transcripción en IPA estándar con marca de acento, ej. "/ˈsʌmbədi/", "/ˈhɜːrt/".',
          },
          pos: {
            type: Type.STRING,
            description:
              'Categoría gramatical en español, ej. "Pronombre indefinido", "Verbo principal", "Adverbio interrogativo".',
          },
          roleExplanation: {
            type: Type.STRING,
            description:
              "Explicación breve y clara en español de por qué lleva acento, usando notación IPA (/.../) para describir los sonidos o sílabas tónicas.",
          },
        },
        required: ["word", "ipa", "pos", "roleExplanation"],
      },
    },
    functionWords: {
      type: Type.ARRAY,
      description:
        "Lista de palabras de función (artículos, preposiciones, pronombres personales, verbos auxiliares, partículas) que suelen debilitarse o reducirse.",
      items: {
        type: Type.OBJECT,
        properties: {
          word: {
            type: Type.STRING,
            description: "Palabra de función en inglés.",
          },
          ipa: {
            type: Type.STRING,
            description:
              'Transcripción IPA de la forma débil o reducida usada en esta oración, ej. "/tə/", "/ɪz/", "/əv/".',
          },
          pos: {
            type: Type.STRING,
            description:
              'Categoría gramatical en español, ej. "Verbo auxiliar", "Preposición", "Pronombre".',
          },
          reductionNote: {
            type: Type.STRING,
            description:
              'Explicación usando IPA (forma fuerte vs. forma débil) de cómo se reduce al hablar, ej. "Forma débil /tə/ con schwa en lugar de la forma fuerte /tuː/".',
          },
        },
        required: ["word", "ipa", "pos", "reductionNote"],
      },
    },
    intonationBreakdown: {
      type: Type.ARRAY,
      description:
        "Pasos numerados ordenados cronológicamente de principio a fin explicando las subidas, mesetas, foco nuclear y caída o subida final usando IPA cuando se mencionen sonidos.",
      items: {
        type: Type.OBJECT,
        properties: {
          stepTitle: {
            type: Type.STRING,
            description:
              'Título corto del paso prosódico, ej. "Inicio con acento inicial", "Foco principal (Nuclear Stress)", "Caída final".',
          },
          highlightText: {
            type: Type.STRING,
            description:
              "Fragmento exacto o palabras en inglés a destacar en este paso.",
          },
          explanation: {
            type: Type.STRING,
            description:
              "Explicación pedagógica clara en español sobre qué hace la voz (sube, se mantiene, cae) y su realización fonética en IPA (/.../).",
          },
        },
        required: ["stepTitle", "highlightText", "explanation"],
      },
    },
    pitchChartData: {
      type: Type.ARRAY,
      description:
        "Array ordenado PALABRA POR PALABRA de toda la oración (sin dividir una misma palabra en múltiples puntos del eje X) para graficar el contorno de entonación.",
      items: {
        type: Type.OBJECT,
        properties: {
          word: {
            type: Type.STRING,
            description:
              'La palabra completa tal como aparece en la oración (incluyendo contracciones como "shouldn\'t\'ve" o palabras largas como "Somebody").',
          },
          ipa: {
            type: Type.STRING,
            description:
              'Transcripción IPA de esa palabra en el contexto de la oración, ej. "/ˈsʌmbədi/", "/tə/", "/ˈhɜːrt/".',
          },
          segments: {
            type: Type.ARRAY,
            description:
              'Segmentos ordenados que al concatenarse forman exactamente la palabra completa, destacando qué sílaba dentro de la palabra suena fuerte. Ej. para "Somebody": [{"text":"SOME","isStressed":true},{"text":"body","isStressed":false}]; para "important": [{"text":"im","isStressed":false},{"text":"POR","isStressed":true},{"text":"tant","isStressed":false}]; para "shouldn\'t\'ve": [{"text":"SHOULD","isStressed":true},{"text":"n\'t\'ve","isStressed":false}]; para "to": [{"text":"to","isStressed":false}].',
            items: {
              type: Type.OBJECT,
              properties: {
                text: {
                  type: Type.STRING,
                  description:
                    "Fragmento de la palabra. Usa MAYÚSCULAS si isStressed es true y minúsculas si es false (respetando 'I' si es el pronombre átono).",
                },
                isStressed: {
                  type: Type.BOOLEAN,
                  description:
                    "true únicamente en la sílaba fuerte/tónica de esa palabra si la palabra lleva acento en la oración; false en sílabas átonas o palabras de función reducidas.",
                },
              },
              required: ["text", "isStressed"],
            },
          },
          pitchLevel: {
            type: Type.INTEGER,
            minimum: 1,
            maximum: 10,
            description:
              "Nivel de tono (pitch) de esa palabra en el contorno, del 1 al 10: 1-3 Bajo, 4-6 Medio, 7-10 Alto.",
          },
          annotation: {
            type: Type.STRING,
            nullable: true,
            description:
              'Etiqueta corta para mostrar encima de puntos clave en el gráfico (ej. "Acento inicial", "Acento secundario", "Foco principal", "Caída final", "Subida final"), o null si es una palabra de transición.',
          },
        },
        required: ["word", "ipa", "segments", "pitchLevel", "annotation"],
      },
    },
  },
  required: [
    "sentence",
    "sentenceIpa",
    "contentWords",
    "functionWords",
    "intonationBreakdown",
    "pitchChartData",
  ],
};

const SYSTEM_INSTRUCTION = [
  "Eres un profesor experto en fonética, fonología y prosodia del inglés americano/estándar (stress-timed rhythm, sentence stress, weak forms e intonation contours).",
  "Tu trabajo es analizar oraciones en inglés para que un profesor las proyecte en vivo durante su clase a estudiantes hispanohablantes.",
  "",
  "Reglas estrictas para el análisis:",
  "1. Idioma y uso obligatorio del IPA:",
  "   - Todas las explicaciones pedagógicas, categorías gramaticales y anotaciones deben estar en español claro.",
  '   - SIEMPRE que des una explicación fonética o describas cómo suena una palabra, sílaba, contracción o reducción, usa exclusivamente el Alfabeto Fonético Internacional (IPA) estándar encerrado entre barras /.../ (con marcas de acento primario ˈ y secundario ˌ, schwa /ə/, etc.). NUNCA uses aproximaciones ortográficas como "som-ba-di", "gona" o "shud-nt-av"; usa siempre IPA real (ej. /ˈsʌmbədi/, /ˈɡʌnə/, /ˈʃʊdn̩təv/, /tə/).',
  "   - Incluye la transcripción completa en sentenceIpa reflejando el habla conectada natural.",
  "2. Content Words vs. Function Words:",
  "   - Content Words: sustantivos, verbos principales, adjetivos, adverbios, palabras interrogativas (wh-words), negaciones y pronombres con foco semántico. Incluye su ipa y explica en roleExplanation por qué recibe acento y qué sílaba lleva ˈ.",
  "   - Function Words: artículos, preposiciones, pronombres personales átonos, conjunciones y verbos auxiliares. Incluye su ipa reducido en contexto y explica en reductionNote la reducción comparando forma fuerte vs. forma débil en IPA (ej. /tuː/ -> /tə/).",
  "3. Datos del gráfico por PALABRA (pitchChartData):",
  "   - NO separes las palabras en múltiples puntos del gráfico. Cada elemento de pitchChartData debe corresponder a UNA PALABRA completa de la oración en orden exacto de izquierda a derecha.",
  "   - Incluye ipa de cada palabra en su realización contextual.",
  "   - Dentro de cada palabra, usa segments para dividir internamente la palabra e indicar qué sílaba suena fuerte (isStressed: true, en MAYÚSCULAS) y qué parte suena débil (isStressed: false, en minúsculas):",
  "   - REGLA ESTRICTA DE NEGRITAS/ACENTO: SOLO las palabras de contenido (contentWords) pueden tener un segmento con isStressed: true (en MAYÚSCULAS). Las palabras de función (functionWords) SIEMPRE deben llevar isStressed: false en todos sus segmentos y escribirse en minúsculas (salvo 'I'), INCLUSO si suben de tono (pitchLevel alto) al final de una pregunta de Sí/No (ej. en 'Are you coming with us?', 'us?' sube a pitchLevel 9 pero mantiene isStressed: false y texto 'us?').",
  '     * Ejemplo: "Somebody" -> [{"text": "SOME", "isStressed": true}, {"text": "body", "isStressed": false}]',
  '     * Ejemplo: "shouldn\'t\'ve" -> [{"text": "SHOULD", "isStressed": true}, {"text": "n\'t\'ve", "isStressed": false}]',
  '     * Ejemplo: "important" -> [{"text": "im", "isStressed": false}, {"text": "POR", "isStressed": true}, {"text": "tant", "isStressed": false}]',
  '     * Ejemplo: "hurt" -> [{"text": "HURT", "isStressed": true}]',
  '     * Ejemplo de palabra de función átona ("is", "to", "it", "I"): [{"text": "to", "isStressed": false}] (para "I" átono usa {"text": "I", "isStressed": false}).',
  "   - Concatenar los text de segments debe reconstruir exactamente la palabra completa.",
  "4. Reglas obligatorias de Contorno de Entonación (pitchLevel 1-10) e intonationBreakdown:",
  "   - Escala: 1-3 = Tono Bajo, 4-6 = Tono Medio, 7-10 = Tono Alto.",
  "   - CLASIFICACIÓN OBLIGATORIA DEL TONO FINAL:",
  '     a) PREGUNTAS DE SÍ / NO (Yes/No Questions): Toda pregunta cerrada que se responde con "sí" o "no" (por ejemplo, que inicia con auxiliar/modal/be/do/have como "Do you...?", "Are you...?", "Can I...?", "Is it...?", "Did she...?", "Have you...?", "Will they...?", o enunciados con "?" de confirmación como "You\'re sure?"):',
  "        * SIEMPRE terminan con entonación ASCENDENTE (Rising intonation / Subida final).",
  "        * En pitchChartData, el tono empieza medio/bajo y SUBE de forma clara e inequívoca hacia la última palabra de la oración, terminando en nivel Alto (pitchLevel 8, 9 o 10, siendo el punto final más alto que la meseta previa).",
  '        * En la última palabra (o subida final), coloca annotation: "Subida final" y en intonationBreakdown explica explícitamente que las preguntas de Sí/No en inglés terminan con tono ascendente.',
  '     b) PREGUNTAS WH- (Information Questions con What, Where, When, Why, Who, How) y ORACIONES DECLARATIVAS (afirmativas/negativas):',
  "        * Terminan con entonación DESCENDENTE (Falling intonation / Caída final): suben al foco nuclear (pitchLevel 7-9) y bajan al final (pitchLevel 1-3 si hay sílabas post-nucleares, o caída tonal explicada en el paso final).",
  "   - Asegúrate de que pitchChartData y intonationBreakdown coincidan al 100% en la dirección del tono final y en las transcripciones IPA.",
  "5. Anotaciones (annotation):",
  '   - Pon etiquetas breves y útiles SOLO en los puntos clave (3 a 4 anotaciones por oración), por ejemplo: "Acento inicial", "Acento secundario", "Foco principal", "Caída final" o "Subida final", y null en las demás palabras.',
].join("\n");

function normalizeToken(text) {
  return String(text ?? "")
    .toLowerCase()
    .replace(/^[^a-z0-9']+|[^a-z0-9']+$/g, "");
}

function sanitizeSegments(segments, fallbackWord, forceUnstressed = false) {
  if (forceUnstressed) {
    return [{ text: fallbackWord, isStressed: false }];
  }
  if (!Array.isArray(segments) || segments.length === 0) {
    return [{ text: fallbackWord, isStressed: false }];
  }
  const cleaned = segments
    .filter((seg) => typeof seg?.text === "string" && seg.text.length > 0)
    .map((seg) => ({
      text: seg.text,
      isStressed: Boolean(seg.isStressed),
    }));

  return cleaned.length > 0
    ? cleaned
    : [{ text: fallbackWord, isStressed: false }];
}

function sanitizeAnalysis(raw, originalSentence) {
  const clampPitch = (val) => {
    const num = Number(val);
    if (!Number.isFinite(num)) return 5;
    return Math.min(10, Math.max(1, Math.round(num)));
  };

  const contentWords = Array.isArray(raw?.contentWords)
    ? raw.contentWords.map((item) => ({
        word: String(item?.word ?? "").trim(),
        ipa: String(item?.ipa ?? "").trim(),
        pos: String(item?.pos ?? "Palabra de contenido").trim(),
        roleExplanation: String(item?.roleExplanation ?? "").trim(),
      }))
    : [];

  const functionWords = Array.isArray(raw?.functionWords)
    ? raw.functionWords.map((item) => ({
        word: String(item?.word ?? "").trim(),
        ipa: String(item?.ipa ?? "").trim(),
        pos: String(item?.pos ?? "Palabra de función").trim(),
        reductionNote: String(item?.reductionNote ?? "").trim(),
      }))
    : [];

  const contentTokenSet = new Set(
    contentWords.map((w) => normalizeToken(w.word)).filter(Boolean)
  );
  const functionTokenSet = new Set(
    functionWords.map((w) => normalizeToken(w.word)).filter(Boolean)
  );

  return {
    sentence: originalSentence,
    sentenceIpa:
      typeof raw?.sentenceIpa === "string" ? raw.sentenceIpa.trim() : "",
    contentWords,
    functionWords,
    intonationBreakdown: Array.isArray(raw?.intonationBreakdown)
      ? raw.intonationBreakdown.map((step) => ({
          stepTitle: String(step?.stepTitle ?? "").trim(),
          highlightText: String(step?.highlightText ?? "").trim(),
          explanation: String(step?.explanation ?? "").trim(),
        }))
      : [],
    pitchChartData: Array.isArray(raw?.pitchChartData)
      ? raw.pitchChartData
          .filter((pt) => typeof pt?.word === "string" && pt.word.trim())
          .map((pt) => {
            const word = pt.word.trim();
            const token = normalizeToken(word);
            const isOnlyFunctionWord =
              Boolean(token) &&
              functionTokenSet.has(token) &&
              !contentTokenSet.has(token);

            return {
              word,
              ipa: String(pt?.ipa ?? "").trim(),
              segments: sanitizeSegments(
                pt.segments,
                word,
                isOnlyFunctionWord
              ),
              pitchLevel: clampPitch(pt.pitchLevel),
              annotation:
                typeof pt.annotation === "string" && pt.annotation.trim()
                  ? pt.annotation.trim()
                  : null,
            };
          })
      : [],
  };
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

    const { response, modelUsed } = await generateWithFallback(ai, sentence);
    console.info(`Análisis completado usando modelo: ${modelUsed}`);

    const rawText = response?.text;
    if (!rawText) {
      return NextResponse.json(
        {
          error:
            "Gemini no devolvió contenido en la respuesta. Inténtalo de nuevo.",
        },
        { status: 502 }
      );
    }

    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      return NextResponse.json(
        {
          error:
            "No se pudo interpretar la respuesta estructurada del modelo. Inténtalo de nuevo.",
        },
        { status: 502 }
      );
    }

    const sanitized = sanitizeAnalysis(parsed, sentence);

    if (sanitized.pitchChartData.length === 0) {
      return NextResponse.json(
        {
          error:
            "El análisis no generó palabras válidas para el gráfico. Intenta reformular la oración.",
        },
        { status: 502 }
      );
    }

    return NextResponse.json(sanitized, { status: 200 });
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

    if (status === 429 || lowerMsg.includes("quota") || lowerMsg.includes("resource_exhausted")) {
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
