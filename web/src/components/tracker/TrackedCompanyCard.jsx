import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { CheckCircle2, AlertCircle, Clock, Play, Loader2, ExternalLink, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { formatDistanceToNow } from 'date-fns';

const STATUS_CONFIG = {
  pending: { icon: Clock, color: 'text-muted-foreground', label: 'Not tested' },
  verified: { icon: CheckCircle2, color: 'text-emerald-600', label: 'Verified' },
  failed: { icon: AlertCircle, color: 'text-destructive', label: 'Failed' },
};

export default function TrackedCompanyCard({ company, onScrapeComplete, onDelete }) {
  const [scraping, setScraping] = useState(false);
  const [result, setResult] = useState(null);

  const handleScrape = async () => {
    setScraping(true);
    setResult(null);
    try {
      const res = await base44.functions.invoke('scrapeCompanyCareers', { company_id: company.id });
      setResult(res.data);
      toast.success(`Found ${res.data.total_found} jobs for ${company.name}`);
      onScrapeComplete?.();
    } catch (err) {
      const msg = err.response?.data?.error || err.message;
      setResult({ error: msg });
      toast.error(`Scrape failed: ${msg}`);
      onScrapeComplete?.();
    } finally {
      setScraping(false);
    }
  };

  const handleDelete = async () => {
    await base44.entities.TrackedCompany.delete(company.id);
    toast.success('Company removed');
    onDelete?.();
  };

  const cfg = STATUS_CONFIG[company.status] || STATUS_CONFIG.pending;
  const StatusIcon = cfg.icon;

  return (
    <div className="bg-card border border-border rounded-xl p-5 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-semibold text-foreground truncate">{company.name}</h3>
          <a
            href={company.ats_url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-muted-foreground hover:text-primary truncate block mt-0.5"
          >
            {company.ats_url}
          </a>
        </div>
        <Badge variant="secondary" className="shrink-0 gap-1">
          <StatusIcon className={`w-3 h-3 ${cfg.color}`} />
          {cfg.label}
        </Badge>
      </div>

      {company.keywords && (
        <p className="text-xs text-muted-foreground">Keywords: {company.keywords}</p>
      )}



      {company.last_error && company.status === 'failed' && (
        <p className="text-xs text-destructive bg-destructive/10 rounded-lg p-2">{company.last_error}</p>
      )}

      {result && !result.error && (
        <div className="text-xs bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-lg p-3 space-y-1">
          <p className="font-medium text-emerald-700 dark:text-emerald-400">
            Found {result.total_found} jobs ({result.new_jobs} new, {result.updated_jobs} updated)
          </p>
          {result.jobs_preview?.slice(0, 3).map((j, i) => (
            <div key={i} className="flex items-center gap-2 text-muted-foreground">
              <span className="truncate">{j.title}</span>
              {j.apply_url && (
                <a href={j.apply_url} target="_blank" rel="noopener noreferrer" className="shrink-0">
                  <ExternalLink className="w-3 h-3 text-primary" />
                </a>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center gap-2 pt-1">
        <Button size="sm" onClick={handleScrape} disabled={scraping} className="gap-1.5">
          {scraping ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
          {scraping ? 'Scraping...' : 'Test Scrape'}
        </Button>
        <Button size="sm" variant="ghost" className="text-muted-foreground hover:text-destructive" onClick={handleDelete}>
          <Trash2 className="w-3.5 h-3.5" />
        </Button>
      </div>
    </div>
  );
}