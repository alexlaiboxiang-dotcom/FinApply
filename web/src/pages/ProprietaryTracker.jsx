import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Radar } from 'lucide-react';
import { motion } from 'framer-motion';
import TrackedCompanyCard from '@/components/tracker/TrackedCompanyCard';
import TrackedJobList from '@/components/tracker/TrackedJobList';
import AddTrackedCompanyDialog from '@/components/tracker/AddTrackedCompanyDialog';

export default function ProprietaryTracker() {
  const [showAdd, setShowAdd] = useState(false);
  const [activeTab, setActiveTab] = useState('companies');
  const [companyFilter, setCompanyFilter] = useState('all');
  const queryClient = useQueryClient();

  const { data: companies = [], isLoading } = useQuery({
    queryKey: ['trackedCompanies'],
    queryFn: () => base44.entities.TrackedCompany.list('-created_date', 100),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['trackedCompanies'] });
    queryClient.invalidateQueries({ queryKey: ['trackedJobs'] });
  };

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="p-4 md:p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Radar className="w-6 h-6 text-primary" />
            Proprietary Tracker
          </h1>
          <p className="text-muted-foreground mt-1">
            Scrapes company career pages daily for exact job listings with direct apply links.
          </p>
        </div>
        <Button onClick={() => setShowAdd(true)} className="gap-1.5">
          <Plus className="w-4 h-4" />Add Company
        </Button>
      </div>

      {/* Tab switcher */}
      <div className="flex gap-1 bg-muted p-1 rounded-xl w-fit">
        <button
          onClick={() => setActiveTab('companies')}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
            activeTab === 'companies'
              ? 'bg-card text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          Companies ({companies.length})
        </button>
        <button
          onClick={() => setActiveTab('jobs')}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
            activeTab === 'jobs'
              ? 'bg-card text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          Scraped Jobs
        </button>
      </div>

      {activeTab === 'companies' ? (
        <div className="space-y-4">
          {isLoading ? (
            <p className="text-muted-foreground text-center py-12">Loading...</p>
          ) : companies.length === 0 ? (
            <div className="bg-card border border-border rounded-2xl p-12 text-center">
              <Radar className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
              <p className="text-muted-foreground">No companies tracked yet. Add your first company to get started.</p>
              <Button onClick={() => setShowAdd(true)} className="mt-4" variant="outline">
                Add Company
              </Button>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              {companies.map(c => (
                <TrackedCompanyCard
                  key={c.id}
                  company={c}
                  onScrapeComplete={refresh}
                  onDelete={refresh}
                />
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <Select value={companyFilter} onValueChange={setCompanyFilter}>
            <SelectTrigger className="w-full sm:w-64 rounded-xl">
              <SelectValue placeholder="All Companies" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Companies</SelectItem>
              {companies.map(c => (
                <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <TrackedJobList companyFilter={companyFilter} />
        </div>
      )}

      <AddTrackedCompanyDialog open={showAdd} onOpenChange={setShowAdd} onAdded={refresh} />
    </motion.div>
  );
}