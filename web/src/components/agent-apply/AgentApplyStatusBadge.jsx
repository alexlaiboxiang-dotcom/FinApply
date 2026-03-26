import { Badge } from '@/components/ui/badge';

const STATUS_STYLES = {
  assigned: 'bg-muted text-muted-foreground border-border',
  awaiting_approval: 'bg-amber-50 text-amber-700 border-amber-200',
  approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  submitted: 'bg-primary/10 text-primary border-primary/20',
  blocked: 'bg-destructive/10 text-destructive border-destructive/20',
  failed: 'bg-destructive/10 text-destructive border-destructive/20',
};

const STATUS_LABELS = {
  assigned: 'Assigned',
  awaiting_approval: 'Awaiting approval',
  approved: 'Approved',
  submitted: 'Submitted',
  blocked: 'Blocked',
  failed: 'Failed',
};

export default function AgentApplyStatusBadge({ status }) {
  return (
    <Badge variant="outline" className={STATUS_STYLES[status] || STATUS_STYLES.assigned}>
      {STATUS_LABELS[status] || 'Assigned'}
    </Badge>
  );
}