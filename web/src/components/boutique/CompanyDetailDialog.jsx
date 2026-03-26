import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { MapPin, Users, Globe, Linkedin, Mail, Send, ThumbsDown } from 'lucide-react';
import { toast } from 'sonner';

const FLAG_THRESHOLD = 3;

export default function CompanyDetailDialog({ open, onOpenChange, company, onDraftEmail, onRemoved }) {
  const [flagging, setFlagging] = useState(false);
  const queryClient = useQueryClient();

  const { data: flags = [] } = useQuery({
    queryKey: ['companyFlags', company?.id],
    queryFn: () => base44.entities.CompanyFlag.filter({ company_id: company.id }),
    enabled: !!company?.id
  });

  const handleFlag = async () => {
    if (!company) return;
    setFlagging(true);
    const user = await base44.auth.me();
    const alreadyFlagged = flags.some(f => f.user_email === user.email);
    if (alreadyFlagged) {
      toast.info('You already flagged this company.');
      setFlagging(false);
      return;
    }
    await base44.entities.CompanyFlag.create({ company_id: company.id, user_email: user.email });
    const newCount = flags.length + 1;
    if (newCount >= FLAG_THRESHOLD) {
      await base44.entities.BoutiqueCompany.delete(company.id);
      toast.success('Company removed — enough users flagged it as unhelpful.');
      queryClient.invalidateQueries({ queryKey: ['boutiqueCompanies'] });
      onOpenChange(false);
      onRemoved?.();
    } else {
      toast.success(`Flagged as not helpful (${newCount}/${FLAG_THRESHOLD}).`);
      queryClient.invalidateQueries({ queryKey: ['companyFlags', company.id] });
    }
    setFlagging(false);
  };

  if (!company) return null;
  const userFlagged = flags.length > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {company.name}
            <Badge variant="secondary" className="text-xs">{company.division}</Badge>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Meta info */}
          <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
            {company.location && (
              <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />{company.location}</span>
            )}
            {company.employee_count && (
              <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5" />{company.employee_count} employees</span>
            )}
          </div>

          {/* Links */}
          <div className="flex gap-2">
            {company.website && (
              <a href={company.website} target="_blank" rel="noopener noreferrer">
                <Button variant="outline" size="sm" className="gap-1.5 text-xs">
                  <Globe className="w-3.5 h-3.5" />Website
                </Button>
              </a>
            )}
            {company.linkedin_url && (
              <a href={company.linkedin_url} target="_blank" rel="noopener noreferrer">
                <Button variant="outline" size="sm" className="gap-1.5 text-xs">
                  <Linkedin className="w-3.5 h-3.5" />LinkedIn
                </Button>
              </a>
            )}
          </div>

          {/* LinkedIn Overview */}
          <div className="space-y-2">
            <h4 className="text-sm font-semibold text-foreground">Company Overview</h4>
            {company.linkedin_overview ? (
              <p className="text-sm text-muted-foreground leading-relaxed bg-muted/50 rounded-lg p-3">
                {company.linkedin_overview}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground italic">
                No overview available yet.
              </p>
            )}
          </div>

          {/* Contact info */}
          <div className="border-t pt-3 space-y-1">
            <h4 className="text-sm font-semibold text-foreground">Key Contact</h4>
            <p className="text-sm text-foreground">{company.contact_name}</p>
            <p className="text-xs text-muted-foreground">{company.contact_title || 'Decision Maker'}</p>
            <div className="flex items-center gap-3 mt-1">
              <span className="text-xs text-muted-foreground flex items-center gap-1">
                <Mail className="w-3 h-3" />{company.contact_email}
              </span>
              {company.contact_linkedin && (
                <a href={company.contact_linkedin} target="_blank" rel="noopener noreferrer" className="text-xs text-primary hover:underline flex items-center gap-1">
                  <Linkedin className="w-3 h-3" />LinkedIn
                </a>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="border-t pt-3 flex items-center justify-between">
            <Button size="sm" className="gap-1.5" onClick={() => { onDraftEmail?.(company); onOpenChange(false); }}>
              <Send className="w-3.5 h-3.5" />Draft Email
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5 text-muted-foreground hover:text-destructive"
              onClick={handleFlag}
              disabled={flagging}
            >
              <ThumbsDown className="w-3.5 h-3.5" />
              {flagging ? 'Flagging...' : 'Not Helpful'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}