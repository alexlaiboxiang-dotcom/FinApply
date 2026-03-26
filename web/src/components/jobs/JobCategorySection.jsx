import { useState, useEffect } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import JobCard from './JobCard';

export default function JobCategorySection({ category, jobs, onApply, applyingJobId, appliedJobIds, isExpanded }) {
  const [collapsed, setCollapsed] = useState(!isExpanded);

  useEffect(() => {
    setCollapsed(!isExpanded);
  }, [isExpanded]);

  return (
    <div className="space-y-3">
      <button
        onClick={() => setCollapsed(c => !c)}
        className="flex items-center gap-2 w-full text-left group"
      >
        <span className="text-xs font-semibold tracking-widest uppercase text-muted-foreground group-hover:text-foreground transition-colors">
          {category}
        </span>
        <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">{jobs.length}</span>
        <div className="flex-1 h-px bg-border ml-1" />
        {collapsed
          ? <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
          : <ChevronDown className="w-4 h-4 text-muted-foreground flex-shrink-0" />
        }
      </button>

      {!collapsed && (
        <div className="grid gap-4">
          {jobs.map(job => (
            <JobCard
              key={job.id}
              job={job}
              onApply={onApply}
              isApplying={applyingJobId === job.id}
              isApplied={appliedJobIds.includes(job.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}