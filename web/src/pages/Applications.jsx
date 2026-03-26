import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Search, FileText, Loader2 } from 'lucide-react';
import ApplicationCard from '@/components/applications/ApplicationCard';
import ApplicationDetail from '@/components/applications/ApplicationDetail';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';

const STATUSES = [
  { value: 'all', label: 'All Status' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'under_review', label: 'Under Review' },
  { value: 'interview', label: 'Interview' },
  { value: 'offer', label: 'Offer' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'withdrawn', label: 'Withdrawn' },
];

export default function Applications() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedApp, setSelectedApp] = useState(null);
  const queryClient = useQueryClient();

  const { data: applications = [], isLoading } = useQuery({
    queryKey: ['applications'],
    queryFn: async () => {
      const me = await base44.auth.me();
      // Fetch both user-created apps and extension-created apps (via user_email)
      const [ownApps, extensionApps] = await Promise.all([
        base44.entities.Application.list('-created_date', 200),
        base44.entities.Application.filter({ user_email: me.email }, '-created_date', 200),
      ]);
      // Merge and deduplicate by id
      const map = new Map();
      for (const app of [...ownApps, ...extensionApps]) {
        if (!map.has(app.id)) map.set(app.id, app);
      }
      // Sort by created_date descending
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

  const filtered = applications.filter(app => {
    const matchesSearch = !search ||
      app.job_title?.toLowerCase().includes(search.toLowerCase()) ||
      app.company?.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'all' || app.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <>
    {selectedApp && <ApplicationDetail application={selectedApp} onClose={() => setSelectedApp(null)} onDelete={(id) => deleteMutation.mutateAsync(id)} onStatusChange={(id, status) => statusMutation.mutate({ id, status })} onNotesChange={(id, notes) => notesMutation.mutate({ id, notes })} />}
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="p-4 md:p-8 max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">My Applications</h1>
        <p className="text-muted-foreground mt-1">Our auto-fill gets smarter with every application you submit — the more you apply, the better it understands your preferences</p>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search applications..."
            className="pl-10 rounded-xl"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-48 rounded-xl">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUSES.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Status summary */}
      {applications.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {STATUSES.filter(s => s.value !== 'all').map(s => {
            const count = applications.filter(a => a.status === s.value).length;
            if (count === 0) return null;
            return (
              <button
                key={s.value}
                onClick={() => setStatusFilter(statusFilter === s.value ? 'all' : s.value)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all border ${
                  statusFilter === s.value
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

      {/* List */}
      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-card rounded-2xl border border-border p-12 text-center">
          <FileText className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-muted-foreground">
            {applications.length === 0 ? "You haven't applied to any jobs yet." : "No applications match your filters."}
          </p>
        </div>
      ) : (
        <div className="grid gap-3">
          <AnimatePresence>
            {filtered.map((app, i) => (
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
    </motion.div>
    </>
  );
}