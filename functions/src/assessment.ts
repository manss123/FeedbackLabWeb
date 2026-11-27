import keys from "./assessment-keys.json";
import { HttpsError } from "firebase-functions/v2/https";
import { Timestamp, type Firestore } from "firebase-admin/firestore";

export const ASSESSMENT_VERSION = "cfct-ranking-2026-09-v1";
export const POSTTEST_PASS_PERCENT = 80;
// Keep in sync with src/lib/learning-unlocks.ts.
export const MODULE_IDS = ["m1", "m2", "m3", "m4", "m5"] as const;
export const SCENARIO_IDS = ["s1", "s2", "s3", "s4", "s5"] as const;
// Keep in sync with src/lib/assessment.ts. Existing results are evaluated without rewriting research data.
export function isPosttestPassed(result?: {
  version: string;
  totalScore: number;
  maxScore: number;
}) {
  return (
    !!result &&
    result.version === ASSESSMENT_VERSION &&
    result.maxScore === 240 &&
    Number.isFinite(result.totalScore) &&
    result.totalScore <= result.maxScore &&
    result.totalScore * 100 >= result.maxScore * POSTTEST_PASS_PERCENT
  );
}
type Phase = "pretest" | "posttest";
type Option = "A" | "B" | "C" | "D";
const options: Option[] = ["A", "B", "C", "D"];

export function scoreAssessment(input: unknown) {
  const data = input as {
    phase?: Phase;
    version?: string;
    answers?: { id: string; ranks: Record<Option, number> }[];
  };
  if (
    !data ||
    !["pretest", "posttest"].includes(data.phase ?? "") ||
    data.version !== ASSESSMENT_VERSION ||
    !Array.isArray(data.answers) ||
    data.answers.length !== 20
  ) {
    throw new HttpsError(
      "invalid-argument",
      "แบบทดสอบไม่ครบหรือเป็นเวอร์ชันเก่า กรุณาโหลดหน้าใหม่",
    );
  }
  const phase = data.phase as Phase;
  const seen = new Set<string>();
  const answers = data.answers
    .map((answer) => {
      if (
        !answer ||
        typeof answer.id !== "string" ||
        !/^(?:[1-9]|1[0-9]|20)$/.test(answer.id) ||
        seen.has(answer.id) ||
        !answer.ranks ||
        Object.keys(answer.ranks).sort().join("") !== "ABCD"
      ) {
        throw new HttpsError("invalid-argument", "กรุณาตอบให้ครบทั้ง 20 ข้อโดยไม่ซ้ำข้อ");
      }
      seen.add(answer.id);
      const values = options.map((o) => answer.ranks[o]);
      if (
        values.some((v) => !Number.isInteger(v) || v < 1 || v > 4) ||
        new Set(values).size !== 4
      ) {
        throw new HttpsError("invalid-argument", "แต่ละข้อต้องใช้อันดับ 1–4 ครบและไม่ซ้ำกัน");
      }
      const correct = (keys[phase] as Record<string, Record<Option, number>>)[answer.id];
      const optionScores = Object.fromEntries(
        options.map((o) => [o, 3 - Math.abs(correct[o] - answer.ranks[o])]),
      );
      return {
        id: answer.id,
        ranks: Object.fromEntries(options.map((o) => [o, answer.ranks[o]])),
        optionScores,
        score: Object.values(optionScores).reduce((a, b) => a + b, 0),
      };
    })
    .sort((a, b) => Number(a.id) - Number(b.id));
  const totalScore = answers.reduce((sum, a) => sum + a.score, 0);
  return {
    phase,
    version: ASSESSMENT_VERSION,
    answers,
    totalScore,
    maxScore: 240,
    percentage: Math.round((totalScore / 240) * 10000) / 100,
    ...(phase === "posttest"
      ? {
          passed: totalScore * 100 >= 240 * POSTTEST_PASS_PERCENT,
          passThreshold: POSTTEST_PASS_PERCENT,
        }
      : {}),
  };
}

export async function saveAssessment(db: Firestore, uid: string, input: unknown) {
  const scored = scoreAssessment(input);
  const attemptId = (input as { attemptId?: unknown }).attemptId;
  if (
    attemptId !== undefined &&
    (scored.phase !== "posttest" ||
      typeof attemptId !== "string" ||
      !/^[a-zA-Z0-9-]{16,80}$/.test(attemptId))
  ) {
    throw new HttpsError("invalid-argument", "รหัสรอบแบบทดสอบไม่ถูกต้อง");
  }
  const userRef = db.collection("users").doc(uid);
  const attemptRef = userRef
    .collection("assessment_attempts")
    .doc(`${scored.version}_${scored.phase}${attemptId ? `_${attemptId}` : ""}`);
  return db.runTransaction(async (tx) => {
    const [existing, user] = await Promise.all([tx.get(attemptRef), tx.get(userRef)]);
    // Each sitting has a stable ID: network retries never overwrite research responses.
    if (existing.exists) return existing.data()!;
    if (!user.exists)
      throw new HttpsError("failed-precondition", "กรุณากรอกข้อมูลผู้เข้าร่วมก่อนทำแบบทดสอบ");
    if (scored.phase === "posttest") {
      // Keep every attempt immutable and never replace a passing result with a stale tab's submission.
      const latest = user.data()?.assessmentResults?.posttest;
      if (isPosttestPassed(latest)) return latest;
      const pre = await tx.get(
        userRef.collection("assessment_attempts").doc(`${scored.version}_pretest`),
      );
      if (!pre.exists)
        throw new HttpsError("failed-precondition", "กรุณาส่งแบบทดสอบก่อนเรียนชุดนี้ก่อน");
      const modules = user.data()?.moduleProgress;
      if (!MODULE_IDS.every((id) => modules?.[id]?.completed === true)) {
        throw new HttpsError("failed-precondition", "กรุณาเรียนให้ครบทั้ง 5 โมดูลก่อน");
      }
      const sessions = await tx.get(db.collection("sessions").where("userId", "==", uid));
      const completed = new Set(
        sessions.docs
          .map((doc) => doc.data())
          .filter((session) => session.stage4?.completedAt)
          .map((session) => session.scenarioId),
      );
      if (!SCENARIO_IDS.every((id) => completed.has(id))) {
        throw new HttpsError(
          "failed-precondition",
          "กรุณาฝึก VR ให้จบรอบที่ 2 ครบทั้ง 5 สถานการณ์ก่อน",
        );
      }
    }
    const result = {
      ...scored,
      ...(attemptId ? { attemptId } : {}),
      userId: uid,
      submittedAt: Timestamp.now(),
    };
    tx.create(attemptRef, result);
    // Include raw answers in the user snapshot so existing researcher JSON exports retain them.
    tx.update(userRef, { [`assessmentResults.${scored.phase}`]: result });
    return result;
  });
}
