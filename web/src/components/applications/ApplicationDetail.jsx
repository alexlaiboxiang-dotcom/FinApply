import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { X, Building2, Calendar, FileText, Briefcase, ClipboardList, Trash2, Loader2 } from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import StatusTimeline from '@/components/applications/StatusTimeline';
import ActivityNotes from '@/components/applications/ActivityNotes';

const statusConfig = {
  submitted:    { label: 'Submitted',    color: 'bg-primary/10 text-primary border-primary/20' },
  under_review: { label: 'Under Review', color: 'bg-accent/20 text-accent-foreground border-accent/20' },
  interview:    { label: 'Interview',    color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  offer:        { label: 'Offer',        color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  rejected:     { label: 'Rejected',     color: 'bg-destructive/10 text-destructive border-destructive/20' },
  withdrawn:    { label: 'Withdrawn',    color: 'bg-muted text-muted-foreground border-border' },
};

const STATUS_OPTIONS = [
  { value: 'submitted', label: 'Submitted' },
  { value: 'under_review', label: 'Under Review' },
  { value: 'interview', label: 'Interview' },
  { value: 'offer', label: 'Offer' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'withdrawn', label: 'Withdrawn' },
];

export default function ApplicationDetail({ application, onClose, onDelete, onStatusChange, onNotesChange }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (!application) return null;

  const status = statusConfig[application.status] || statusConfig.submitted;

  const handleDelete = async () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setDeleting(true);
    await onDelete(application.id);
  };

  // Parse AI-generated form data
  let formData = null;
  if (application.generated_form_data) {
    try {
      formData = JSON.parse(application.generated_form_data);
    } catch {
      formData = null;
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-sm" onClick={onClose}>
      <div
        className="bg-card w-full sm:max-w-2xl max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-border shadow-2xl"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 bg-card border-b border-border px-6 py-4 flex items-start justify-between gap-4 rounded-t-3xl sm:rounded-t-2xl">
          <div>
            <h2 className="text-xl font-bold text-foreground">{application.job_title}</h2>
            <p className="text-muted-foreground">{application.company}</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-muted transition-colors flex-shrink-0"
          >
            <X className="w-5 h-5 text-muted-foreground" />
          </button>
        </div>

        <div className="px-6 py-6 space-y-6">
          {/* Meta info */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <InfoChip icon={Building2} label="Company" value={application.company} />
            <InfoChip icon={Briefcase} label="Division" value={application.division} />
            {application.applied_date && (
              <InfoChip
                icon={Calendar}
                label="Applied"
                value={format(new Date(application.applied_date), 'MMM d, yyyy')}
              />
            )}
          </div>

          {/* Status Timeline */}
          <StatusTimeline status={application.status} />

          {/* Status */}
          <div className="flex items-center gap-3">
            <span className="text-sm font-medium text-muted-foreground">Status:</span>
            <Select
              value={application.status}
              onValueChange={(value) => onStatusChange(application.id, value)}
            >
              <SelectTrigger className="w-44 rounded-xl">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUS_OPTIONS.map(s => (
                  <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Auto-filled form data */}
          {formData && (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <ClipboardList className="w-5 h-5 text-primary" />
                <h3 className="font-semibold text-foreground">Application Form Data</h3>
              </div>

              {formData.cover_note && (
                <FormSection title="Cover Note">
                  <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">{formData.cover_note}</p>
                </FormSection>
              )}

              {formData.answers && typeof formData.answers === 'object' && (
                Object.entries(formData.answers).map(([key, value]) => {
                  if (!value) return null;
                  const label = key.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
                  return (
                    <FormSection key={key} title={label}>
                      <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">{value}</p>
                    </FormSection>
                  );
                })
              )}

              {/* Render array of fill objects from Chrome extension */}
              {Array.isArray(formData) && formData.map((fill, idx) => {
                if (!fill || fill.type === 'skip') return null;
                const displayValue = fill.values?.join(', ') || fill.value || '';
                if (!displayValue) return null;
                const questionLabel = fill.label || fill.id || `Field ${idx + 1}`;
                return (
                  <FormSection key={idx} title={`Q${idx + 1}. ${questionLabel}`}>
                    <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">{displayValue}</p>
                  </FormSection>
                );
              })}

              {/* Render any other top-level keys from the form data */}
              {!Array.isArray(formData) && Object.entries(formData).filter(([key]) => !['cover_note', 'answers'].includes(key)).map(([key, value]) => {
                if (!value || typeof value === 'object') return null;
                const label = key.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
                return (
                  <FormSection key={key} title={label}>
                    <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">{String(value)}</p>
                  </FormSection>
                );
              })}

              {/* Render nested objects */}
              {!Array.isArray(formData) && Object.entries(formData).filter(([key, value]) => !['cover_note', 'answers'].includes(key) && value && typeof value === 'object' && !Array.isArray(value)).map(([key, obj]) => {
                const sectionLabel = key.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
                return (
                  <div key={key} className="space-y-2">
                    <p className="text-sm font-semibold text-foreground">{sectionLabel}</p>
                    {Object.entries(obj).map(([field, val]) => {
                      if (!val) return null;
                      const fieldLabel = field.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
                      return (
                        <FormSection key={field} title={fieldLabel}>
                          <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">{String(val)}</p>
                        </FormSection>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          )}

          {/* Documents */}
          {(application.resume_url || application.cover_letter_url) && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-primary" />
                <h3 className="font-semibold text-foreground">Documents Submitted</h3>
              </div>
              <div className="flex flex-wrap gap-2">
                {application.resume_url && (
                  <a
                    href={application.resume_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 px-4 py-2 bg-muted rounded-xl text-sm font-medium hover:bg-muted/80 transition-colors"
                  >
                    <FileText className="w-4 h-4 text-primary" />
                    Resume
                  </a>
                )}
                {application.cover_letter_url && (
                  <a
                    href={application.cover_letter_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 px-4 py-2 bg-muted rounded-xl text-sm font-medium hover:bg-muted/80 transition-colors"
                  >
                    <FileText className="w-4 h-4 text-primary" />
                    Cover Letter
                  </a>
                )}
              </div>
            </div>
          )}

          {/* Activity Notes */}
          <ActivityNotes
            notes={application.notes}
            onAddNote={(newNotes) => onNotesChange(application.id, newNotes)}
          />

          {/* Delete */}
          <div className="pt-4 border-t border-border">
            <Button
              variant={confirmDelete ? "destructive" : "outline"}
              size="sm"
              onClick={handleDelete}
              disabled={deleting}
              className="rounded-xl gap-2"
            >
              {deleting ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> Deleting...</>
              ) : confirmDelete ? (
                <><Trash2 className="w-4 h-4" /> Confirm Delete</>
              ) : (
                <><Trash2 className="w-4 h-4" /> Delete Application Record</>
              )}
            </Button>
            {confirmDelete && !deleting && (
              <button onClick={() => setConfirmDelete(false)} className="ml-3 text-sm text-muted-foreground hover:text-foreground">
                Cancel
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function InfoChip({ icon: Icon, label, value }) {
  return (
    <div className="bg-muted/50 rounded-xl p-3">
      <div className="flex items-center gap-1.5 mb-1">
        <Icon className="w-3.5 h-3.5 text-muted-foreground" />
        <span className="text-xs text-muted-foreground">{label}</span>
      </div>
      <p className="text-sm font-medium text-foreground">{value}</p>
    </div>
  );
}

function FormSection({ title, children }) {
  return (
    <div className="bg-muted/30 rounded-xl p-4 border border-border">
      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">{title}</p>
      {children}
    </div>
  );
}