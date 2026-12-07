"use client";

import { BookOpen, Feather } from "lucide-react";

export default function WordClassificationCard({
  contentWords = [],
  functionWords = [],
}) {
  return (
    <section
      aria-label="Palabras de Contenido vs. Palabras de Función"
      className="rounded-2xl border-2 border-slate-200 bg-white p-5 shadow-sm sm:p-7"
    >
      <div className="mb-5 border-b border-slate-100 pb-3">
        <h3 className="text-lg font-extrabold text-slate-900 sm:text-xl">
          Palabras de Contenido vs. Palabras de Función
        </h3>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Columna Palabras de Contenido */}
        <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
                <BookOpen className="h-4 w-4" />
              </span>
              <div>
                <h4 className="text-base font-extrabold text-slate-900">
                  Palabras de Contenido
                </h4>
                <p className="text-xs font-medium text-blue-800">
                  Llevan acento rítmico y carga de significado
                </p>
              </div>
            </div>
            <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-bold text-blue-800">
              {contentWords.length}
            </span>
          </div>

          {contentWords.length === 0 ? (
            <p className="rounded-lg bg-white p-3 text-sm text-slate-500">
              No se identificaron palabras de contenido en esta entrada.
            </p>
          ) : (
            <ul className="space-y-3">
              {contentWords.map((item, index) => (
                <li
                  key={`${item.word}-${index}`}
                  className="rounded-xl border border-blue-100 bg-white p-3.5 shadow-2xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-lg font-extrabold tracking-tight text-blue-900">
                        {item.word}
                      </span>
                      {item.ipa && (
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-sm font-semibold text-slate-800">
                          {item.ipa}
                        </span>
                      )}
                    </div>
                    <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-bold text-blue-800">
                      {item.pos}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                    {item.roleExplanation}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Columna Palabras de Función */}
        <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500 text-white">
                <Feather className="h-4 w-4" />
              </span>
              <div>
                <h4 className="text-base font-extrabold text-slate-900">
                  Palabras de Función
                </h4>
                <p className="text-xs font-medium text-amber-900">
                  Se reducen o debilitan en habla fluida
                </p>
              </div>
            </div>
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900">
              {functionWords.length}
            </span>
          </div>

          {functionWords.length === 0 ? (
            <p className="rounded-lg bg-white p-3 text-sm text-slate-500">
              Esta oración no contiene palabras de función átonas.
            </p>
          ) : (
            <ul className="space-y-3">
              {functionWords.map((item, index) => (
                <li
                  key={`${item.word}-${index}`}
                  className="rounded-xl border border-amber-100 bg-white p-3.5 shadow-2xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-lg font-normal text-slate-700">
                        {item.word}
                      </span>
                      {item.ipa && (
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-sm font-semibold text-slate-800">
                          {item.ipa}
                        </span>
                      )}
                    </div>
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                      {item.pos}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                    {item.reductionNote}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
