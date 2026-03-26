import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Search, Loader2, AlertCircle, FileText } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import JobCard from '@/components/jobs/JobCard';
import JobCategorySection from '@/components/jobs/JobCategorySection';
import JobFilters from '@/components/jobs/JobFilters';
import ApplicationCard from '@/components/applications/ApplicationCard';
import ApplicationDetail from '@/components/applications/ApplicationDetail';
import { motion, AnimatePresence } from 'framer-motion';
import { getCompanyCategory, FIRM_CATEGORIES } from '@/lib/firmCategories';
import { toast } from 'sonner';
import { format, formatDistanceToNow } from 'date-fns';

const DIVISIONS = [
  "All Divisions", "Investment Banking", "Private Equity", "Venture Capital",
  "Asset Management", "Hedge Fund", "Sales & Trading", "Equity Research",
  "Wealth Management", "Corporate Finance", "Risk Management",
  "Quantitative Finance", "Consulting", "Fintech"
];



const APP_STATUSES = [
  { value: 'all', label: 'All Status' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'under_review', label: 'Under Review' },
  { value: 'interview', label: 'Interview' },
  { value: 'offer', label: 'Offer' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'withdrawn', label: 'Withdrawn' },
];

export default function Jobs() {
  const [activeTab, setActiveTab] = useState('positions');
  const [appSearch, setAppSearch] = useState('');
  const [appStatusFilter, setAppStatusFilter] = useState('all');
  const [selectedApp, setSelectedApp] = useState(null);

  const getStoredFilter = (key, fallback) => {
    const stored = localStorage.getItem(`jobFilter_${key}`);
    if (stored === null) return fallback;
    return JSON.parse(stored);
  };

  const [searchTerm, setSearchTerm] = useState(() => getStoredFilter('search', ''));
  const [divisionFilter, setDivisionFilter] = useState(() => getStoredFilter('division', 'All Divisions'));
  const [showClosed, setShowClosed] = useState(() => getStoredFilter('showClosed', false));
  const [applyingJobId, setApplyingJobId] = useState(null);
  const [allExpanded, setAllExpanded] = useState(true);
  const [selectedTypes, setSelectedTypes] = useState(() => getStoredFilter('types', []));
  const [selectedRegions, setSelectedRegions] = useState(() => getStoredFilter('regions', []));
  const [selectedSeason, setSelectedSeason] = useState(() => getStoredFilter('season', 'All Years'));

  useEffect(() => {
    localStorage.setItem('jobFilter_search', JSON.stringify(searchTerm));
    localStorage.setItem('jobFilter_division', JSON.stringify(divisionFilter));
    localStorage.setItem('jobFilter_showClosed', JSON.stringify(showClosed));
    localStorage.setItem('jobFilter_types', JSON.stringify(selectedTypes));
    localStorage.setItem('jobFilter_regions', JSON.stringify(selectedRegions));
    localStorage.setItem('jobFilter_season', JSON.stringify(selectedSeason));
  }, [searchTerm, divisionFilter, showClosed, selectedTypes, selectedRegions, selectedSeason]);

  const queryClient = useQueryClient();

  const { data: profile } = useQuery({
    queryKey: ['profile'],
    queryFn: async () => {
      const me = await base44.auth.me();
      const profiles = await base44.entities.StudentProfile.filter({ created_by: me.email });
      return profiles?.[0] || null;
    },
  });

  const { data: jobs = [], isLoading: jobsLoading } = useQuery({
    queryKey: ['jobs'],
    queryFn: () => base44.entities.Job.list('-created_date', 2000),
  });

  const { data: applications = [], isLoading: appsLoading } = useQuery({
    queryKey: ['applications'],
    queryFn: async () => {
      const me = await base44.auth.me();
      const [ownApps, extensionApps] = await Promise.all([
        base44.entities.Application.list('-created_date', 200),
        base44.entities.Application.filter({ user_email: me.email }, '-created_date', 200),
      ]);
      const map = new Map();
      for (const app of [...ownApps, ...extensionApps]) {
        if (!map.has(app.id)) map.set(app.id, app);
      }
      return Array.from(map.values()).sort((a, b) => 
        new Date(b.created_date) - new Date(a.created_date)
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Application.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['applications'] });
      setSelectedApp(null);
      toast.success('Application deleted');
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }) => base44.entities.Application.update(id, { status }),
    onSuccess: (_, { status }) => {
      queryClient.invalidateQueries({ queryKey: ['applications'] });
      setSelectedApp(prev => prev ? { ...prev, status } : null);
      toast.success('Status updated');
    },
  });

  const notesMutation = useMutation({
    mutationFn: ({ id, notes }) => base44.entities.Application.update(id, { notes }),
    onSuccess: (_, { id, notes }) => {
      queryClient.invalidateQueries({ queryKey: ['applications'] });
      setSelectedApp(prev => prev ? { ...prev, notes } : null);
    },
  });

  const appliedJobIds = applications.map(a => a.job_id);

  const filteredApps = applications.filter(app => {
    const matchesSearch = !appSearch ||
      app.job_title?.toLowerCase().includes(appSearch.toLowerCase()) ||
      app.company?.toLowerCase().includes(appSearch.toLowerCase());
    const matchesStatus = appStatusFilter === 'all' || app.status === appStatusFilter;
    return matchesSearch && matchesStatus;
  });

  // Manual refresh trigger
  const refreshMutation = useMutation({
    mutationFn: () => base44.functions.invoke('scanTrackrJobs', {}),
    onSuccess: () => {
      toast.success('Scan triggered! Jobs will appear over the next few minutes as each source finishes.');
      // Poll for new jobs every 30s for 5 minutes
      let polls = 0;
      const interval = setInterval(() => {
        polls++;
        queryClient.invalidateQueries({ queryKey: ['jobs'] });
        if (polls >= 10) clearInterval(interval);
      }, 30000);
    },
  });

  // Apply to a job
  const applyMutation = useMutation({
    mutationFn: async (job) => {
      setApplyingJobId(job.id);
      const me = await base44.auth.me();
      
      await base44.entities.Application.create({
        job_id: job.id,
        job_title: job.title,
        company: job.company,
        division: job.division,
        status: 'submitted',
        applied_date: format(new Date(), 'yyyy-MM-dd'),
        user_email: me.email,
      });

      // Open the company application page
      if (job.apply_url) {
        window.open(job.apply_url, '_blank');
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['applications'] });
      toast.success('Application tracked! Complete your application on the company site.');
      setApplyingJobId(null);
    },
    onError: () => {
      setApplyingJobId(null);
    }
  });

  // Extract start year from title or field
  const getStartYear = (job) => {
    if (job.start_year) return job.start_year;
    const match = job.title?.match(/\b(202[4-9]|203[0-9])\b/);
    return match ? match[1] : '';
  };

  // Normalize a job's effective type by inspecting both the type field and the title
  const inferJobType = (job) => {
    const title = job.title?.toLowerCase() || '';
    const type = job.type?.toLowerCase() || '';
    if (title.includes('summer analyst') || title.includes('summer intern') || title.includes('summer associate')) return 'Summer Internship';
    if (title.includes('spring week') || title.includes('insight program') || title.includes('insight programme')) return 'Spring Week / Insight Program';
    if (title.includes('graduate programme') || title.includes('graduate program') || title.includes('grad programme')) return 'Graduate Programme';
    if (title.includes('industrial placement') || title.includes('year in industry') || title.includes('placement year')) return 'Industrial Placement';
    if (title.includes('off-cycle') || title.includes('off cycle')) return 'Off-Cycle Internship';
    if (title.includes('full-time analyst') || title.includes('full time analyst')) return 'Full-Time Analyst';
    if (title.includes('part-time') || title.includes('part time')) return 'Part-Time';
    if (type.includes('internship') || type.includes('intern')) return 'Summer Internship'; // fallback: treat generic internship as summer
    return job.type || '';
  };

  const filteredJobs = jobs.filter(job => {
    const matchesSearch = !searchTerm || 
      job.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      job.company?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesDivision = divisionFilter === 'All Divisions' || job.division === divisionFilter;
    // Filter by selected position types using inferred type
    const effectiveType = inferJobType(job);
    const matchesType = selectedTypes.length === 0 || selectedTypes.includes(effectiveType);
    // Filter by selected regions
    const matchesRegion = selectedRegions.length === 0 || (() => {
      const loc = (job.location || '').toLowerCase().trim();
      // If location is empty or vague (e.g. "7 locations", "multiple locations", "various"), don't exclude
      if (!loc || /^\d+\s+location/.test(loc) || loc === 'multiple' || loc === 'various' || loc === 'global' || loc === 'remote') return true;
      return selectedRegions.some(r => {
        if (r === 'US') return loc.includes('new york') || loc.includes('nyc') || loc.includes('san francisco') || loc.includes('boston') || loc.includes('chicago') || loc.includes('los angeles') || loc.includes('washington') || loc.includes('houston') || loc.includes('dallas') || loc.includes('atlanta') || loc.includes('miami') || loc.includes('philadelphia') || loc.includes('tampa') || loc.includes('charlotte') || loc.includes('usa') || loc.includes('united states') || loc.includes('u.s.');
        if (r === 'UK') return loc.includes('london') || loc.includes('uk') || loc.includes('united kingdom') || loc.includes('england') || loc.includes('edinburgh') || loc.includes('manchester') || loc.includes('birmingham') || loc.includes('glasgow') || loc.includes('belfast');
        if (r === 'Hong Kong') return loc.includes('hong kong');
        if (r === 'Europe') return loc.includes('frankfurt') || loc.includes('paris') || loc.includes('amsterdam') || loc.includes('zurich') || loc.includes('dublin') || loc.includes('madrid') || loc.includes('milan') || loc.includes('europe') || loc.includes('germany') || loc.includes('france') || loc.includes('switzerland') || loc.includes('luxembourg') || loc.includes('stockholm') || loc.includes('warsaw');
        return true; // "Other" matches everything else
      });
    })();
    const isPastDeadline = job.deadline && new Date(job.deadline) < new Date();
    const matchesStatus = showClosed ? true : ((!job.status || job.status === 'open') && !isPastDeadline);
    const jobYear = getStartYear(job);
    const matchesSeason = selectedSeason === 'All Years' || !jobYear || jobYear === selectedSeason;
    return matchesSearch && matchesDivision && matchesType && matchesRegion && matchesStatus && matchesSeason;
  });

  return (
    <>
    {selectedApp && <ApplicationDetail application={selectedApp} onClose={() => setSelectedApp(null)} onDelete={(id) => deleteMutation.mutateAsync(id)} onStatusChange={(id, status) => statusMutation.mutate({ id, status })} onNotesChange={(id, notes) => notesMutation.mutate({ id, notes })} />}
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="p-4 md:p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Find Positions</h1>
          <p className="text-muted-foreground mt-1">Live positions tracking · updated daily</p>
        </div>
      </div>

      {/* Tab switcher */}
      <div className="flex gap-1 bg-muted p-1 rounded-xl w-fit">
        <button
          onClick={() => setActiveTab('positions')}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
            activeTab === 'positions'
              ? 'bg-card text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          Positions
        </button>
        <button
          onClick={() => setActiveTab('applications')}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
            activeTab === 'applications'
              ? 'bg-card text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          My Applications{applications.length > 0 ? ` (${applications.length})` : ''}
        </button>
      </div>

      {activeTab === 'positions' ? (
        <div className="space-y-6">
      {!profile?.profile_complete && (
        <div className="bg-accent/10 border border-accent/30 rounded-xl p-4 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-accent-foreground flex-shrink-0 mt-0.5" />
          <p className="text-sm text-accent-foreground">
            Complete your profile first to get personalized job recommendations.
          </p>
        </div>
      )}

      <JobFilters
        selectedTypes={selectedTypes}
        onTypesChange={setSelectedTypes}
        selectedRegions={selectedRegions}
        onRegionsChange={setSelectedRegions}
        selectedSeason={selectedSeason}
        onSeasonChange={setSelectedSeason}
      />
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="Search by title or company..."
            className="pl-10 rounded-xl"
          />
        </div>
        <Select value={divisionFilter} onValueChange={setDivisionFilter}>
          <SelectTrigger className="w-full sm:w-56 rounded-xl">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {DIVISIONS.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
          </SelectContent>
        </Select>
        <div className="flex items-center gap-2 px-3 py-2 bg-card border border-border rounded-xl whitespace-nowrap">
          <Switch id="show-closed" checked={showClosed} onCheckedChange={setShowClosed} />
          <label htmlFor="show-closed" className="text-sm text-muted-foreground cursor-pointer select-none">Show closed</label>
        </div>
      </div>

      <div className="flex justify-start -mt-2">
        <button
          onClick={() => setAllExpanded(prev => !prev)}
          className="text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          {allExpanded ? 'Collapse all categories' : 'Expand all categories'}
        </button>
      </div>

      {jobsLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      ) : filteredJobs.length === 0 ? (
        <div className="bg-card rounded-2xl border border-border p-12 text-center">
          <Search className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-muted-foreground">
            {jobs.length === 0 
              ? 'No jobs yet. Click "Refresh Now" to load opportunities from the-trackr.com.'
              : 'No jobs match your search or position type preferences.'}
          </p>
        </div>
      ) : (() => {
        const grouped = {};
        filteredJobs.forEach(job => {
          const cat = getCompanyCategory(job.company, job.division);
          if (!grouped[cat]) grouped[cat] = [];
          grouped[cat].push(job);
        });
        const orderedCategories = FIRM_CATEGORIES.filter(c => grouped[c]?.length > 0);
        return (
          <div className="space-y-8">
            {orderedCategories.map(cat => (
              <JobCategorySection
                key={cat}
                category={cat}
                jobs={grouped[cat]}
                onApply={applyMutation.mutate}
                applyingJobId={applyingJobId}
                appliedJobIds={appliedJobIds}
                isExpanded={allExpanded}
              />
            ))}
          </div>
        );
      })()}
        </div>
      ) : (
        /* Applications tab */
        <div className="space-y-6">
          <p className="text-muted-foreground text-sm">Our auto-fill gets smarter with every application you submit — the more you apply, the better it understands your preferences</p>
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                value={appSearch}
                onChange={e => setAppSearch(e.target.value)}
                placeholder="Search applications..."
                className="pl-10 rounded-xl"
              />
            </div>
            <Select value={appStatusFilter} onValueChange={setAppStatusFilter}>
              <SelectTrigger className="w-full sm:w-48 rounded-xl">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {APP_STATUSES.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {applications.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {APP_STATUSES.filter(s => s.value !== 'all').map(s => {
                const count = applications.filter(a => a.status === s.value).length;
                if (count === 0) return null;
                return (
                  <button
                    key={s.value}
                    onClick={() => setAppStatusFilter(appStatusFilter === s.value ? 'all' : s.value)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all border ${
                      appStatusFilter === s.value
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-card text-muted-foreground border-border hover:border-primary/50'
                    }`}
                  >
                    {s.label} ({count})
                  </button>
                );
              })}
            </div>
          )}

          {appsLoading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : filteredApps.length === 0 ? (
            <div className="bg-card rounded-2xl border border-border p-12 text-center">
              <FileText className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
              <p className="text-muted-foreground">
                {applications.length === 0 ? "You haven't applied to any jobs yet." : "No applications match your filters."}
              </p>
            </div>
          ) : (
            <div className="grid gap-3">
              <AnimatePresence>
                {filteredApps.map((app, i) => (
                  <motion.div
                    key={app.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.03 }}
                  >
                    <div className="cursor-pointer" onClick={() => setSelectedApp(app)}>
                      <ApplicationCard application={app} />
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </div>
      )}
    </motion.div>
    </>
  );
}