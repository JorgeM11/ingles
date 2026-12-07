"use client";

import { Loader2 } from "lucide-react";

export default function LoadingSkeleton({ sentence }) {
  return (
    <div className="space-y-6" aria-busy="true" aria-live="polite">
      <div className="flex items-center gap-3 rounded-2xl border border-blue-200 bg-blue-50 px-5 py-4 text-blue-900">
        <Loader2 className="h-5 w-5 shrink-0 animate-spin text-blue-600" />
        <p className="text-sm font-semibold sm:text-base">
          Analizando entonación y sílabas fuertes para{" "}
          <span className="font-extrabold">&ldquo;{sentence}&rdquo;</span>...
        </p>
      </div>

      {/* Skeleton Tarjeta de Gráfico + Explicación */}
      <div className="animate-pulse rounded-2xl border-2 border-slate-200 bg-white p-6">
        <div className="space-y-2">
          <div className="h-4 w-48 rounded bg-slate-200" />
          <div className="h-7 w-72 rounded bg-slate-200" />
        </div>
        <div className="mt-5 h-10 w-full rounded-xl bg-slate-100" />
        <div className="mt-5 h-[340px] w-full rounded-xl bg-slate-100" />
        <div className="mt-5 h-16 w-full rounded-xl bg-blue-50/70" />
      </div>
    </div>
  );
}
