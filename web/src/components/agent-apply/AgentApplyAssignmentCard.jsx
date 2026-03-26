import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Search, MapPin, Briefcase, Sparkles } from 'lucide-react';

const normalize = (value) => (value || '').toLowerCase().trim();

export default function AgentApplyAssignmentCard({ jobs, applications, tasks, onAssign, isAssigning }) {
  const [search, setSearch] = useState('');

  const assignedKeys = useMemo(() => new Set(tasks.map(task => `${normalize(task.company)}|${normalize(task.job_title)}`)), [tasks]);
  const appliedKeys = useMemo(() => new Set(applications.map(app => `${normalize(app.company)}|${normalize(app.job_title)}`)), [applications]);

  const visibleJobs = useMemo(() => jobs
    .filter(job => job.status !== 'closed' && job.apply_url)
    .filter(job => {
      const key = `${normalize(job.company)}|${normalize(job.title)}`;
      return !assignedKeys.has(key) && !appliedKeys.has(key);
    })
    .filter(job => {
      const haystack = `${job.title} ${job.company} ${job.location} ${job.division}`.toLowerCase();
      return !search || haystack.includes(search.toLowerCase());
    })
    .slice(0, 8), [jobs, assignedKeys, appliedKeys, search]);

  return (
    <div className="bg-card rounded-2xl border border-border p-6 space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-foreground">Assign Jobs to the Agent</h2>
        <p className="text-sm text-muted-foreground mt-1">Pick exactly which positions the agent is allowed to work on.</p>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search open jobs..."
          className="pl-10 rounded-xl"
        />
      </div>

      <div className="space-y-3">
        {visibleJobs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            No assignable jobs match your search.
          </div>
        ) : visibleJobs.map(job => (
          <div key={job.id} className="rounded-xl border border-border p-4 flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="font-medium text-foreground line-clamp-2">{job.title}</p>
              <p className="text-sm text-muted-foreground mt-1">{job.company}</p>
              <div className="flex flex-wrap gap-2 mt-3">
                {job.location && (
                  <Badge variant="secondary" className="gap-1">
                    <MapPin className="w-3 h-3" />{job.location}
                  </Badge>
                )}
                {job.type && (
                  <Badge variant="secondary" className="gap-1">
                    <Briefcase className="w-3 h-3" />{job.type}
                  </Badge>
                )}
              </div>
            </div>
            <Button onClick={() => onAssign(job)} disabled={isAssigning} className="rounded-xl shrink-0">
              <Sparkles className="w-4 h-4 mr-2" />Assign
            </Button>
          </div>
        ))}
      </div>
    </div>
  )
}