import { Check } from 'lucide-react';

export default function EmailConnectionPicker({ value, onChange }) {
  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={() => onChange('gmail')}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
          value === 'gmail'
            ? 'bg-primary/10 text-primary border border-primary/30'
            : 'text-muted-foreground hover:text-foreground hover:bg-muted'
        }`}
      >
        {value === 'gmail' && <Check className="w-3 h-3" />}
        Gmail
      </button>
      <button
        type="button"
        onClick={() => onChange('outlook')}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
          value === 'outlook'
            ? 'bg-primary/10 text-primary border border-primary/30'
            : 'text-muted-foreground hover:text-foreground hover:bg-muted'
        }`}
      >
        {value === 'outlook' && <Check className="w-3 h-3" />}
        Outlook
      </button>
    </div>
  );
}