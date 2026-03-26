import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Loader2, Send, Copy, Check, Mail, Pencil } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { toast } from 'sonner';

export default function DraftEmailDialog({ open, onOpenChange, company, emailClient = 'gmail', onDrafted }) {
  const [step, setStep] = useState('options'); // options | generating | review
  const [customTemplate, setCustomTemplate] = useState('');
  const [showTemplate, setShowTemplate] = useState(false);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [draftId, setDraftId] = useState(null);
  const [draftCreated, setDraftCreated] = useState(false);
  const [draftProvider, setDraftProvider] = useState(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const reset = () => {
    setStep('options');
    setSubject('');
    setBody('');
    setDraftId(null);
    setDraftCreated(false);
    setDraftProvider(null);
    setCopied(false);
  };

  const handleGenerate = async () => {
    setStep('generating');
    setLoading(true);
    const res = await base44.functions.invoke('draftOutreachEmail', {
      company_id: company.id,
      contact_name: company.contact_name,
      contact_email: company.contact_email,
      contact_title: company.contact_title || '',
      company_name: company.name,
      company_description: company.description || '',
      custom_template: customTemplate || '',
      email_provider: emailClient,
    });

    setSubject(res.data.subject || '');
    setBody(res.data.body || '');
    setDraftId(res.data.draft_id || null);
    setDraftCreated(res.data.draft_created || false);
    setDraftProvider(res.data.draft_provider || null);
    setLoading(false);
    setStep('review');
    onDrafted?.();
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(`Subject: ${subject}\n\n${body}`);
    setCopied(true);
    toast.success('Email copied to clipboard');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleClose = () => {
    reset();
    onOpenChange(false);
  };

  if (!company) return null;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Mail className="w-5 h-5" />
            Draft Outreach to {company.contact_name}
          </DialogTitle>
          <DialogDescription>
            {company.name} — {company.contact_title || 'Decision Maker'}
          </DialogDescription>
        </DialogHeader>

        {step === 'options' && (
          <div className="space-y-4">
            <div>
              <button
                type="button"
                onClick={() => setShowTemplate(!showTemplate)}
                className="flex items-center gap-2 text-sm font-medium text-primary hover:underline"
              >
                <Pencil className="w-3.5 h-3.5" />
                {showTemplate ? 'Hide custom template' : 'Use your own template/example (optional)'}
              </button>
              {showTemplate && (
                <div className="mt-2 space-y-1.5">
                  <Label className="text-xs text-muted-foreground">
                    Paste an example email or describe your preferred style. The AI will adapt it for this specific company.
                  </Label>
                  <Textarea
                    value={customTemplate}
                    onChange={e => setCustomTemplate(e.target.value)}
                    placeholder="e.g. Hi [Name], I'm a sophomore at [University] studying [Major]. I came across [Company] and was impressed by..."
                    className="h-32"
                  />
                </div>
              )}
            </div>

            <Button onClick={handleGenerate} className="w-full rounded-full gap-2">
              <Send className="w-4 h-4" />
              Generate & Draft in {emailClient === 'outlook' ? 'Outlook' : 'Gmail'}
            </Button>
          </div>
        )}

        {step === 'generating' && (
          <div className="flex flex-col items-center justify-center py-12 gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">Crafting a personalized email...</p>
          </div>
        )}

        {step === 'review' && (
          <div className="space-y-4">
            {draftCreated && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 text-sm text-emerald-700">
                ✓ Draft created in your {draftProvider === 'outlook' ? 'Outlook' : 'Gmail'} — open it to review and send!
              </div>
            )}
            {!draftCreated && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-700">
                Draft couldn't be created in {emailClient === 'outlook' ? 'Outlook' : 'Gmail'}. You can copy the email below and paste it manually.
              </div>
            )}

            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">To</Label>
              <Input value={company.contact_email} disabled className="text-sm bg-muted" />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Subject</Label>
              <Input value={subject} onChange={e => setSubject(e.target.value)} className="text-sm" />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Body</Label>
              <Textarea value={body} onChange={e => setBody(e.target.value)} className="h-48 text-sm" />
            </div>

            <div className="flex gap-2 justify-end pt-2">
              <Button variant="outline" onClick={handleCopy} className="gap-1.5">
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Copied!' : 'Copy Email'}
              </Button>
              <Button onClick={handleClose}>Done</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}