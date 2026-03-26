import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Badge } from '@/components/ui/badge';
import { ExternalLink, MapPin, Calendar, Briefcase } from 'lucide-react';
import { format } from 'date-fns';

export default function TrackedJobList({ companyFilter }) {
  const { data: jobs = [], isLoading } = useQuery({
    queryKey: ['trackedJobs', companyFilter],
    queryFn: async () => {
      if (companyFilter && companyFilter !== 'all') {
        return base44.entities.TrackedJob.filter({ company_id: companyFilter }, '-created_date', 200);
      }
      return base44.entities.TrackedJob.list('-created_date', 200);
    },
  });

  const activeJobs = jobs.filter(j => j.still_active !== false);
  const inactiveJobs = jobs.filter(j => j.still_active === false);

  if (isLoading) {
    return <div className="text-sm text-muted-foreground text-center py-8">Loading jobs...</div>;
  }

  if (jobs.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <Briefcase className="w-10 h-10 mx-auto mb-3 opacity-50" />
        <p>No jobs found yet. Run a test scrape on a company to get started.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {activeJobs.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-medium text-muted-foreground">{activeJobs.length} Active Listings</h3>
          <div className="space-y-2">
            {activeJobs.map(job => (
              <JobRow key={job.id} job={job} />
            ))}
          </div>
        </div>
      )}
      {inactiveJobs.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-medium text-muted-foreground opacity-60">{inactiveJobs.length} No Longer Active</h3>
          <div className="space-y-2 opacity-50">
            {inactiveJobs.map(job => (
              <JobRow key={job.id} job={job} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function JobRow({ job }) {
  return (
    <div className="bg-card border border-border rounded-lg p-4 flex items-start justify-between gap-3">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <h4 className="font-medium text-sm text-foreground">{job.title}</h4>
          {job.type && job.type !== 'Other' && (
            <Badge variant="secondary" className="text-[10px]">{job.type}</Badge>
          )}
        </div>
        <p className="text-xs text-muted-foreground mt-0.5">{job.company}</p>
        <div className="flex items-center gap-3 mt-1.5 flex-wrap">
          {job.division && (
            <span className="text-xs text-muted-foreground">{job.division}</span>
          )}
          {job.location && (
            <span className="text-xs text-muted-foreground flex items-center gap-1">
              <MapPin className="w-3 h-3" />{job.location}
            </span>
          )}
          {job.start_year && (
            <span className="text-xs text-muted-foreground flex items-center gap-1">
              <Calendar className="w-3 h-3" />{job.start_year}
            </span>
          )}
          {job.first_seen && (
            <span className="text-xs text-muted-foreground">
              Found: {format(new Date(job.first_seen), 'MMM d')}
            </span>
          )}
        </div>
        {job.description && (
          <p className="text-xs text-muted-foreground mt-1.5 line-clamp-2">{job.description}</p>
        )}
      </div>
      {job.apply_url && (
        <a
          href={job.apply_url}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:text-primary/80 bg-primary/10 px-3 py-1.5 rounded-lg"
        >
          Apply <ExternalLink className="w-3 h-3" />
        </a>
      )}
    </div>
  );
}