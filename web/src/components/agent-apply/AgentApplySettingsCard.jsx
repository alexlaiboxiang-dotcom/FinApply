import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';

const DEFAULT_SETTINGS = {
  is_enabled: false,
  mode: 'ask_before_submit',
  daily_limit: 5,
  require_screenshot: true,
  require_form_snapshot: true,
  notes: '',
};

export default function AgentApplySettingsCard({ settings, onSave, isSaving }) {
  const [form, setForm] = useState(DEFAULT_SETTINGS);

  useEffect(() => {
    setForm({ ...DEFAULT_SETTINGS, ...(settings || {}) });
  }, [settings]);

  return (
    <div className="bg-card rounded-2xl border border-border p-6 space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-foreground">Agent Controls</h2>
        <p className="text-sm text-muted-foreground mt-1">Keep the agent on a short leash and require proof after every run.</p>
      </div>

      <div className="flex items-center justify-between gap-4 rounded-xl border border-border p-4">
        <div>
          <p className="font-medium text-foreground">Enable agent apply</p>
          <p className="text-sm text-muted-foreground">Pause or resume all assigned jobs instantly.</p>
        </div>
        <Switch checked={form.is_enabled} onCheckedChange={(checked) => setForm(prev => ({ ...prev, is_enabled: checked }))} />
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium text-foreground">Permission mode</p>
        <Select value={form.mode} onValueChange={(value) => setForm(prev => ({ ...prev, mode: value }))}>
          <SelectTrigger className="rounded-xl">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="draft_only">Draft only</SelectItem>
            <SelectItem value="ask_before_submit">Ask before submit</SelectItem>
            <SelectItem value="auto_submit_approved_jobs">Auto-submit approved jobs</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium text-foreground">Daily limit</p>
        <Input
          type="number"
          min="1"
          value={form.daily_limit}
          onChange={(e) => setForm(prev => ({ ...prev, daily_limit: Number(e.target.value || 1) }))}
          className="rounded-xl"
        />
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        <div className="flex items-center justify-between gap-4 rounded-xl border border-border p-4">
          <div>
            <p className="font-medium text-foreground">Require screenshot</p>
            <p className="text-sm text-muted-foreground">Save visual proof after each application.</p>
          </div>
          <Switch checked={form.require_screenshot} onCheckedChange={(checked) => setForm(prev => ({ ...prev, require_screenshot: checked }))} />
        </div>
        <div className="flex items-center justify-between gap-4 rounded-xl border border-border p-4">
          <div>
            <p className="font-medium text-foreground">Require form data</p>
            <p className="text-sm text-muted-foreground">Keep a structured copy of every answer used.</p>
          </div>
          <Switch checked={form.require_form_snapshot} onCheckedChange={(checked) => setForm(prev => ({ ...prev, require_form_snapshot: checked }))} />
        </div>
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium text-foreground">Extra instructions</p>
        <Textarea
          value={form.notes}
          onChange={(e) => setForm(prev => ({ ...prev, notes: e.target.value }))}
          placeholder="Example: never proceed without a screenshot, avoid retail banking roles, stop after 3 drafts."
          className="min-h-28 rounded-xl"
        />
      </div>

      <Button onClick={() => onSave(form)} disabled={isSaving} className="rounded-xl w-full sm:w-auto">
        {isSaving ? 'Saving...' : 'Save Controls'}
      </Button>
    </div>
  )
}