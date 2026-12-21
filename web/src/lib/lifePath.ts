// Numerology life path, worked out in the browser (the birth date never leaves the page).

// Numerology life path: reduce month, day and year separately, keeping 11, 22 and 33, then add and reduce again.
// This is the most common method (e.g. Hans Decoz); we show the working so readers can check it.
const MASTER = new Set([11, 22, 33]);
const digitSum = (n: number) => String(n).split("").reduce((s, d) => s + Number(d), 0);
function reduce(n: number, steps: string[]): number {
  while (n > 9 && !MASTER.has(n)) {
    const next = digitSum(n);
    steps.push(`${String(n).split("").join(" + ")} = ${next}`);
    n = next;
  }
  return n;
}

export function lifePath(date: string): { number: number; steps: string[] } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const check = new Date(Date.UTC(y, mo - 1, d));
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) return null; // e.g. 30 February
  const steps: string[] = [];
  steps.push(`Month ${mo}`);
  const rm = reduce(mo, steps);
  steps.push(`Day ${d}`);
  const rd = reduce(d, steps);
  steps.push(`Year ${y}: ${String(y).split("").join(" + ")} = ${digitSum(y)}`);
  const ry = reduce(digitSum(y), steps);
  const total = rm + rd + ry;
  steps.push(`Add them: ${rm} + ${rd} + ${ry} = ${total}`);
  const n = reduce(total, steps);
  return { number: n, steps };
}
