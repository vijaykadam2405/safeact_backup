import { Check } from 'lucide-react';

export default function StepBar({ steps, current }: { steps: string[]; current: number }) {
  return (
    <div className="anpr-stepbar bg-white rounded-xl border border-slate-200 shadow-sm px-6 py-4">
      <div className="flex items-center gap-0">
        {steps.map((step, i) => (
          <div key={i} className="flex items-center flex-1 last:flex-none">
            <div className="flex items-center gap-2.5 flex-shrink-0">
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-[12px] font-bold transition-colors flex-shrink-0 ${
                i < current
                  ? 'bg-green-600 text-white'
                  : i === current
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 text-slate-400'
              }`}>
                {i < current ? <Check size={14} /> : i + 1}
              </div>
              <span className={`text-[12px] font-medium whitespace-nowrap ${
                i < current ? 'text-green-600' : i === current ? 'text-blue-600 underline underline-offset-4' : 'text-slate-400'
              }`}>
                {i + 1}. {step}
              </span>
            </div>
            {i < steps.length - 1 && (
              <div className={`flex-1 mx-3 h-px ${i < current ? 'bg-green-400' : 'bg-slate-200'}`} />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
