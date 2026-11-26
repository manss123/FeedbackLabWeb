import { useState } from "react";
import { GradientRadar } from "./analytics-charts";
import type { SessionAiScores } from "@/lib/firestore";
import type { FinalSummaryReport } from "@/types/unity.types";

export const qualityAxes = [
  { key: "speechClarity", label: "Speech Clarity · ความชัดเจนของข้อความ" },
  {
    key: "linguisticAppropriateness",
    label: "Linguistic Appropriateness · ภาษาและโครงสร้างประโยค",
  },
  { key: "balance", label: "Balance · สมดุลข้อเสนอแนะเชิงบวกและแก้ไข" },
  { key: "intentConsistency", label: "Intent Consistency · ความสอดคล้องกับเป้าหมาย" },
] as const;
export function QualityRadar({
  first,
  second,
}: {
  first?: SessionAiScores | null;
  second?: SessionAiScores | null;
}) {
  return (
    <GradientRadar
      data={qualityAxes.map((a) => ({
        label: a.label,
        first: first?.[a.key] ?? null,
        second: second?.[a.key] ?? null,
      }))}
      series={[
        { key: "first", label: "รอบแรก", color: "#8b5cf6" },
        { key: "second", label: "รอบสอง (หลังโค้ช)", color: "#059669" },
      ]}
    />
  );
}
type QualityScenario = {
  scenarioId: string;
  sessionId: string | null;
  scores1: SessionAiScores | null;
  scores2: SessionAiScores | null;
  round2: number | null;
  finalSummary?: FinalSummaryReport | null;
};
export function VrQualityPanel({
  scenarios,
  loading,
  error,
}: {
  scenarios: QualityScenario[];
  loading?: boolean;
  error?: boolean;
}) {
  const [scenario, setScenario] = useState("s1");
  const selected = scenarios.find((s) => s.scenarioId === scenario);
  const ready = selected?.round2 !== null && selected?.round2 !== undefined;
  const report = ready ? selected?.finalSummary : null;
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">มิติคุณภาพการให้ Feedback VR ก่อน–หลัง</h2>
          <p className="mt-1 text-sm text-slate-500">
            เปรียบเทียบ 4 มิติจากการฝึกครั้งล่าสุดของแต่ละบท · คะแนนเต็ม 100
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm">
          เลือกบทเรียน
          <select
            className="min-h-11 rounded-xl border border-slate-200 bg-white px-3"
            value={scenario}
            onChange={(e) => setScenario(e.target.value)}
          >
            {[1, 2, 3, 4, 5].map((n) => (
              <option value={`s${n}`} key={n}>
                S{n} · บทเรียนที่ {n}
              </option>
            ))}
          </select>
        </label>
      </div>
      {loading ? (
        <p role="status" className="py-8">
          กำลังโหลดผลการฝึก…
        </p>
      ) : error ? (
        <p role="alert" className="py-8 text-red-700">
          โหลดผลการฝึกไม่สำเร็จ
        </p>
      ) : !selected?.sessionId ? (
        <p className="py-8 text-slate-500">ยังไม่มีผลการฝึกบทนี้</p>
      ) : (
        <div className="mt-5 grid gap-6 lg:grid-cols-2">
          <QualityRadar first={selected.scores1} second={selected.scores2} />
          <aside className="rounded-2xl border border-violet-100 bg-gradient-to-br from-violet-50/60 via-white to-sky-50/50 p-5">
            <h3 className="font-bold text-violet-800">คำแนะนำจาก AI หลังฝึกสองรอบ</h3>
            {!ready ? (
              <p className="mt-4 text-amber-700">ยังไม่จบรอบสอง</p>
            ) : !report ? (
              <p className="mt-4 text-slate-500">
                ไม่มีคำแนะนำ AI ที่บันทึกไว้สำหรับการฝึกครั้งนี้
              </p>
            ) : (
              <div className="mt-4 space-y-4 text-sm leading-relaxed">
                <p className="whitespace-pre-wrap">{report.recommendation}</p>
                {report.strengths.length > 0 && (
                  <div>
                    <h4 className="font-semibold text-emerald-700">จุดเด่น</h4>
                    <ul className="mt-2 list-disc space-y-1 pl-5">
                      {report.strengths.map((t, i) => (
                        <li key={i}>{t}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {report.weaknesses.length > 0 && (
                  <div>
                    <h4 className="font-semibold text-amber-700">สิ่งที่ควรพัฒนาต่อ</h4>
                    <ul className="mt-2 list-disc space-y-1 pl-5">
                      {report.weaknesses.map((t, i) => (
                        <li key={i}>{t}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </aside>
        </div>
      )}
    </section>
  );
}
