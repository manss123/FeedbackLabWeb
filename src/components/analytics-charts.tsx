import { useId } from "react";
import { ParentSize } from "@visx/responsive";
import { scaleBand, scaleLinear } from "@visx/scale";
import { Bar, LinePath } from "@visx/shape";
import { LinearGradient } from "@visx/gradient";

export const chartColors = ["#7c3aed", "#059669", "#0284c7", "#d97706", "#db2777"];
export type ChartSeries = { key: string; label: string; color?: string };
type Row = Record<string, unknown>;
const numeric = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const fmt = (v: unknown) => (numeric(v) ? Number(v.toFixed(2)).toString() : "ไม่มีข้อมูล");
const gradientEnd = (color: string) =>
  ({
    "#7c3aed": "#c084fc",
    "#8b5cf6": "#38bdf8",
    "#059669": "#2dd4bf",
    "#0284c7": "#22d3ee",
    "#d97706": "#facc15",
    "#db2777": "#fb7185",
  })[color] ?? color;

function Legend({ series }: { series: ChartSeries[] }) {
  return (
    <div className="flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs text-slate-600">
      {series.map((s, i) => (
        <span key={s.key} className="inline-flex items-center gap-2">
          <span
            className="size-2.5 rounded-full"
            style={{ background: s.color ?? chartColors[i % 5] }}
          />
          {s.label}
        </span>
      ))}
    </div>
  );
}
function Values({ data, xKey, series }: { data: Row[]; xKey: string; series: ChartSeries[] }) {
  return (
    <details className="mt-3 text-xs text-slate-600">
      <summary className="cursor-pointer py-2">ดูตัวเลขและชื่อมิติทั้งหมด</summary>
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr>
              <th className="p-2">รายการ</th>
              {series.map((s) => (
                <th className="p-2" key={s.key}>
                  {s.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((d, i) => (
              <tr key={i} className="border-t border-slate-100">
                <th className="p-2 font-medium">{String(d[xKey])}</th>
                {series.map((s) => (
                  <td key={s.key} className="p-2">
                    {fmt(d[s.key])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

export function GradientBars({
  data,
  xKey,
  series,
  max,
  threshold,
  integerTicks = false,
  showValues = true,
  ariaLabel = "กราฟแท่งเปรียบเทียบคะแนน ดูข้อมูลตัวเลขได้ใต้กราฟ",
}: {
  data: Row[];
  xKey: string;
  series: ChartSeries[];
  max?: number;
  threshold?: number;
  integerTicks?: boolean;
  showValues?: boolean;
  ariaLabel?: string;
}) {
  const id = useId().replace(/:/g, "");
  const ceiling =
    max ??
    Math.max(
      1,
      ...data.flatMap((d) => series.map((s) => (numeric(d[s.key]) ? (d[s.key] as number) : 0))),
    );
  const tickStep = integerTicks ? Math.max(1, Math.ceil(ceiling / 4)) : ceiling / 4;
  const tickCount = integerTicks ? Math.ceil(ceiling / tickStep) : 4;
  const ticks = Array.from({ length: tickCount + 1 }, (_, index) => index * tickStep);
  const axisMax = integerTicks ? tickCount * tickStep : ceiling;
  return (
    <div className="min-w-0">
      <div className="h-64 sm:h-72">
        <ParentSize>
          {({ width }) => {
            if (!width) return null;
            const w = Math.max(width, 240),
              h = 270,
              left = 38,
              bottom = 224;
            const x = scaleBand<string>({
              domain: data.map((d) => String(d[xKey])),
              range: [left, w - 12],
              padding: 0.3,
            });
            const y = scaleLinear({ domain: [0, axisMax], range: [bottom, 24] });
            const bw = Math.min(64, x.bandwidth() / Math.max(series.length, 1));
            return (
              <svg
                width="100%"
                height="100%"
                viewBox={`0 0 ${w} ${h}`}
                role="img"
                aria-label={ariaLabel}
              >
                {series.map((s, i) => (
                  <LinearGradient
                    key={s.key}
                    id={`${id}-${i}`}
                    from={s.color ?? chartColors[i % 5]}
                    to={gradientEnd(s.color ?? chartColors[i % 5])}
                    fromOpacity={1}
                    toOpacity={0.75}
                  />
                ))}
                {ticks.map((tick, index) => (
                  <g key={index}>
                    <line
                      x1={left}
                      x2={w - 12}
                      y1={y(tick)}
                      y2={y(tick)}
                      stroke="#e2e8f0"
                      strokeDasharray="3 5"
                    />
                    <text
                      x={left - 8}
                      y={y(tick) + 4}
                      textAnchor="end"
                      fontSize={11}
                      fill="#64748b"
                    >
                      {fmt(tick)}
                    </text>
                  </g>
                ))}
                {threshold !== undefined && (
                  <g>
                    <line
                      x1={left}
                      x2={w - 12}
                      y1={y(threshold)}
                      y2={y(threshold)}
                      stroke="#d97706"
                      strokeDasharray="5 4"
                    />
                    <text
                      x={w - 14}
                      y={y(threshold) - 5}
                      textAnchor="end"
                      fontSize={10}
                      fill="#b45309"
                    >
                      เกณฑ์ผ่าน {threshold}%
                    </text>
                  </g>
                )}
                {data.map((d, index) => (
                  <g key={index}>
                    {series.map((s, i) => {
                      const v = d[s.key];
                      if (!numeric(v)) return null;
                      const bx =
                        (x(String(d[xKey])) ?? 0) +
                        (x.bandwidth() - bw * series.length) / 2 +
                        i * bw;
                      return (
                        <g key={s.key} tabIndex={0} aria-label={`${d[xKey]} ${s.label}: ${fmt(v)}`}>
                          <title>{`${d[xKey]} · ${s.label}: ${fmt(v)}`}</title>
                          <Bar
                            x={bx + 2}
                            y={y(v)}
                            width={Math.max(1, bw - 4)}
                            height={Math.max(0, bottom - y(v))}
                            rx={5}
                            fill={`url(#${id}-${i})`}
                          />
                          {bw >= 23 && (
                            <text
                              x={bx + bw / 2}
                              y={y(v) - 6}
                              textAnchor="middle"
                              fontSize={10}
                              fill="#334155"
                            >
                              {fmt(v)}
                            </text>
                          )}
                        </g>
                      );
                    })}
                    <text
                      x={(x(String(d[xKey])) ?? 0) + x.bandwidth() / 2}
                      y={246}
                      textAnchor="middle"
                      fontSize={11}
                      fill="#475569"
                    >
                      {String(d[xKey]).length > Math.max(4, Math.floor(x.step() / 7))
                        ? `${String(d[xKey]).slice(0, Math.max(3, Math.floor(x.step() / 7) - 1))}…`
                        : String(d[xKey])}
                    </text>
                  </g>
                ))}
              </svg>
            );
          }}
        </ParentSize>
      </div>
      <Legend series={series} />
      {showValues && <Values data={data} xKey={xKey} series={series} />}
    </div>
  );
}

export function GradientRadar({
  data,
  xKey = "label",
  series,
  max = 100,
}: {
  data: Row[];
  xKey?: string;
  series: ChartSeries[];
  max?: number;
}) {
  const id = useId().replace(/:/g, "");
  if (!data.length)
    return <p className="py-8 text-center text-sm text-slate-500">ยังไม่มีข้อมูลสำหรับกราฟ</p>;
  const point = (index: number, value: number): [number, number] => {
    const angle = (index * Math.PI * 2) / Math.max(data.length, 1) - Math.PI / 2;
    return [
      200 + (Math.cos(angle) * 120 * value) / max,
      155 + (Math.sin(angle) * 120 * value) / max,
    ];
  };
  return (
    <div className="min-w-0">
      <svg
        className="mx-auto h-72 w-full"
        viewBox="0 0 400 310"
        role="img"
        aria-label="Radar เปรียบเทียบสมรรถนะ ตัวเลขรอบกราฟอ้างอิงชื่อมิติด้านล่าง"
      >
        {series.map((s, i) => (
          <LinearGradient
            key={s.key}
            id={`${id}-${i}`}
            from={s.color ?? chartColors[i % 5]}
            to={gradientEnd(s.color ?? chartColors[i % 5])}
            fromOpacity={0.42}
            toOpacity={0.06}
          />
        ))}
        {[1, 2, 3, 4, 5].map((n) => (
          <g key={n}>
            <LinePath
              data={[...data, data[0]].map((_, i) => point(i % data.length, (max * n) / 5))}
              x={(p) => p[0]}
              y={(p) => p[1]}
              stroke="#dbe4ee"
            />
            <text x={204} y={155 - (120 * n) / 5 + 12} fontSize={9} fill="#94a3b8">
              {fmt((max * n) / 5)}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const [x, y] = point(i, max);
          const [tx, ty] = point(i, max * 1.14);
          return (
            <g key={i}>
              <line x1={200} y1={155} x2={x} y2={y} stroke="#e2e8f0" />
              <text x={tx} y={ty + 4} textAnchor="middle" fontSize={12} fill="#475569">
                {i + 1}
              </text>
            </g>
          );
        })}
        {series.map((s, si) => {
          const complete = data.length >= 3 && data.every((d) => numeric(d[s.key]));
          return (
            <g key={s.key}>
              {complete && (
                <LinePath
                  data={[...data, data[0]].map((d, i) =>
                    point(i % data.length, d[s.key] as number),
                  )}
                  x={(p) => p[0]}
                  y={(p) => p[1]}
                  stroke={s.color ?? chartColors[si % 5]}
                  strokeWidth={2}
                  fill={`url(#${id}-${si})`}
                />
              )}
              {data.map((d, i) => {
                if (!numeric(d[s.key])) return null;
                const [cx, cy] = point(i, d[s.key] as number);
                return (
                  <circle
                    key={i}
                    cx={cx}
                    cy={cy}
                    r={4}
                    fill={s.color ?? chartColors[si % 5]}
                    stroke="white"
                    tabIndex={0}
                    aria-label={`${d[xKey]} ${s.label}: ${fmt(d[s.key])}`}
                  >
                    <title>{`${d[xKey]} · ${s.label}: ${fmt(d[s.key])}`}</title>
                  </circle>
                );
              })}
            </g>
          );
        })}
      </svg>
      <Legend series={series} />
      <ol className="mt-4 grid gap-2 text-xs text-slate-600 sm:grid-cols-2">
        {data.map((d, i) => (
          <li key={i}>
            {i + 1}. {String(d[xKey])}
          </li>
        ))}
      </ol>
      <Values data={data} xKey={xKey} series={series} />
    </div>
  );
}
