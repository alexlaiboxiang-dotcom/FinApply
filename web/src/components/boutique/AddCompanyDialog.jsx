import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { toast } from 'sonner';

const DIVISIONS = [
  "Investment Banking", "Investment Management", "Consulting Services",
  "Private Equity", "Venture Capital", "Wealth Management",
  "Real Estate", "Hedge Fund", "Corporate Advisory", "Restructuring"
];

export default function AddCompanyDialog({ open, onOpenChange, onAdded }) {
  const [form, setForm] = useState({
    name: '', division: '', location: '', website: '', linkedin_url: '',
    employee_count: '', description: '',
    contact_name: '', contact_title: '', contact_email: '', contact_linkedin: ''
  });
  const [saving, setSaving] = useState(false);

  const update = (k, v) => setForm(p => ({ ...p, [k]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    await base44.entities.BoutiqueCompany.create(form);
    setSaving(false);
    toast.success('Company added!');
    setForm({ name: '', division: '', location: '', website: '', linkedin_url: '', employee_count: '', description: '', contact_name: '', contact_title: '', contact_email: '', contact_linkedin: '' });
    onAdded?.();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add Boutique Company</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Company Name *</Label>
              <Input value={form.name} onChange={e => update('name', e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label>Division *</Label>
              <Select value={form.division} onValueChange={v => update('division', v)} required>
                <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                <SelectContent>
                  {DIVISIONS.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Location</Label>
              <Input value={form.location} onChange={e => update('location', e.target.value)} placeholder="City, State" />
            </div>
            <div className="space-y-1.5">
              <Label>Employees</Label>
              <Input value={form.employee_count} onChange={e => update('employee_count', e.target.value)} placeholder="e.g. 10-20" />
            </div>
            <div className="space-y-1.5 col-span-2">
              <Label>Website</Label>
              <Input value={form.website} onChange={e => update('website', e.target.value)} placeholder="https://..." />
            </div>
            <div className="space-y-1.5 col-span-2">
              <Label>Company LinkedIn</Label>
              <Input value={form.linkedin_url} onChange={e => update('linkedin_url', e.target.value)} placeholder="https://linkedin.com/company/..." />
            </div>
            <div className="space-y-1.5 col-span-2">
              <Label>Description</Label>
              <Textarea value={form.description} onChange={e => update('description', e.target.value)} placeholder="Brief description of what the company does" className="h-16" />
            </div>
          </div>

          <div className="border-t pt-4">
            <h4 className="text-sm font-semibold mb-3">Key Decision Maker</h4>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Full Name *</Label>
                <Input value={form.contact_name} onChange={e => update('contact_name', e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label>Title</Label>
                <Input value={form.contact_title} onChange={e => update('contact_title', e.target.value)} placeholder="e.g. Managing Director" />
              </div>
              <div className="space-y-1.5">
                <Label>Email *</Label>
                <Input type="email" value={form.contact_email} onChange={e => update('contact_email', e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label>LinkedIn</Label>
                <Input value={form.contact_linkedin} onChange={e => update('contact_linkedin', e.target.value)} placeholder="https://linkedin.com/in/..." />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 mr-1 animate-spin" />}
              Add Company
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}