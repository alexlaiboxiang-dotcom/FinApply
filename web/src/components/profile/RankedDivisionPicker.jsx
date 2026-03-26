import { Badge } from '@/components/ui/badge';
import { X } from 'lucide-react';

const DIVISIONS = [
  "Investment Banking", "Private Equity", "Venture Capital", "Asset Management",
  "Hedge Fund", "Sales & Trading", "Equity Research", "Wealth Management",
  "Corporate Finance", "Risk Management", "Quantitative Finance",
  "Financial Planning & Analysis", "Consulting", "Fintech"
];

const RANK_LABELS = ['1st Choice', '2nd Choice', '3rd Choice'];

export default function RankedDivisionPicker({ value = [], onChange }) {
  const handleSelect = (div) => {
    if (value.includes(div)) {
      onChange(value.filter(d => d !== div));
    } else if (value.length < 3) {
      onChange([...value, div]);
    }
  };

  const handleRemove = (index) => {
    onChange(value.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-4">
      {/* Ranked slots */}
      {value.length > 0 && (
        <div className="space-y-2">
          {value.map((div, i) => (
            <div
              key={div}
              className="flex items-center gap-3 px-4 py-2.5 rounded-xl border border-primary/30 bg-primary/5"
            >
              <span className="text-xs font-bold text-primary bg-primary/10 rounded-full w-6 h-6 flex items-center justify-center flex-shrink-0">
                {i + 1}
              </span>
              <span className="text-sm font-medium text-foreground flex-1">{div}</span>
              <button
                type="button"
                onClick={() => handleRemove(i)}
                className="text-muted-foreground hover:text-destructive transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Available divisions */}
      <div>
        {value.length < 3 && (
          <p className="text-xs text-muted-foreground mb-2">
            Select your {RANK_LABELS[value.length]?.toLowerCase()} ({3 - value.length} remaining)
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {DIVISIONS.map(div => {
            const isSelected = value.includes(div);
            return (
              <Badge
                key={div}
                variant={isSelected ? "default" : "outline"}
                className={`cursor-pointer rounded-full px-3 py-1.5 text-sm transition-all hover:shadow-sm ${
                  !isSelected && value.length >= 3 ? 'opacity-40 cursor-not-allowed' : ''
                }`}
                onClick={() => handleSelect(div)}
              >
                {div}
              </Badge>
            );
          })}
        </div>
      </div>
    </div>
  );
}