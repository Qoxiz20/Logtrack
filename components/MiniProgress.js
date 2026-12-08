import { STEPS, stepDone } from '@/lib/containers';

// Small circle-line-circle diagram for the list cards. Green = done (any order). No numbers, no text.
export default function MiniProgress({ row }) {
  return (
    <div className="flex items-center" role="img" aria-label="Progress of the shipment steps">
      {STEPS.map((s, i) => {
        const done = stepDone(row, s.n);
        const nextDone = i < STEPS.length - 1 && done && stepDone(row, STEPS[i + 1].n);
        return (
          <div key={s.n} className="flex items-center">
            <span className={`w-4 h-4 rounded-full border-[1.5px] flex items-center justify-center ${done ? 'bg-pine border-pine' : 'bg-white border-ink/25'}`}>
              {done && <svg viewBox="0 0 24 24" className="w-2.5 h-2.5" aria-hidden="true"><path d="M5 12.5 L10 17.5 L19 7" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /></svg>}
            </span>
            {i < STEPS.length - 1 && <span className={`h-0.5 w-2 ${nextDone ? 'bg-pine' : 'bg-ink/15'}`} />}
          </div>
        );
      })}
    </div>
  );
}
