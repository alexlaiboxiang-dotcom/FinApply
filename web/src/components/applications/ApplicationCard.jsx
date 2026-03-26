import { Badge } from '@/components/ui/badge';
import { Building2, Calendar, FileText } from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';

const statusConfig = {
  submitted: { label: 'Submitted', color: 'bg-primary/10 text-primary border-primary/20' },
  under_review: { label: 'Under Review', color: 'bg-accent/20 text-accent-foreground border-accent/20' },
  interview: { label: 'Interview', color: 'bg-chart-3/10 text-chart-3 border-chart-3/20' },
  offer: { label: 'Offer', color: 'bg-chart-3/10 text-chart-3 border-chart-3/20' },
  rejected: { label: 'Rejected', color: 'bg-destructive/10 text-destructive border-destructive/20' },
  withdrawn: { label: 'Withdrawn', color: 'bg-muted text-muted-foreground border-border' },
};

export default function ApplicationCard({ application }) {
  const status = statusConfig[application.status] || statusConfig.submitted;

  return (
    <div className="bg-card rounded-2xl border border-border p-5 hover:shadow-md transition-all duration-300">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
            <Building2 className="w-5 h-5 text-primary" />
          </div>
          <div className="min-w-0">
            <h3 className="font-semibold text-foreground leading-tight">{application.job_title}</h3>
            <p className="text-sm text-muted-foreground mt-0.5">{application.company}</p>
          </div>
        </div>
        <Badge className={cn("rounded-full border font-medium", status.color)}>
          {status.label}
        </Badge>
      </div>

      <div className="flex items-center gap-4 mt-4 text-sm text-muted-foreground">
        {application.division && (
          <span className="flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5" />
            {application.division}
          </span>
        )}
        {application.applied_date && (
          <span className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5" />
            {format(new Date(application.applied_date), 'MMM d, yyyy')}
          </span>
        )}
      </div>

      {application.notes && (
        <p className="text-sm text-muted-foreground mt-3 bg-muted/50 rounded-lg p-3">{application.notes}</p>
      )}
    </div>
  );
}