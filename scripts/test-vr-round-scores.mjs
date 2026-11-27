import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";
const module = { exports: {} };
runInNewContext(
  ts.transpileModule(
    readFileSync(new URL("../src/lib/vr-round-scores.ts", import.meta.url), "utf8"),
    {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    },
  ).outputText,
  { module, exports: module.exports },
);
const { summarizeVrRounds } = module.exports;
const session = (id, scenarioId, created, first, second, completed = second !== null) => ({
  id,
  scenarioId,
  createdAt: { toMillis: () => created },
  stage3: { aiScores: { overall: first } },
  stage4: {
    aiScores: { overall: second },
    completedAt: completed ? { toMillis: () => created } : null,
  },
});
test("quality dimensions and AI advice always belong to the same latest attempt", () => {
  const older = session("old", "s1", 1, 80, 90);
  older.finalSummary = { recommendation: "old advice" };
  older.stage3.aiScores.speechClarity = 80;
  const latest = session("new", "s1", 2, 30, 60);
  latest.stage3.aiScores.speechClarity = 31;
  latest.stage4.aiScores.speechClarity = 61;
  let result = summarizeVrRounds([older, latest]).scenarios[0];
  assert.equal(result.scores1.speechClarity, 31);
  assert.equal(result.scores2.speechClarity, 61);
  assert.equal(result.finalSummary, null);
  latest.finalSummary = { recommendation: "new advice" };
  result = summarizeVrRounds([latest, older]).scenarios[0];
  assert.equal(result.finalSummary.recommendation, "new advice");
});
test("an unfinished replay preserves both scores and advice from the last completed attempt", () => {
  const old = session("old", "s1", 1, 20, 70);
  old.finalSummary = { recommendation: "Keep this advice during the replay" };
  const replay = session("new", "s1", 2, 40, 90, false);
  const r = summarizeVrRounds([old, replay, session("s2", "s2", 1, 60, 80)]);
  assert.equal(r.scenarios[0].sessionId, "old");
  assert.equal(r.scenarios[0].latestAttemptIncomplete, true);
  assert.equal(r.scenarios[0].round1, 20);
  assert.equal(r.scenarios[0].round2, 70);
  assert.equal(r.scenarios[0].finalSummary, old.finalSummary);
  assert.equal(r.pairedCount, 2);
  assert.equal(r.round1, 40);
  assert.equal(r.round2, 75);
  replay.stage4.completedAt = { toMillis: () => 3 };
  replay.finalSummary = { recommendation: "Updated advice" };
  const completed = summarizeVrRounds([replay, old]).scenarios[0];
  assert.equal(completed.sessionId, "new");
  assert.equal(completed.latestAttemptIncomplete, false);
  assert.equal(completed.round2, 90);
  assert.equal(completed.finalSummary, replay.finalSummary);
});
test("a first unfinished attempt has no completed result, and a replay retains the old result regardless of input order", () => {
  const rows = [session("new", "s1", 5, null, null), session("old", "s1", 1, 100, 100)];
  for (const input of [rows, [...rows].reverse()]) {
    const r = summarizeVrRounds(input);
    assert.equal(r.scenarios[0].sessionId, "old");
    assert.equal(r.scenarios[0].latestAttemptIncomplete, true);
    assert.equal(r.round1, 100);
  }
  const first = summarizeVrRounds(rows.slice(0, 1));
  assert.equal(first.scenarios[0].sessionId, null);
  assert.equal(first.scenarios[0].latestAttemptIncomplete, true);
  assert.equal(first.pairedCount, 0);
});
test("five lessons contribute once each; zero is a real score", () => {
  const rows = Array.from({ length: 5 }, (_, i) =>
    session(String(i), `s${i + 1}`, i, i * 20, i * 20 + 20),
  );
  const r = summarizeVrRounds([...rows, session("older", "s2", -1, 100, 100)]);
  assert.equal(r.pairedCount, 5);
  assert.equal(r.round1, 40);
  assert.equal(r.round2, 60);
  assert.equal(r.scenarios[0].round1, 0);
});
test("empty, unknown scenarios and invalid scores never inflate averages", () => {
  const r = summarizeVrRounds([
    session("x", "s9", 1, 100, 100),
    session("a", "s1", 1, NaN, 100),
    session("b", "s2", 1, 50, 101),
  ]);
  assert.equal(r.pairedCount, 0);
  assert.equal(r.round2, null);
  assert.equal(r.scenarios.length, 5);
  assert.equal(summarizeVrRounds([]).round1, null);
});
