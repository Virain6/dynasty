import {
  invalidResult,
  teamName,
  type Game,
  type Play,
  type Mutation,
} from "./play";

export type Phase = "setup" | "live" | "score" | "watch" | "result";
export type Court = {
  between?: boolean;
  id: string;
  phase: Phase;
  slots: number[];
  sides: string[][];
  bench: string[][];
  revision: number;
  reviewed: number;
  sequence: number;
  scores: string[];
  undo: string[][];
  redo?: string[][];
  reverse: boolean;
  scored: boolean;
  winner: string;
  only: string[];
};
export const indices = [0, 1];
export function title(slot: number, i: number) {
  return slot < 0 ? "Side " + (i ? "B" : "A") : teamName(slot);
}
export function participants(d: Court) {
  return indices.map((i) => [...d.sides[i], ...d.bench[i]]);
}
export function sequence(play: Play) {
  return Math.max(0, ...play.games.map((g) => g.sequence));
}
export function rotation(play: Play, pool: string[], winnerStays = true) {
  const history = play.games
    .filter((g) => !g.archived_at && g.source_soft_revision === play.revision)
    .sort((a, b) => b.sequence - a.sequence);
  const last = history[0];
  const winner =
    last &&
    (last.winner_side === "A" ? last.source_team_a : last.source_team_b);
  const waiting = play.teams
    .map((_, i) => i)
    .filter((i) => play.teams[i].some((id) => pool.includes(id)));
  function recent(i: number) {
    return (
      history.find(
        (g) => g.source_team_a === i + 1 || g.source_team_b === i + 1,
      )?.sequence ?? 0
    );
  }
  waiting.sort((a, b) => recent(a) - recent(b) || a - b);
  if (winnerStays && winner && waiting.includes(winner - 1))
    return [winner - 1, ...waiting.filter((i) => i !== winner - 1)];
  return waiting;
}
export function setup(
  play: Play,
  pool: string[],
  slots = rotation(play, pool),
): Court {
  const pair = [slots[0] ?? -1, slots[1] ?? -1];
  return {
    id: crypto.randomUUID(),
    phase: "setup",
    slots: pair,
    sides: pair.map(
      (i) => play.teams[i]?.filter((id) => pool.includes(id)) ?? [],
    ),
    bench: [[], []],
    revision: play.revision,
    reviewed: play.revision,
    sequence: sequence(play),
    scores: ["", ""],
    undo: [],
    reverse: false,
    scored: false,
    winner: "",
    only: [],
  };
}
// The bench contains players who already participated. Pregame replacements never enter it.
export function replacePlayer(
  d: Court,
  i: number,
  out: string,
  incoming: string,
): Court {
  const all = participants(d);
  if (
    !indices.includes(i) ||
    (out && !d.sides[i].includes(out)) ||
    (incoming &&
      (all[1 - i].includes(incoming) || d.sides[i].includes(incoming)))
  )
    return d;
  const sides = d.sides.map((t) => [...t]),
    bench = d.bench.map((t) => [...t]);
  if (out) {
    sides[i].splice(sides[i].indexOf(out), 1, ...(incoming ? [incoming] : []));
    if (d.phase !== "setup") bench[i].push(out);
  } else if (incoming) sides[i].push(incoming);
  bench[i] = bench[i].filter((id) => id !== incoming);
  return { ...d, sides, bench };
}
export function adjust(d: Court, i: number, value: string): Court {
  if (!/^\d*$/.test(value) || Number(value) > 2147483647) return d;
  return {
    ...d,
    undo: [...d.undo, d.scores],
    redo: [],
    scores: d.scores.map((s, j) => (i === j ? value : s)),
    winner: "",
  };
}
export function point(d: Court, i: number, n: number) {
  const next = adjust(d, i, String(+d.scores[i] + n));
  if (next !== d && d.scores.every((s) => !s)) next.scores[1 - i] = "0";
  return next;
}
export function changeSlot(
  d: Court,
  i: number,
  slot: number,
  play: Play,
  pool: string[],
) {
  if (d.phase !== "setup" || d.revision !== play.revision) return;
  if (slot >= 0 && slot === d.slots[1 - i])
    return {
      ...d,
      slots: [...d.slots].reverse(),
      sides: [...d.sides].reverse(),
    };
  const team = play.teams[slot]?.filter((id) => pool.includes(id)) ?? [];
  if (team.some((id) => d.sides[1 - i].includes(id))) return;
  const sides = d.sides.map((t, j) => (i === j ? team : t));
  return {
    ...d,
    sides,
    slots: d.slots.map((v, j) => (i === j ? slot : v)),
    only: d.only.filter((id) => sides.flat().includes(id)),
  };
}
export function validation(d: Court) {
  const [a, b] = participants(d);
  return invalidResult(
    a,
    b,
    d.winner,
    d.scored ? d.scores[0] : "",
    d.scored ? d.scores[1] : "",
  );
}
export function result(d: Court): Extract<Mutation, { op: "game" }> {
  const error = validation(d);
  if (error) throw Error(error);
  const [a, b] = participants(d);
  return {
    op: "game",
    version: 0,
    a,
    b,
    only: d.only.filter((id) => a.includes(id) || b.includes(id)),
    winner_side: d.winner,
    score_a: d.scored ? +d.scores[0] : null,
    score_b: d.scored ? +d.scores[1] : null,
    source_team_a: d.slots[0] + 1 || null,
    source_team_b: d.slots[1] + 1 || null,
    source_soft_revision: d.slots.some((n) => n >= 0) ? d.revision : null,
    reviewed: d.reviewed,
  };
}
export function matches(d: Court, g: Game) {
  const [a, b] = participants(d);
  const same = (a: string[], b: string[]) =>
    a.length === b.length && a.every((p) => b.includes(p));
  const win = d.winner === "A";
  return (
    !g.archived_at &&
    same(win ? a : b, g.winner_side === "A" ? g.a : g.b) &&
    same(win ? b : a, g.winner_side === "A" ? g.b : g.a) &&
    (d.scored ? +d.scores[win ? 0 : 1] : null) ===
      (g.winner_side === "A" ? g.score_a : g.score_b) &&
    (d.scored ? +d.scores[win ? 1 : 0] : null) ===
      (g.winner_side === "A" ? g.score_b : g.score_a)
  );
}

export function travel(d: Court, forward = false): Court {
  const redo = d.redo ?? [],
    next = (forward ? redo : d.undo).at(-1);
  if (!next) return d;
  return {
    ...d,
    winner: "",
    scores: next,
    undo: forward ? [...d.undo, d.scores] : d.undo.slice(0, -1),
    redo: forward ? redo.slice(0, -1) : [...redo, d.scores],
  };
}
export function scoreEvent(d: Court, index: number) {
  const before = d.undo[index];
  if (!before) return;
  const after = d.undo[index + 1] ?? d.scores;
  const side = Number(+after[0] === +before[0]);
  return { side, delta: +after[side] - +before[side], after };
}
