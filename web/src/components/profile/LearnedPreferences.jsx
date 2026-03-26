import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Brain, RefreshCw, Loader2, Save } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { toast } from 'sonner';
import ReactMarkdown from 'react-markdown';

export default function LearnedPreferences({ profile, onSave }) {
  const [syncing, setSyncing] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editValue, setEditValue] = useState('');
  const [saving, setSaving] = useState(false);
  const autoSyncRan = useRef(false);

  // Auto-sync when component mounts if there are applications with form data
  useEffect(() => {
    if (autoSyncRan.current || !profile?.id) return;
    autoSyncRan.current = true;

    (async () => {
      try {
        const apps = await base44.entities.Application.list('-created_date', 50);
        const appsWithData = apps.filter(a => a.generated_form_data);
        if (appsWithData.length === 0) return;

        const lastSyncCount = parseInt(localStorage.getItem(`lp_sync_count_${profile.id}`) || '0', 10);
        if (appsWithData.length <= lastSyncCount && profile.learned_preferences) return;

        setSyncing(true);
        const response = await base44.functions.invoke('learnFromApplications', {});
        if (!response.data?.error) {
          localStorage.setItem(`lp_sync_count_${profile.id}`, String(appsWithData.length));
          onSave?.();
        }
      } catch {
        // Silent fail for background auto-sync
      } finally {
        setSyncing(false);
      }
    })();
  }, [profile?.id]);

  const handleSync = async () => {
    setSyncing(true);
    try {
      const response = await base44.functions.invoke('learnFromApplications', {});
      if (response.data?.error) {
        toast.error(response.data.error);
      } else {
        const apps = await base44.entities.Application.list('-created_date', 50);
        const count = apps.filter(a => a.generated_form_data).length;
        if (profile?.id) localStorage.setItem(`lp_sync_count_${profile.id}`, String(count));
        toast.success(`Learned from ${response.data.applications_analyzed} applications`);
        onSave?.();
      }
    } catch {
      toast.error('Could not analyze applications. Apply to more jobs first.');
    } finally {
      setSyncing(false);
    }
  };

  const handleEdit = () => {
    setEditValue(profile?.learned_preferences || '');
    setEditing(true);
  };

  const handleSaveEdit = async () => {
    setSaving(true);
    await base44.entities.StudentProfile.update(profile.id, { learned_preferences: editValue });
    toast.success('Preferences updated');
    setSaving(false);
    setEditing(false);
    onSave?.();
  };

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Brain className="w-5 h-5 text-primary" />
          <h3 className="text-lg font-semibold text-foreground">Learned Preferences</h3>
        </div>
        <div className="flex gap-2">
          {!editing && profile?.learned_preferences && (
            <Button type="button" variant="ghost" size="sm" onClick={handleEdit}>
              Edit
            </Button>
          )}
          <Button type="button" variant="outline" size="sm" className="rounded-full gap-2" onClick={handleSync} disabled={syncing}>
            {syncing ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            {syncing ? 'Analyzing...' : 'Sync from Applications'}
          </Button>
        </div>
      </div>

      <p className="text-sm text-muted-foreground">
        These insights are automatically extracted from your past applications to help auto-fill future forms more accurately. You can also edit them manually.
      </p>

      {editing ? (
        <div className="space-y-3">
          <Textarea
            value={editValue}
            onChange={e => setEditValue(e.target.value)}
            rows={10}
            placeholder="Add your preferences, common answers, or notes for the AI to use..."
          />
          <div className="flex gap-2 justify-end">
            <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(false)}>Cancel</Button>
            <Button type="button" size="sm" className="rounded-full gap-2" onClick={handleSaveEdit} disabled={saving}>
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Save
            </Button>
          </div>
        </div>
      ) : profile?.learned_preferences ? (
        <div className="bg-muted/30 rounded-xl p-4 border border-border prose prose-sm prose-slate max-w-none">
          <ReactMarkdown>{profile.learned_preferences}</ReactMarkdown>
        </div>
      ) : (
        <div className="bg-muted/30 rounded-xl p-6 border border-dashed border-border text-center">
          <Brain className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
          <p className="text-sm text-muted-foreground">
            No insights yet. We automatically learn from each application you submit. You can also click "Sync from Applications" to manually refresh.
          </p>
        </div>
      )}
    </section>
  );
}