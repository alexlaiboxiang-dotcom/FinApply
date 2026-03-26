import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Trash2 } from 'lucide-react';

const YEARS = ['2024', '2025', '2026', '2027', '2028', '2029', '2030'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const GPA_SCALES = [
  { value: '4.0', label: '4.0 Scale' },
  { value: '5.0', label: '5.0 Scale' },
  { value: '10.0', label: '10.0 Scale' },
  { value: '100', label: '100 Scale (Percentage)' },
  { value: 'uk_honours', label: 'UK Honours Classification' },
  { value: 'pass_fail', label: 'Pass / Fail' },
  { value: 'distinction', label: 'Distinction / Merit / Pass / Fail' },
];

const NON_NUMERIC_VALUES = {
  uk_honours: ['First Class Honours', 'Upper Second Class (2:1)', 'Lower Second Class (2:2)', 'Third Class Honours', 'Ordinary Degree (Pass)'],
  pass_fail: ['Pass', 'Fail'],
  distinction: ['High Distinction', 'Distinction', 'Credit', 'Merit', 'Pass', 'Fail'],
};

const generateGpaValues = (scale) => {
  if (NON_NUMERIC_VALUES[scale]) return NON_NUMERIC_VALUES[scale];
  if (scale === '100') {
    const vals = [];
    for (let i = 100; i >= 50; i--) vals.push(String(i));
    return vals;
  }
  const max = parseFloat(scale);
  const vals = [];
  for (let i = max * 100; i >= 0; i -= 5) {
    vals.push((i / 100).toFixed(2));
  }
  return vals;
};

const EMPTY_ENTRY = { university: '', major: '', graduation_month: '', graduation_year: '', gpa: '', gpa_scale: '4.0' };

export default function EducationSection({ entries, onChange }) {
  const list = entries?.length ? entries : [{ ...EMPTY_ENTRY }];

  const update = (index, field, value) => {
    const next = list.map((e, i) => i === index ? { ...e, [field]: value } : e);
    onChange(next);
  };

  const updateMultiple = (index, fields) => {
    const next = list.map((e, i) => i === index ? { ...e, ...fields } : e);
    onChange(next);
  };

  const add = () => onChange([...list, { ...EMPTY_ENTRY }]);

  const remove = (index) => {
    if (list.length <= 1) return;
    onChange(list.filter((_, i) => i !== index));
  };

  return (
    <section>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-foreground">Education</h3>
        <Button type="button" variant="outline" size="sm" className="rounded-full gap-1.5" onClick={add}>
          <Plus className="w-3.5 h-3.5" /> Add
        </Button>
      </div>
      <div className="space-y-6">
        {list.map((entry, i) => (
          <div key={i} className="relative border border-border rounded-xl p-4 space-y-4">
            {list.length > 1 && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute top-3 right-3 h-7 w-7 text-muted-foreground hover:text-destructive"
                onClick={() => remove(i)}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>University</Label>
                <Input value={entry.university || ''} onChange={e => update(i, 'university', e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Major</Label>
                <Input value={entry.major || ''} onChange={e => update(i, 'major', e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Graduation Month</Label>
                <Select value={entry.graduation_month || ''} onValueChange={v => update(i, 'graduation_month', v)}>
                  <SelectTrigger><SelectValue placeholder="Select month" /></SelectTrigger>
                  <SelectContent>
                    {MONTHS.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Graduation Year</Label>
                <Select value={entry.graduation_year || ''} onValueChange={v => update(i, 'graduation_year', v)}>
                  <SelectTrigger><SelectValue placeholder="Select year" /></SelectTrigger>
                  <SelectContent>
                    {YEARS.map(y => <SelectItem key={y} value={y}>{y}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>GPA Scale</Label>
                <Select value={entry.gpa_scale || '4.0'} onValueChange={v => updateMultiple(i, { gpa_scale: v, gpa: '' })}>
                  <SelectTrigger><SelectValue placeholder="Select scale" /></SelectTrigger>
                  <SelectContent>
                    {GPA_SCALES.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>GPA</Label>
                <Select value={entry.gpa || ''} onValueChange={v => update(i, 'gpa', v)}>
                  <SelectTrigger><SelectValue placeholder="Select GPA" /></SelectTrigger>
                  <SelectContent>
                    {generateGpaValues(entry.gpa_scale || '4.0').map(g => <SelectItem key={g} value={g}>{g}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}