import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Plus, Trash2 } from 'lucide-react';

const EMPTY_ENTRY = { organization: '', role: '', start_date: '', end_date: '', description: '' };

export default function LeadershipSection({ entries, onChange }) {
  const list = entries?.length ? entries : [{ ...EMPTY_ENTRY }];

  const update = (index, field, value) => {
    const next = list.map((e, i) => i === index ? { ...e, [field]: value } : e);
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
        <h3 className="text-lg font-semibold text-foreground">Leadership & Extracurriculars</h3>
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
                <Label>Organization / Club</Label>
                <Input value={entry.organization || ''} onChange={e => update(i, 'organization', e.target.value)} placeholder="e.g. Finance Society, Student Government" />
              </div>
              <div className="space-y-2">
                <Label>Role / Position</Label>
                <Input value={entry.role || ''} onChange={e => update(i, 'role', e.target.value)} placeholder="e.g. President, VP of Events" />
              </div>
              <div className="space-y-2">
                <Label>Start Date</Label>
                <Input type="month" value={entry.start_date || ''} onChange={e => update(i, 'start_date', e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>End Date</Label>
                <Input type="month" value={entry.end_date || ''} onChange={e => update(i, 'end_date', e.target.value)} placeholder="Present" />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea
                value={entry.description || ''}
                onChange={e => update(i, 'description', e.target.value)}
                placeholder="Describe your contributions, achievements, or responsibilities..."
                rows={3}
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}