import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { MapPin, Clock, Loader2 } from 'lucide-react';
import CompanyLogo from './CompanyLogo';
import { format } from 'date-fns';
import { useNavigate } from 'react-router-dom';

export default function JobCard({ job, onApply, isApplying, isApplied }) {
  const navigate = useNavigate();
  return (
    <div
      className="bg-card rounded-2xl border border-border p-4 hover:shadow-lg transition-all duration-300 group cursor-pointer"
      onClick={() => navigate(`/jobs/${job.id}`)}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-4 min-w-0">
          <CompanyLogo company={job.company} size="md" />
          <div className="min-w-0">
            <h3 className="font-semibold text-foreground text-lg leading-tight">
              {job.title}
              {(job.status === 'closed' || (job.deadline && new Date(job.deadline) < new Date())) && (
                <span className="ml-2 text-sm font-semibold text-destructive">Closed</span>
              )}
            </h3>
            <p className="text-muted-foreground mt-0.5">{job.company}</p>
          </div>
        </div>

      </div>

      <div className="flex flex-wrap gap-2 mt-4">
        <Badge variant="secondary" className="rounded-full font-normal">
          {job.division}
        </Badge>
        <Badge variant="outline" className="rounded-full font-normal">
          {job.type || 'Full-Time'}
        </Badge>
        {job.location && (
          <Badge variant="outline" className="rounded-full font-normal flex items-center gap-1">
            <MapPin className="w-3 h-3" />
            {job.location}
          </Badge>
        )}
        {(() => {
          const year = job.start_year || job.title?.match(/\b(202[4-9]|203[0-9])\b/)?.[1];
          return year ? (
            <Badge variant="outline" className="rounded-full font-normal text-muted-foreground">
              Starts {year}
            </Badge>
          ) : null;
        })()}
      </div>

      <div className="flex items-center justify-between mt-4 pt-4 border-t border-border">
        <div className="flex items-center gap-4 text-sm text-muted-foreground">
          {job.salary_range && <span>{job.salary_range}</span>}
          {job.created_date && !isNaN(new Date(job.created_date).getTime()) && (
            <span className="flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              Posted {format(new Date(job.created_date), 'MMM d, yyyy')}
            </span>
          )}
          {job.deadline && !isNaN(new Date(job.deadline).getTime()) && (
            <span className="flex items-center gap-1 text-destructive/70">
              Closes {format(new Date(job.deadline), 'MMM d, yyyy')}
            </span>
          )}
        </div>
        <Button
          onClick={(e) => {
            e.stopPropagation();
            if (isApplied && job.apply_url) {
              window.open(job.apply_url, '_blank');
            } else if (!isApplied) {
              onApply(job);
            }
          }}
          disabled={isApplying}
          className={isApplied ? "bg-muted text-muted-foreground" : ""}
          size="sm"
        >
          {isApplying ? (
            <>
              <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
              Applying...
            </>
          ) : isApplied ? (
            'Applied'
          ) : (
            'Apply Now'
          )}
        </Button>
      </div>
    </div>
  );
}