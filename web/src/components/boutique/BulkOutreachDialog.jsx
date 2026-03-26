import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Loader2, Send, Check, AlertCircle } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Progress } from '@/components/ui/progress';

export default function BulkOutreachDialog({ open, onOpenChange, companies, emailClient, templateId, onComplete }) {
  const [status, setStatus] = useState('confirm'); // confirm | sending | done
  const [progress, setProgress] = useState(0);
  const [results, setResults] = useState([]);

  const reset = () => {
    setStatus('confirm');
    setProgress(0);
    setResults([]);
  };

  const handleClose = () => {
    reset();
    onOpenChange(false);
  };

  const handleSend = async () => {
    setStatus('sending');
    const allResults = [];

    // Fetch template content if selected
    let templateContent = '';
    if (templateId) {
      const templates = await base44.entities.EmailTemplate.filter({ id: templateId });
      if (templates.length > 0) templateContent = templates[0].content;
    }

    for (let i = 0; i < companies.length; i++) {
      const c = companies[i];
      try {
        const res = await base44.functions.invoke('draftOutreachEmail', {
          company_id: c.id,
          contact_name: c.contact_name,
          contact_email: c.contact_email,
          contact_title: c.contact_title || '',
          company_name: c.name,
          company_description: c.description || '',
          custom_template: templateContent,
          email_provider: emailClient,
        });
        allResults.push({ company: c.name, success: true, draft_created: res.data.draft_created });
      } catch (e) {
        allResults.push({ company: c.name, success: false, error: e.message });
      }
      setProgress(Math.round(((i + 1) / companies.length) * 100));
      setResults([...allResults]);
    }

    setStatus('done');
    onComplete?.();
  };

  const successCount = results.filter(r => r.success).length;
  const failCount = results.filter(r => !r.success).length;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Send className="w-5 h-5" />
            Bulk Outreach
          </DialogTitle>
          <DialogDescription>
            Draft personalized emails for {companies.length} companies
          </DialogDescription>
        </DialogHeader>

        {status === 'confirm' && (
          <div className="space-y-4">
            <div className="max-h-48 overflow-y-auto space-y-1.5">
              {companies.map(c => (
                <div key={c.id} className="flex items-center justify-between text-sm p-2 rounded-lg bg-muted/50">
                  <span className="font-medium text-foreground">{c.name}</span>
                  <span className="text-xs text-muted-foreground">{c.contact_email}</span>
                </div>
              ))}
            </div>
            {templateId && (
              <Badge variant="secondary" className="text-xs">Using selected template</Badge>
            )}
            <p className="text-xs text-muted-foreground">
              AI will generate personalized emails for each company and create drafts in your {emailClient === 'outlook' ? 'Outlook' : 'Gmail'}.
            </p>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={handleClose}>Cancel</Button>
              <Button onClick={handleSend} className="gap-1.5">
                <Send className="w-4 h-4" />
                Draft All ({companies.length})
              </Button>
            </div>
          </div>
        )}

        {status === 'sending' && (
          <div className="space-y-4 py-4">
            <div className="flex items-center gap-3">
              <Loader2 className="w-5 h-5 animate-spin text-primary" />
              <span className="text-sm text-foreground">Drafting emails... {results.length}/{companies.length}</span>
            </div>
            <Progress value={progress} className="h-2" />
            <div className="max-h-40 overflow-y-auto space-y-1">
              {results.map((r, i) => (
                <div key={i} className="flex items-center gap-2 text-xs">
                  {r.success ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <AlertCircle className="w-3.5 h-3.5 text-destructive" />}
                  <span className="text-muted-foreground">{r.company}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {status === 'done' && (
          <div className="space-y-4 py-4">
            <div className="text-center">
              <div className="w-12 h-12 rounded-full bg-emerald-100 flex items-center justify-center mx-auto mb-3">
                <Check className="w-6 h-6 text-emerald-600" />
              </div>
              <p className="text-lg font-semibold text-foreground">Bulk Outreach Complete</p>
              <p className="text-sm text-muted-foreground mt-1">
                {successCount} drafted successfully{failCount > 0 ? `, ${failCount} failed` : ''}
              </p>
            </div>
            <div className="max-h-40 overflow-y-auto space-y-1">
              {results.map((r, i) => (
                <div key={i} className="flex items-center gap-2 text-xs">
                  {r.success ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <AlertCircle className="w-3.5 h-3.5 text-destructive" />}
                  <span className="text-muted-foreground">{r.company}</span>
                  {r.success && r.draft_created && <Badge variant="secondary" className="text-[10px] px-1.5 py-0">Draft created</Badge>}
                </div>
              ))}
            </div>
            <div className="flex justify-end">
              <Button onClick={handleClose}>Done</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}