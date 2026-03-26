import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const CLEAR_VALUE = '__clear__';

const QUESTIONS = [
  {
    key: 'family_executive_relationship',
    label: 'Do you have a family member who is an Executive Officer or Board Member at a financial firm?',
  },
  {
    key: 'family_employee_relationship',
    label: 'Do you have a family member or romantic partner who works at a financial firm?',
  },
  {
    key: 'client_relationship',
    label: 'Are you or a family member a current or prospective client of a financial services firm?',
  },
  {
    key: 'conflict_of_interest',
    label: 'Do you have any other relationship that could create a conflict of interest?',
  },
  {
    key: 'government_position',
    label: 'Do you currently or have you recently held a position with a government or regulatory entity?',
  },
  {
    key: 'family_government_position',
    label: 'Does a family member hold or has held a position with a government or regulatory entity?',
  },
];

export default function ComplianceSection({ values, onChange }) {
  const handleChange = (key, value) => {
    onChange(key, value === CLEAR_VALUE ? '' : value);
  };

  return (
    <section>
      <h3 className="text-lg font-semibold text-foreground mb-1">Compliance & Relationships</h3>
      <p className="text-sm text-muted-foreground mb-4">
        All questions are optional. If left blank, applications will default to "No" for these questions.
      </p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {QUESTIONS.map((q) => (
          <div key={q.key} className="space-y-2">
            <Label>{q.label}</Label>
            <Select value={values[q.key] || ''} onValueChange={(v) => handleChange(q.key, v)}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select..." />
              </SelectTrigger>
              <SelectContent>
                {values[q.key] && (
                  <SelectItem value={CLEAR_VALUE} className="text-muted-foreground italic">
                    Clear selection
                  </SelectItem>
                )}
                <SelectItem value="Yes">Yes</SelectItem>
                <SelectItem value="No">No</SelectItem>
              </SelectContent>
            </Select>
          </div>
        ))}
      </div>
    </section>
  );
}