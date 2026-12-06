"use client";

import { Loader2 } from "lucide-react";

export default function LoadingSkeleton({ sentence }) {
  return (
    <div className="space-y-6" aria-busy="true" aria-live="polite">
      <div className="flex items-center gap-3 rounded-2xl border border-blue-200 bg-blue-50 px-5 py-4 text-blue-900">
        <Loader2 className="h-5 w-5 shrink-0 animate-spin text-blue-600" />
        <p className="text-sm font-semibold sm:text-base">
          Analizando entonación, sílabas tónicas y reducciones para{" "}
          <span className="font-extrabold">&ldquo;{sentence}&rdquo;</span>...
        </p>
      </div>

      {/* Skeleton Tarjeta 1: Gráfico */}
      <div className="animate-pulse rounded-2xl border-2 border-slate-200 bg-white p-6">
        <div className="space-y-2">
          <div className="h-4 w-48 rounded bg-slate-200" />
          <div className="h-7 w-72 rounded bg-slate-200" />
        </div>
        <div className="mt-5 h-10 w-full rounded-xl bg-slate-100" />
        <div className="mt-5 h-[320px] w-full rounded-xl bg-slate-100" />
      </div>

      {/* Skeleton Tarjeta 2: Columnas */}
      <div className="animate-pulse rounded-2xl border-2 border-slate-200 bg-white p-6">
        <div className="h-6 w-80 rounded bg-slate-200" />
        <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="h-56 rounded-xl bg-slate-100" />
          <div className="h-56 rounded-xl bg-slate-100" />
        </div>
      </div>

      {/* Skeleton Tarjeta 3: Pasos */}
      <div className="animate-pulse rounded-2xl border-2 border-slate-200 bg-white p-6">
        <div className="h-6 w-72 rounded bg-slate-200" />
        <div className="mt-5 space-y-3">
          <div className="h-20 rounded-xl bg-slate-100" />
          <div className="h-20 rounded-xl bg-slate-100" />
          <div className="h-20 rounded-xl bg-slate-100" />
        </div>
      </div>
    </div>
  );
}
