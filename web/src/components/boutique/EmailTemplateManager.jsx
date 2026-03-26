import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Plus, Trash2 } from 'lucide-react';

export default function EmailTemplateManager({ open, onOpenChange, selectedTemplateId, onSelectTemplate }) {
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [content, setContent] = useState('');
  const [saving, setSaving] = useState(false);
  const queryClient = useQueryClient();

  const { data: templates = [] } = useQuery({
    queryKey: ['emailTemplates'],
    queryFn: () => base44.entities.EmailTemplate.list('-created_date', 50)
  });

  const handleSave = async () => {
    if (!name.trim() || !content.trim()) return;
    setSaving(true);
    await base44.entities.EmailTemplate.create({ name: name.trim(), content: content.trim() });
    queryClient.invalidateQueries({ queryKey: ['emailTemplates'] });
    setName('');
    setContent('');
    setShowForm(false);
    setSaving(false);
  };

  const handleDelete = async (id) => {
    await base44.entities.EmailTemplate.delete(id);
    if (selectedTemplateId === id) onSelectTemplate(null);
    queryClient.invalidateQueries({ queryKey: ['emailTemplates'] });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Email Templates</DialogTitle>
        </DialogHeader>
        <p className="text-xs text-muted-foreground">
          Add example emails. AI will match the tone and structure of your selected template.
        </p>

        <div className="space-y-3 max-h-[50vh] overflow-y-auto">
          {templates.length === 0 && !showForm && (
            <p className="text-xs text-muted-foreground italic">No templates yet.</p>
          )}

          {templates.map((t) => (
            <div
              key={t.id}
              onClick={() => onSelectTemplate(selectedTemplateId === t.id ? null : t.id)}
              className={`p-3 rounded-lg border cursor-pointer transition-all text-sm ${
                selectedTemplateId === t.id
                  ? 'border-primary bg-primary/5'
                  : 'border-border hover:border-primary/30'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-medium text-foreground">{t.name}</span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  onClick={(e) => { e.stopPropagation(); handleDelete(t.id); }}
                >
                  <Trash2 className="w-3.5 h-3.5 text-muted-foreground" />
                </Button>
              </div>
              <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{t.content}</p>
            </div>
          ))}

          {showForm ? (
            <div className="space-y-2 border rounded-lg p-3">
              <Label className="text-xs">Template Name</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Warm intro template" className="text-sm" />
              <Label className="text-xs">Template Content</Label>
              <Textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Paste your example email here..."
                className="h-32 text-sm"
              />
              <div className="flex gap-2 justify-end">
                <Button variant="ghost" size="sm" onClick={() => { setShowForm(false); setName(''); setContent(''); }}>Cancel</Button>
                <Button size="sm" onClick={handleSave} disabled={saving || !name.trim() || !content.trim()}>
                  {saving ? 'Saving...' : 'Save Template'}
                </Button>
              </div>
            </div>
          ) : (
            <Button variant="outline" size="sm" onClick={() => setShowForm(true)} className="gap-1.5">
              <Plus className="w-3.5 h-3.5" /> Add Template
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}