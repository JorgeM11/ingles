"use client";

import { ListOrdered } from "lucide-react";

export default function IntonationBreakdownCard({ steps = [] }) {
  return (
    <section
      aria-label="Guía Paso a Paso de Subidas y Bajadas de Tono"
      className="rounded-2xl border-2 border-slate-200 bg-white p-5 shadow-sm sm:p-7"
    >
      <div className="mb-5 flex items-center gap-2.5 border-b border-slate-100 pb-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white">
          <ListOrdered className="h-5 w-5" />
        </span>
        <h3 className="text-lg font-extrabold text-slate-900 sm:text-xl">
          Guía Paso a Paso de Subidas y Bajadas de Tono
        </h3>
      </div>

      {steps.length === 0 ? (
        <p className="text-sm text-slate-500">
          No se generaron pasos de entonación para esta oración.
        </p>
      ) : (
        <ol className="space-y-4">
          {steps.map((step, index) => (
            <li
              key={`${step.stepTitle}-${index}`}
              className="flex gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 transition hover:border-blue-200 hover:bg-blue-50/30 sm:p-5"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-600 text-base font-extrabold text-white shadow-xs">
                {index + 1}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h4 className="text-base font-extrabold text-slate-900 sm:text-lg">
                    {step.stepTitle}
                  </h4>
                  {step.highlightText && (
                    <span className="rounded-lg border border-blue-200 bg-blue-100/80 px-2.5 py-0.5 font-mono text-sm font-bold text-blue-900">
                      {step.highlightText}
                    </span>
                  )}
                </div>
                <p className="mt-2 text-base leading-relaxed text-slate-700">
                  {step.explanation}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
