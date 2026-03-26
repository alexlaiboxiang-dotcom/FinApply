import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import AgentApplyStatusBadge from '@/components/agent-apply/AgentApplyStatusBadge';
import { ExternalLink, FileText, Image as ImageIcon, Shield, Ban, RotateCcw } from 'lucide-react';

export default function AgentApplyTaskDialog({ task, open, onOpenChange, onApprove, onBlock, onRequeue, isSaving }) {
  if (!task) return null;

  let formData = null;
  if (task.form_data_snapshot) {
    try {
      formData = JSON.parse(task.form_data_snapshot);
    } catch {
      formData = null;
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-3 flex-wrap">
            <DialogTitle>{task.job_title}</DialogTitle>
            <AgentApplyStatusBadge status={task.status} />
          </div>
          <DialogDescription>{task.company}</DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          <div className="rounded-xl border border-border p-4 space-y-3">
            <div className="flex flex-wrap gap-2">
              {task.status !== 'approved' && task.status !== 'submitted' && (
                <Button onClick={() => onApprove(task)} disabled={isSaving} className="rounded-xl">
                  <Shield className="w-4 h-4 mr-2" />Approve agent
                </Button>
              )}
              {task.status !== 'blocked' && task.status !== 'submitted' && (
                <Button variant="outline" onClick={() => onBlock(task)} disabled={isSaving} className="rounded-xl">
                  <Ban className="w-4 h-4 mr-2" />Block agent
                </Button>
              )}
              {(task.status === 'blocked' || task.status === 'failed') && (
                <Button variant="outline" onClick={() => onRequeue(task)} disabled={isSaving} className="rounded-xl">
                  <RotateCcw className="w-4 h-4 mr-2" />Re-queue
                </Button>
              )}
              <a href={task.apply_url} target="_blank" rel="noopener noreferrer">
                <Button variant="ghost" className="rounded-xl">
                  <ExternalLink className="w-4 h-4 mr-2" />Open job
                </Button>
              </a>
            </div>
            {task.last_feedback && <p className="text-sm text-muted-foreground">Latest note: {task.last_feedback}</p>}
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-primary" />
                <h3 className="font-semibold text-foreground">Saved page proof</h3>
              </div>
              {task.application_screenshot_url ? (
                <div className="space-y-3">
                  <img src={task.application_screenshot_url} alt="Application proof" className="w-full rounded-xl border border-border" />
                  {task.page_capture_url && (
                    <a href={task.page_capture_url} target="_blank" rel="noopener noreferrer" className="text-sm text-primary hover:underline inline-flex items-center gap-1">
                      Open saved print page <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-border p-6 text-sm text-muted-foreground">
                  No screenshot has been saved for this task yet.
                </div>
              )}
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-primary" />
                <h3 className="font-semibold text-foreground">Saved form data</h3>
              </div>
              {formData ? (
                <div className="space-y-3">
                  {Array.isArray(formData) ? formData.map((fill, index) => {
                    if (!fill || fill.type === 'skip') return null;
                    const value = fill.values?.join(', ') || fill.value || '';
                    if (!value) return null;
                    return (
                      <div key={index} className="rounded-xl border border-border p-3">
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">{fill.label || fill.id || `Field ${index + 1}`}</p>
                        <p className="text-sm text-foreground whitespace-pre-wrap">{value}</p>
                      </div>
                    );
                  }) : (
                    <pre className="text-xs bg-muted/50 rounded-xl border border-border p-4 overflow-x-auto whitespace-pre-wrap">{JSON.stringify(formData, null, 2)}</pre>
                  )}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-border p-6 text-sm text-muted-foreground">
                  No saved form snapshot yet.
                </div>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}