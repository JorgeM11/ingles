"use client";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  LabelList,
} from "recharts";
import { Activity, Sparkles } from "lucide-react";

function getPitchBandLabel(level) {
  if (level >= 7) return "Alto";
  if (level >= 4) return "Medio";
  return "Bajo";
}

function formatYAxisTick(value) {
  if (value === 2) return "Bajo";
  if (value === 5) return "Medio";
  if (value === 8) return "Alto";
  return "";
}

function hasStressedSegment(segments = []) {
  return segments.some((seg) => seg.isStressed);
}

function WordWithHighlight({ segments, word }) {
  if (!Array.isArray(segments) || segments.length === 0) {
    return <span className="font-medium text-slate-700">{word}</span>;
  }

  return (
    <span className="inline-flex items-baseline">
      {segments.map((seg, i) =>
        seg.isStressed ? (
          <span
            key={i}
            className="rounded bg-blue-600 px-1 py-0.5 font-extrabold text-white shadow-2xs"
          >
            {seg.text}
          </span>
        ) : (
          <span key={i} className="font-medium text-slate-700">
            {seg.text}
          </span>
        )
      )}
    </span>
  );
}

function CustomTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null;
  const point = payload[0].payload;
  const displaySegments =
    Array.isArray(point.wordSegments) && point.wordSegments.length > 0
      ? point.wordSegments
      : point.segments;
  const stressed = hasStressedSegment(point.segments);

  return (
    <div className="rounded-xl border border-slate-200 bg-white/95 px-4 py-3 shadow-lg backdrop-blur-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-lg">
          <WordWithHighlight segments={displaySegments} word={point.word} />
        </span>
        {point.isSubPoint && point.label && (
          <span className="rounded-md bg-blue-50 px-2 py-0.5 font-mono text-xs font-bold text-blue-800">
            {point.label}
          </span>
        )}
        {point.ipa && (
          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-800">
            {point.ipa}
          </span>
        )}
        <span
          className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
            stressed
              ? "bg-blue-100 text-blue-800"
              : "bg-slate-100 text-slate-600"
          }`}
        >
          {stressed ? "Sílaba / palabra acentuada" : "Átona"}
        </span>
      </div>
      <p className="mt-1.5 text-sm font-medium text-slate-700">
        Nivel de tono:{" "}
        <span className="font-bold text-slate-900">{point.pitchLevel}/10</span>{" "}
        <span className="text-slate-500">
          ({getPitchBandLabel(point.pitchLevel)})
        </span>
      </p>
      {point.annotation && (
        <p className="mt-1.5 rounded-md bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-800">
          {point.annotation}
        </p>
      )}
    </div>
  );
}

function renderCustomAnnotation(props) {
  const { x, y, value } = props;
  if (!value || typeof x !== "number" || typeof y !== "number") return null;

  const text = String(value);
  const approxWidth = Math.max(76, text.length * 6.8 + 18);
  const boxHeight = 22;
  const boxY = Math.max(4, y - 34);

  return (
    <g className="pointer-events-none">
      <rect
        x={x - approxWidth / 2}
        y={boxY}
        width={approxWidth}
        height={boxHeight}
        rx={6}
        fill="#eff6ff"
        stroke="#93c5fd"
        strokeWidth={1.2}
      />
      <text
        x={x}
        y={boxY + 14.5}
        textAnchor="middle"
        fill="#1e3a8a"
        fontSize={11}
        fontWeight={700}
      >
        {text}
      </text>
    </g>
  );
}

export default function PitchContourChart({ analysis }) {
  const chartData = (analysis?.pitchChartData || []).map((item, idx) => ({
    ...item,
    idx,
  }));

  const wordHighlights =
    Array.isArray(analysis?.wordHighlights) && analysis.wordHighlights.length > 0
      ? analysis.wordHighlights
      : chartData;

  function renderXAxisTick({ x, y, payload }) {
    const item = chartData[payload?.value];
    if (!item) return null;

    const segments =
      Array.isArray(item.segments) && item.segments.length > 0
        ? item.segments
        : [{ text: item.label || item.word, isStressed: false }];

    return (
      <g transform={`translate(${x},${y})`}>
        <text x={0} y={0} dy={16} textAnchor="end" transform="rotate(-25)">
          {segments.map((seg, i) => (
            <tspan
              key={i}
              fill={seg.isStressed ? "#1d4ed8" : "#64748b"}
              fontSize={seg.isStressed ? 15 : 13}
              fontWeight={seg.isStressed ? 800 : 500}
              textDecoration={seg.isStressed ? "underline" : "none"}
            >
              {seg.text}
            </tspan>
          ))}
        </text>
      </g>
    );
  }

  return (
    <section
      aria-label="Gráfico de Contorno de Entonación y Ritmo"
      className="rounded-2xl border-2 border-slate-200 bg-white p-5 shadow-sm sm:p-7"
    >
      <div className="border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-blue-700 uppercase">
          <Activity className="h-4 w-4" />
          <span>Entonación y Ritmo</span>
        </div>
        <h2 className="mt-1 text-xl font-extrabold text-slate-900 sm:text-2xl">
          &ldquo;{analysis.sentence}&rdquo;
        </h2>
      </div>

      {/* Tira visual por palabras destacando la sílaba fuerte */}
      <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 px-4 py-3">
        <span className="mr-1 text-xs font-bold tracking-wide text-slate-500 uppercase">
          Acento por palabra:
        </span>
        {wordHighlights.map((pt, idx) => (
          <span
            key={`${pt.word}-${idx}`}
            className="inline-flex items-center rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-sm shadow-2xs"
          >
            <WordWithHighlight segments={pt.segments} word={pt.word} />
          </span>
        ))}
      </div>

      {/* Gráfico Recharts */}
      <div className="mt-4 h-[360px] w-full sm:h-[400px]">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={chartData}
            margin={{ top: 46, right: 48, left: 12, bottom: 52 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="#e2e8f0"
              vertical={false}
            />

            <ReferenceLine y={2} stroke="#cbd5e1" strokeDasharray="5 5" />
            <ReferenceLine y={5} stroke="#94a3b8" strokeDasharray="5 5" />
            <ReferenceLine y={8} stroke="#cbd5e1" strokeDasharray="5 5" />

            <XAxis
              dataKey="idx"
              type="category"
              interval={0}
              tickLine={false}
              axisLine={{ stroke: "#cbd5e1", strokeWidth: 1.5 }}
              tick={renderXAxisTick}
              padding={{ left: 28, right: 28 }}
            />

            <YAxis
              domain={[0, 10]}
              ticks={[2, 5, 8]}
              tickFormatter={formatYAxisTick}
              tickLine={false}
              axisLine={false}
              width={54}
              tick={{ fill: "#475569", fontSize: 13, fontWeight: 700 }}
            />

            <Tooltip content={<CustomTooltip />} />

            <Line
              type="monotone"
              dataKey="pitchLevel"
              stroke="#2563eb"
              strokeWidth={3}
              dot={{
                r: 6,
                fill: "#2563eb",
                stroke: "#ffffff",
                strokeWidth: 2.5,
              }}
              activeDot={{
                r: 8,
                fill: "#1d4ed8",
                stroke: "#ffffff",
                strokeWidth: 2.5,
              }}
              isAnimationActive={true}
              animationDuration={450}
            >
              <LabelList
                dataKey="annotation"
                position="top"
                content={renderCustomAnnotation}
              />
            </Line>
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Leyenda inferior */}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5 font-semibold text-blue-700">
            <span className="h-3 w-3 rounded-sm bg-blue-600" />
            Resaltado en azul / MAYÚSCULAS = Sílaba que suena fuerte
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-600">
            <span className="h-3 w-3 rounded-sm border border-slate-300 bg-white" />
            minúsculas = Sílabas suaves o reducidas
          </span>
        </div>
        <span className="font-medium text-slate-500">
          Escala: 1-3 Bajo · 4-6 Medio · 7-10 Alto
        </span>
      </div>

      {/* Explicación breve estilo Gemini */}
      {analysis?.explanation && (
        <div className="mt-4 flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50/70 p-4">
          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white">
            <Sparkles className="h-4 w-4" />
          </span>
          <p className="text-sm leading-relaxed font-medium text-slate-800 sm:text-base">
            {analysis.explanation}
          </p>
        </div>
      )}
    </section>
  );
}
