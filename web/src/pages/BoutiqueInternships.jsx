import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Building2, Plus, Upload, Send, FileText } from 'lucide-react';
import { toast } from 'sonner';
import CompanyCard from '@/components/boutique/CompanyCard';
import AddCompanyDialog from '@/components/boutique/AddCompanyDialog';
import BulkUploadDialog from '@/components/boutique/BulkUploadDialog';
import DraftEmailDialog from '@/components/boutique/DraftEmailDialog';
import OutreachTracker from '@/components/boutique/OutreachTracker';
import EmailConnectionPicker from '@/components/boutique/EmailConnectionPicker';
import EmailTemplateManager from '@/components/boutique/EmailTemplateManager';
import BulkOutreachDialog from '@/components/boutique/BulkOutreachDialog';
import CompanyDetailDialog from '@/components/boutique/CompanyDetailDialog';

const DIVISIONS = [
  "All Divisions",
  "Investment Banking", "Investment Management", "Consulting Services",
  "Private Equity", "Venture Capital", "Wealth Management",
  "Real Estate", "Hedge Fund", "Corporate Advisory", "Restructuring"
];

const US_REGIONS = {
  'Northeast': ['New York', 'Boston', 'Philadelphia', 'Hartford', 'Greenwich', 'Stamford', 'Newark', 'Jersey City', 'Princeton', 'White Plains', 'Providence', 'New Haven', 'Cambridge', 'Norwalk', 'Hoboken', 'Albany', 'Pittsburgh'],
  'Southeast': ['Miami', 'Atlanta', 'Charlotte', 'Tampa', 'Orlando', 'Nashville', 'Jacksonville', 'Richmond', 'Raleigh', 'Durham', 'Fort Lauderdale', 'Savannah'],
  'Midwest': ['Chicago', 'Detroit', 'Minneapolis', 'St. Louis', 'Cleveland', 'Columbus', 'Indianapolis', 'Milwaukee', 'Kansas City', 'Cincinnati', 'Westerville', 'Dayton'],
  'West': ['San Francisco', 'Los Angeles', 'Seattle', 'Denver', 'Phoenix', 'San Diego', 'Portland', 'San Jose', 'Palo Alto', 'Irvine', 'Scottsdale', 'Boulder', 'Salt Lake City', 'Temecula', 'Sacramento', 'Oakland'],
  'DC Metro': ['Washington', 'Arlington', 'Bethesda', 'McLean', 'Alexandria', 'Rockville', 'Silver Spring'],
  'Texas': ['Houston', 'Dallas', 'Austin', 'San Antonio', 'Fort Worth', 'Plano'],
};

function getCompanyRegion(location) {
  if (!location) return 'Other';
  const loc = location.toLowerCase();
  for (const [region, cities] of Object.entries(US_REGIONS)) {
    if (cities.some(c => loc.includes(c.toLowerCase()))) return region;
  }
  return 'Other';
}

export default function BoutiqueInternships() {
  const { data: companies = [] } = useQuery({
    queryKey: ['boutiqueCompanies'],
    queryFn: () => base44.entities.BoutiqueCompany.list('-created_date', 500)
  });

  const { data: outreaches = [] } = useQuery({
    queryKey: ['boutiqueOutreaches'],
    queryFn: () => base44.entities.BoutiqueOutreach.list('-created_date', 500)
  });

  const locations = ['All Locations', ...Object.keys(US_REGIONS), 'Other'];

  const [locationFilter, setLocationFilter] = useState('All Locations');
  const [divisionFilter, setDivisionFilter] = useState('All Divisions');
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showBulkUpload, setShowBulkUpload] = useState(false);
  const [draftCompany, setDraftCompany] = useState(null);
  const [emailClient, setEmailClient] = useState(() => localStorage.getItem('outreach_email_provider') || 'gmail');
  const [selectedTemplateId, setSelectedTemplateId] = useState(null);
  const [selectedCompanyIds, setSelectedCompanyIds] = useState(new Set());
  const [showBulkOutreach, setShowBulkOutreach] = useState(false);
  const [selectMode, setSelectMode] = useState(false);
  const [showTemplateManager, setShowTemplateManager] = useState(false);
  const [detailCompany, setDetailCompany] = useState(null);
  const queryClient = useQueryClient();

  const handleEmailClientChange = (value) => {
    setEmailClient(value);
    localStorage.setItem('outreach_email_provider', value);
  };



  const filtered = companies.filter(c => {
    const matchesDivision = divisionFilter === 'All Divisions' || c.division === divisionFilter;
    const matchesLocation = locationFilter === 'All Locations' || getCompanyRegion(c.location) === locationFilter;
    return matchesDivision && matchesLocation;
  });

  const outreachCompanyIds = new Set(outreaches.map(o => o.company_id));

  const toggleCompanySelect = (id) => {
    setSelectedCompanyIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const selectAllFiltered = () => {
    setSelectedCompanyIds(new Set(filtered.map(c => c.id)));
  };

  const clearSelection = () => {
    setSelectedCompanyIds(new Set());
    setSelectMode(false);
  };

  const selectedCompanies = companies.filter(c => selectedCompanyIds.has(c.id));

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['boutiqueCompanies'] });
    queryClient.invalidateQueries({ queryKey: ['boutiqueOutreaches'] });
  };

  return (
    <div className="min-h-screen bg-background p-4 md:p-6">
      <div className="max-w-5xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
              <Building2 className="w-6 h-6" />
              Boutique Internships
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Boutique firms with verified contacts — ready for automatic outreach
            </p>
          </div>
          <div className="flex gap-2 shrink-0">
            <Button variant="outline" size="sm" onClick={() => setShowBulkUpload(true)} className="gap-1.5">
              <Upload className="w-4 h-4" />
              Bulk Upload
            </Button>
            <Button size="sm" onClick={() => setShowAddDialog(true)} className="gap-1.5">
              <Plus className="w-4 h-4" />
              Add Company
            </Button>
          </div>
        </div>

        {/* Toolbar */}
        <div className="bg-card border border-border rounded-xl p-4 space-y-3">
          {/* Row 1: Filters */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <Select value={divisionFilter} onValueChange={setDivisionFilter}>
              <SelectTrigger className="w-full sm:w-48 h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DIVISIONS.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={locationFilter} onValueChange={setLocationFilter}>
              <SelectTrigger className="w-full sm:w-48 h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {locations.map(l => <SelectItem key={l} value={l}>{l}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {/* Row 2: Email settings & actions */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-2 border-t border-border">
            <EmailConnectionPicker value={emailClient} onChange={handleEmailClientChange} />

            <div className="h-6 w-px bg-border hidden sm:block" />

            <Button variant="ghost" size="sm" onClick={() => setShowTemplateManager(true)} className="gap-1.5 text-xs h-8">
              <FileText className="w-3.5 h-3.5" />
              Email Template
            </Button>

            <div className="h-6 w-px bg-border hidden sm:block" />

            <Button
              variant={selectMode ? 'secondary' : 'ghost'}
              size="sm"
              onClick={() => { setSelectMode(!selectMode); if (selectMode) clearSelection(); }}
              className="gap-1.5 text-xs h-8"
            >
              <Send className="w-3.5 h-3.5" />
              {selectMode ? 'Cancel Selection' : 'Bulk Outreach'}
            </Button>

            {selectMode && (
              <>
                <Button variant="ghost" size="sm" className="text-xs h-8" onClick={selectAllFiltered}>
                  Select All ({filtered.length})
                </Button>
                {selectedCompanyIds.size > 0 && (
                  <Button size="sm" className="gap-1.5 text-xs h-8" onClick={() => setShowBulkOutreach(true)}>
                    <Send className="w-3.5 h-3.5" />
                    Draft {selectedCompanyIds.size} Emails
                  </Button>
                )}
              </>
            )}
          </div>
        </div>

        <EmailTemplateManager
          open={showTemplateManager}
          onOpenChange={setShowTemplateManager}
          selectedTemplateId={selectedTemplateId}
          onSelectTemplate={setSelectedTemplateId}
        />

        {/* Company List */}
        <div className="space-y-3">
          {filtered.length === 0 && (
            <div className="text-center py-16 text-muted-foreground">
              <Building2 className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p className="text-lg font-medium">No companies found</p>
              <p className="text-sm mt-1">Add boutique firms to start your outreach</p>
            </div>
          )}
          {filtered.map(company => (
            <CompanyCard
              key={company.id}
              company={company}
              onDraftEmail={setDraftCompany}
              hasOutreach={outreachCompanyIds.has(company.id)}
              selectable={selectMode}
              selected={selectedCompanyIds.has(company.id)}
              onToggleSelect={toggleCompanySelect}
              onClick={setDetailCompany}
            />
          ))}
        </div>

        {/* Outreach Tracker */}
        <OutreachTracker outreaches={outreaches} onUpdate={refresh} />

        {/* Dialogs */}
        <AddCompanyDialog
          open={showAddDialog}
          onOpenChange={setShowAddDialog}
          onAdded={refresh}
        />
        <BulkUploadDialog
          open={showBulkUpload}
          onOpenChange={setShowBulkUpload}
          onUploaded={refresh}
        />
        <DraftEmailDialog
          open={!!draftCompany}
          onOpenChange={(open) => !open && setDraftCompany(null)}
          company={draftCompany}
          emailClient={emailClient}
          onDrafted={refresh}
        />
        <BulkOutreachDialog
          open={showBulkOutreach}
          onOpenChange={setShowBulkOutreach}
          companies={selectedCompanies}
          emailClient={emailClient}
          templateId={selectedTemplateId}
          onComplete={() => { clearSelection(); refresh(); }}
        />
        <CompanyDetailDialog
          open={!!detailCompany}
          onOpenChange={(open) => !open && setDetailCompany(null)}
          company={detailCompany}
          onDraftEmail={setDraftCompany}
          onRemoved={() => setDetailCompany(null)}
        />
      </div>
    </div>
  );
}