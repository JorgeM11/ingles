"use client";

import { useRef, useState } from "react";
import { AudioWaveform, AlertCircle, ClipboardPaste, X } from "lucide-react";
import PitchContourChart from "./PitchContourChart";
import WordClassificationCard from "./WordClassificationCard";
import IntonationBreakdownCard from "./IntonationBreakdownCard";
import LoadingSkeleton from "./LoadingSkeleton";

export default function IntonationLabClient() {
  const [sentence, setSentence] = useState("");
  const [activeQuery, setActiveQuery] = useState("");
  const [analysis, setAnalysis] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [isInputFocused, setIsInputFocused] = useState(false);

  const inputRef = useRef(null);

  async function analyzeSentence(rawText) {
    const trimmed = rawText.trim();
    if (!trimmed) {
      setError(
        "Por favor escribe una oración en inglés antes de analizar la entonación."
      );
      inputRef.current?.focus();
      return;
    }

    setError("");
    setSentence(trimmed);
    setIsLoading(true);
    setActiveQuery(trimmed);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sentence: trimmed }),
      });

      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          payload?.error ||
            "No se pudo completar el análisis. Intenta nuevamente."
        );
      }

      setAnalysis(payload);
    } catch (err) {
      setError(
        err?.message ||
          "Error de conexión al comunicarse con el servidor de análisis."
      );
    } finally {
      setIsLoading(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    analyzeSentence(sentence);
  }

  async function handlePasteClick() {
    try {
      if (!navigator?.clipboard?.readText) {
        setError(
          "Tu navegador no permite leer el portapapeles desde este botón. Puedes pegar directamente con Ctrl+V."
        );
        return;
      }
      const clipboardText = await navigator.clipboard.readText();
      const normalized = clipboardText.replace(/\r?\n/g, " ").trim();
      if (!normalized) {
        setError("El portapapeles está vacío o no contiene texto.");
        return;
      }
      setError("");
      setSentence(normalized);
      inputRef.current?.focus();
    } catch {
      setError(
        "El navegador bloqueó el acceso al portapapeles. Puedes pegar directamente con Ctrl+V."
      );
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      {/* Barra superior */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-4 sm:px-6">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
            <AudioWaveform className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-950 sm:text-2xl">
            Intonation Lab
          </h1>
        </div>
      </header>

      <main className="mx-auto mt-6 max-w-5xl space-y-6 px-4 sm:px-6">
        {/* Sección Superior: Buscador */}
        <section
          aria-label="Buscador de oración en inglés"
          className="rounded-2xl border-2 border-slate-200 bg-white p-5 shadow-sm sm:p-7"
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            <label
              htmlFor="sentence-input"
              className="block text-sm font-bold tracking-wide text-slate-700 uppercase"
            >
              Oración en inglés
            </label>

            <div className="flex flex-col gap-3 sm:flex-row">
              <div
                className="relative flex-1"
                onBlur={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget)) {
                    setIsInputFocused(false);
                  }
                }}
              >
                {isInputFocused && !isLoading && (
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={handlePasteClick}
                    className="absolute -top-3.5 right-3 z-10 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-blue-200 bg-white px-3 py-1 text-xs font-bold text-blue-700 shadow-md transition hover:border-blue-400 hover:bg-blue-50 focus:ring-2 focus:ring-blue-300 focus:outline-none"
                    title="Reemplazar el texto actual con lo que tienes en el portapapeles"
                  >
                    <ClipboardPaste className="h-3.5 w-3.5" />
                    <span>Pegar</span>
                  </button>
                )}

                <input
                  ref={inputRef}
                  id="sentence-input"
                  type="text"
                  value={sentence}
                  onFocus={() => setIsInputFocused(true)}
                  onChange={(e) => {
                    setSentence(e.target.value);
                    if (error) setError("");
                  }}
                  placeholder="Escribe aquí una oración en inglés..."
                  disabled={isLoading}
                  autoComplete="off"
                  spellCheck="false"
                  className="w-full rounded-xl border-2 border-slate-300 bg-slate-50 px-4 py-3.5 pr-11 text-lg font-semibold text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:ring-4 focus:ring-blue-100 focus:outline-none disabled:opacity-60 sm:text-xl"
                />
                {sentence && !isLoading && (
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setSentence("");
                      inputRef.current?.focus();
                    }}
                    aria-label="Limpiar texto"
                    className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-200 hover:text-slate-700"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="inline-flex shrink-0 cursor-pointer items-center justify-center rounded-xl bg-blue-600 px-6 py-3.5 text-base font-bold text-white shadow-sm transition hover:bg-blue-700 focus:ring-4 focus:ring-blue-200 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 sm:text-lg"
              >
                <span>
                  {isLoading ? "Analizando..." : "Analizar Entonación"}
                </span>
              </button>
            </div>
          </form>
        </section>

        {/* Banner de Error */}
        {error && (
          <div
            role="alert"
            className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border-2 border-red-200 bg-red-50 p-4 text-red-900 sm:p-5"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
              <div className="flex-1">
                <h3 className="text-sm font-extrabold tracking-wide text-red-800 uppercase">
                  No se pudo analizar la oración
                </h3>
                <p className="mt-1 text-sm font-medium text-red-800 sm:text-base">
                  {error}
                </p>
              </div>
            </div>
            {sentence.trim() && !isLoading && (
              <button
                type="button"
                onClick={() => analyzeSentence(sentence)}
                className="cursor-pointer rounded-xl border border-red-300 bg-white px-3.5 py-2 text-xs font-bold text-red-800 transition hover:bg-red-100"
              >
                Reintentar
              </button>
            )}
          </div>
        )}

        {/* Estado de carga o resultados */}
        {isLoading ? (
          <LoadingSkeleton sentence={activeQuery} />
        ) : analysis ? (
          <div className="space-y-6">
            {/* Tarjeta 1: Gráfico de Contorno */}
            <PitchContourChart analysis={analysis} />

            {/* Tarjeta 2: Palabras de Contenido vs. Función */}
            <WordClassificationCard
              contentWords={analysis.contentWords}
              functionWords={analysis.functionWords}
            />

            {/* Tarjeta 3: Guía Paso a Paso */}
            <IntonationBreakdownCard steps={analysis.intonationBreakdown} />
          </div>
        ) : (
          <section className="rounded-2xl border-2 border-dashed border-slate-300 bg-white/70 p-8 text-center sm:p-12">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-100 text-blue-700">
              <AudioWaveform className="h-7 w-7" />
            </div>
            <h2 className="mt-4 text-xl font-extrabold text-slate-900">
              Listo para analizar
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">
              Escribe cualquier oración en inglés en el campo superior y presiona{" "}
              <span className="font-semibold text-slate-800">Enter</span> o haz
              clic en{" "}
              <span className="font-semibold text-slate-800">
                Analizar Entonación
              </span>{" "}
              para ver el contorno por palabras, las sílabas fuertes, el análisis gramatical y la guía paso a paso.
            </p>
          </section>
        )}
      </main>
    </div>
  );
}
