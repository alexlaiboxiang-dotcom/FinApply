import { CheckCircle2, Circle } from 'lucide-react';
import { cn } from '@/lib/utils';

const TIMELINE_STEPS = [
  { key: 'submitted', label: 'Submitted' },
  { key: 'under_review', label: 'Under Review' },
  { key: 'interview', label: 'Interview' },
  { key: 'offer', label: 'Offer' },
];

const STATUS_ORDER = {
  submitted: 0,
  under_review: 1,
  interview: 2,
  offer: 3,
  rejected: -1,
  withdrawn: -1,
};

export default function StatusTimeline({ status }) {
  const currentIndex = STATUS_ORDER[status] ?? -1;
  const isTerminal = status === 'rejected' || status === 'withdrawn';

  return (
    <div className="py-2">
      <div className="flex items-center gap-0">
        {TIMELINE_STEPS.map((step, i) => {
          const isCompleted = currentIndex >= i && !isTerminal;
          const isCurrent = currentIndex === i && !isTerminal;
          return (
            <div key={step.key} className="flex items-center flex-1 last:flex-none">
              <div className="flex flex-col items-center gap-1.5">
                <div className={cn(
                  "w-8 h-8 rounded-full flex items-center justify-center transition-all",
                  isCompleted
                    ? "bg-emerald-100 text-emerald-600"
                    : "bg-muted text-muted-foreground"
                )}>
                  {isCompleted ? (
                    <CheckCircle2 className="w-4 h-4" />
                  ) : (
                    <Circle className="w-4 h-4" />
                  )}
                </div>
                <span className={cn(
                  "text-xs font-medium whitespace-nowrap",
                  isCurrent ? "text-foreground" : isCompleted ? "text-emerald-600" : "text-muted-foreground"
                )}>
                  {step.label}
                </span>
              </div>
              {i < TIMELINE_STEPS.length - 1 && (
                <div className={cn(
                  "flex-1 h-0.5 mx-1.5 rounded-full mt-[-1.25rem]",
                  currentIndex > i && !isTerminal ? "bg-emerald-300" : "bg-muted"
                )} />
              )}
            </div>
          );
        })}
      </div>
      {isTerminal && (
        <div className={cn(
          "mt-3 text-center text-xs font-semibold px-3 py-1.5 rounded-full w-fit mx-auto",
          status === 'rejected' ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground"
        )}>
          {status === 'rejected' ? 'Rejected' : 'Withdrawn'}
        </div>
      )}
    </div>
  );
}