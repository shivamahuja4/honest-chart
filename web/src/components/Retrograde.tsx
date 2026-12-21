import { formatDegree, formatEt } from "@/lib/evergreen";
import type { RetroStatus } from "@/lib/tools";
import type { Retrograde } from "@/lib/evergreen";

// One line for a retrograde period: when it turns and where.
export function RetroDates({ r }: { r: Retrograde }) {
  return (
    <>
      {r.station_retrograde ? `${formatEt(r.station_retrograde)} at ${formatDegree(r.degree_at_retrograde!)} ${r.sign_at_retrograde}` : "Before 2026"}
      {" → "}
      {r.station_direct ? `${formatEt(r.station_direct)} at ${formatDegree(r.degree_at_direct!)} ${r.sign_at_direct}` : "after 2028"}
    </>
  );
}

// The yes or no answer, with the exact moment it changes.
export function RetroAnswer({ s }: { s: RetroStatus }) {
  if (s.current) {
    return (
      <>
        <strong>Yes.</strong> {s.planet} is retrograde
        {s.current.station_direct ? <> until it turns direct on {formatEt(s.current.station_direct)}, at {formatDegree(s.current.degree_at_direct!)} {s.current.sign_at_direct}.</> : <> past the end of 2028.</>}
      </>
    );
  }
  return (
    <>
      <strong>No.</strong> {s.planet} is moving forward (direct).
      {s.next?.station_retrograde ? <> Its next retrograde starts {formatEt(s.next.station_retrograde)} in {s.next.sign_at_retrograde}.</> : <> It doesn&apos;t turn retrograde again before 2029.</>}
    </>
  );
}

export function RetroTable({ s }: { s: RetroStatus }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
      <table className="w-full text-[0.9375rem]">
        <thead>
          <tr>
            <th className="px-3 py-2 text-left text-muted">Turns retrograde (ET)</th>
            <th className="px-3 py-2 text-left text-muted">Turns direct (ET)</th>
          </tr>
        </thead>
        <tbody>
          {s.periods.map((r) => (
            <tr key={`${r.station_retrograde}`} className={r === s.current ? "bg-accent-soft" : undefined}>
              <td className="border-t border-border px-3 py-2">{r.station_retrograde ? <>{formatEt(r.station_retrograde)}<br /><span className="text-muted">{formatDegree(r.degree_at_retrograde!)} {r.sign_at_retrograde}</span></> : "Before 2026"}</td>
              <td className="border-t border-border px-3 py-2">{r.station_direct ? <>{formatEt(r.station_direct)}<br /><span className="text-muted">{formatDegree(r.degree_at_direct!)} {r.sign_at_direct}</span></> : "After 2028"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
