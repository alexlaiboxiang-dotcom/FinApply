import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';

export default function AddTrackedCompanyDialog({ open, onOpenChange, onAdded }) {
  const [name, setName] = useState('');
  const [atsUrl, setAtsUrl] = useState('');
  const [keywords, setKeywords] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!name.trim() || !atsUrl.trim()) return;
    setSaving(true);
    await base44.entities.TrackedCompany.create({
      name: name.trim(),
      ats_url: atsUrl.trim(),
      keywords: keywords.trim(),
      status: 'pending',
    });
    toast.success(`${name} added`);
    setName('');
    setAtsUrl('');
    setKeywords('');
    setSaving(false);
    onAdded?.();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add Company to Track</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>Company Name</Label>
            <Input value={name} onChange={e => setName(e.target.value)} placeholder="Goldman Sachs" />
          </div>
          <div>
            <Label>ATS Search URL</Label>
            <Input value={atsUrl} onChange={e => setAtsUrl(e.target.value)} placeholder="https://higher.gs.com/roles?query=intern" />
            <p className="text-xs text-muted-foreground mt-1">
              Go to the company's careers page, filter for intern/analyst roles, then copy the URL.
            </p>
          </div>
          <div>
            <Label>Filter Keywords (optional)</Label>
            <Input value={keywords} onChange={e => setKeywords(e.target.value)} placeholder="intern, analyst, summer, 2027" />
            <p className="text-xs text-muted-foreground mt-1">
              Helps the AI focus on relevant roles when parsing the page.
            </p>
          </div>
          <Button onClick={handleSave} disabled={saving || !name.trim() || !atsUrl.trim()} className="w-full">
            {saving ? 'Adding...' : 'Add Company'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}