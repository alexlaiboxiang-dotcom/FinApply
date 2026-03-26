import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { base44 } from '@/api/base44Client';
import { Mail, Clock, CheckCircle2, XCircle, MessageSquare } from 'lucide-react';

const STATUS_CONFIG = {
  drafted: { label: 'Drafted', color: 'bg-secondary text-secondary-foreground', icon: Mail },
  sent: { label: 'Sent', color: 'bg-primary/10 text-primary', icon: Clock },
  replied: { label: 'Replied', color: 'bg-emerald-100 text-emerald-700', icon: MessageSquare },
  no_reply: { label: 'No Reply', color: 'bg-amber-100 text-amber-700', icon: Clock },
  declined: { label: 'Declined', color: 'bg-destructive/10 text-destructive', icon: XCircle },
};

export default function OutreachTracker({ outreaches, onUpdate }) {
  if (!outreaches?.length) return null;

  const handleStatusChange = async (outreach, newStatus) => {
    await base44.entities.BoutiqueOutreach.update(outreach.id, { status: newStatus });
    onUpdate?.();
  };

  return (
    <div className="space-y-3">
      <h3 className="text-lg font-semibold text-foreground">Your Outreach History</h3>
      <div className="grid gap-2">
        {outreaches.map(o => {
          const config = STATUS_CONFIG[o.status] || STATUS_CONFIG.drafted;
          const Icon = config.icon;
          return (
            <Card key={o.id} className="bg-card/50">
              <CardContent className="p-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 text-muted-foreground shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{o.company_name}</p>
                    <p className="text-xs text-muted-foreground truncate">{o.contact_name} — {o.contact_email}</p>
                  </div>
                </div>
                <Select value={o.status} onValueChange={v => handleStatusChange(o, v)}>
                  <SelectTrigger className="w-32 h-7 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(STATUS_CONFIG).map(([k, v]) => (
                      <SelectItem key={k} value={k}>{v.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}