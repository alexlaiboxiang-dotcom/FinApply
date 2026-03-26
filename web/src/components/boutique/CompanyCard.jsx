import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Building2, Mail, Linkedin, Globe, MapPin, Users, Send } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';

export default function CompanyCard({ company, onDraftEmail, hasOutreach, selectable, selected, onToggleSelect, onClick }) {
  return (
    <Card className={`hover:shadow-md transition-shadow cursor-pointer ${selected ? 'ring-2 ring-primary' : ''}`} onClick={() => onClick?.(company)}>
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          {selectable && (
            <Checkbox
              checked={selected}
              onCheckedChange={() => onToggleSelect?.(company.id)}
              className="mt-1 shrink-0"
            />
          )}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <h3 className="font-semibold text-foreground truncate">{company.name}</h3>
              <Badge variant="secondary" className="text-xs shrink-0">{company.division}</Badge>
            </div>
            
            <div className="flex flex-wrap gap-3 text-sm text-muted-foreground mb-3">
              {company.location && (
                <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />{company.location}</span>
              )}
              {company.employee_count && (
                <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5" />{company.employee_count} employees</span>
              )}
            </div>

            <div className="border-t pt-3 mt-3">
              <p className="text-sm font-medium text-foreground">{company.contact_name}</p>
              <p className="text-xs text-muted-foreground">{company.contact_title || 'Decision Maker'}</p>
              <div className="flex items-center gap-3 mt-1.5">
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
          </div>

          <div className="flex flex-col gap-2 shrink-0">
            {company.website && (
              <a href={company.website} target="_blank" rel="noopener noreferrer">
                <Button variant="ghost" size="icon" className="h-8 w-8"><Globe className="w-4 h-4" /></Button>
              </a>
            )}
            {company.linkedin_url && (
              <a href={company.linkedin_url} target="_blank" rel="noopener noreferrer">
                <Button variant="ghost" size="icon" className="h-8 w-8"><Linkedin className="w-4 h-4" /></Button>
              </a>
            )}
          </div>
        </div>

        <div className="mt-3 flex items-center gap-2">
          <Button
            size="sm"
            className="rounded-full gap-1.5"
            onClick={() => onDraftEmail(company)}
          >
            <Send className="w-3.5 h-3.5" />
            Draft Email
          </Button>
          {hasOutreach && (
            <Badge variant="outline" className="text-xs text-emerald-600 border-emerald-200">Contacted</Badge>
          )}
        </div>
      </CardContent>
    </Card>
  );
}