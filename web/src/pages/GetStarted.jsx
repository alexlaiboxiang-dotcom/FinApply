import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Link } from 'react-router-dom';
import { 
  User, Key, Chrome, Building2, Search, FileText, Sparkles,
  CheckCircle2, Circle, ArrowRight, Rocket
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import ChromeExtensionGuide from '@/components/dashboard/ChromeExtensionGuide';
import { motion } from 'framer-motion';

const features = [
  {
    icon: User,
    title: 'Build Your Profile',
    description: 'Add your education, experience, and skills. This powers automatic form-filling across all applications.',
    link: '/profile',
    linkLabel: 'Go to Profile',
  },
  {
    icon: Chrome,
    title: 'Chrome Extension',
    description: 'Install our extension and connect it with your API key. It auto-fills job application forms in one click.',
  },
  {
    icon: Search,
    title: 'Discover Positions',
    description: 'Browse curated finance roles matched to your profile — internships, full-time, off-cycle, and more.',
    link: '/jobs',
    linkLabel: 'Browse Jobs',
  },
  {
    icon: Building2,
    title: 'Boutique Outreach',
    description: 'Access 1,800+ boutique finance firms. Generate personalized cold emails and draft them directly in Gmail or Outlook.',
    link: '/boutique',
    linkLabel: 'View Companies',
  },
  {
    icon: FileText,
    title: 'Track Applications',
    description: 'All your applications in one place — monitor statuses, add notes, and never lose track of where you applied.',
    link: '/applications',
    linkLabel: 'My Applications',
  },
  {
    icon: Sparkles,
    title: 'FinApply Agent',
    description: 'Coming soon — an AI agent that autonomously discovers and applies to matching roles on your behalf.',
    link: '/agent',
    linkLabel: 'Learn More',
  },
];

export default function GetStarted() {
  const { data: currentUser } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => base44.auth.me(),
  });

  const { data: profile } = useQuery({
    queryKey: ['profile'],
    queryFn: async () => {
      const me = await base44.auth.me();
      const profiles = await base44.entities.StudentProfile.filter({ created_by: me.email });
      return profiles?.[0] || null;
    },
  });

  const steps = [
    { id: 'profile', label: 'Complete profile', done: !!profile?.profile_complete },
    { id: 'apikey', label: 'Generate API key', done: !!currentUser?.extension_api_key },
    { id: 'extension', label: 'Install Chrome extension', done: !!currentUser?.extension_api_key },
  ];

  const completedCount = steps.filter(s => s.done).length;

  return (
    <div className="p-4 md:p-6 max-w-4xl mx-auto space-y-8">
      {/* Welcome Hero */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-3xl bg-gradient-to-br from-primary to-primary/80 p-8 md:p-12 text-primary-foreground"
      >
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight">
          Welcome to FinApply
        </h1>
        <p className="mt-3 text-primary-foreground/80 max-w-xl text-lg">
          Your all-in-one finance internship application management platform.
        </p>
        <div className="mt-6 grid sm:grid-cols-3 gap-4">
          <Link to="/jobs" className="bg-white/15 backdrop-blur rounded-xl p-4 hover:bg-white/25 transition-colors block">
            <Search className="w-5 h-5 mb-2" />
            <h3 className="font-semibold text-sm">Track Openings</h3>
            <p className="text-xs text-primary-foreground/70 mt-1">Curated finance roles updated regularly — internships, full-time, off-cycle, and more.</p>
          </Link>
          <button onClick={() => document.getElementById('setup-progress')?.scrollIntoView({ behavior: 'smooth' })} className="bg-white/15 backdrop-blur rounded-xl p-4 hover:bg-white/25 transition-colors text-left">
            <FileText className="w-5 h-5 mb-2" />
            <h3 className="font-semibold text-sm">Auto-Fill Applications</h3>
            <p className="text-xs text-primary-foreground/70 mt-1">Chrome extension fills out application forms in one click using your profile data.</p>
          </button>
          <Link to="/boutique" className="bg-white/15 backdrop-blur rounded-xl p-4 hover:bg-white/25 transition-colors block">
            <Building2 className="w-5 h-5 mb-2" />
            <h3 className="font-semibold text-sm">Cold-Email Boutiques</h3>
            <p className="text-xs text-primary-foreground/70 mt-1">AI-crafted outreach to decision makers at boutique firms — drafted straight into your inbox.</p>
          </Link>
        </div>
      </motion.div>

      {/* Progress tracker */}
      <motion.div
        id="setup-progress"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="bg-card rounded-2xl border border-border p-6 scroll-mt-6"
      >
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold text-foreground">Setup Progress</h2>
          <span className="text-sm text-muted-foreground">{completedCount}/{steps.length} complete</span>
        </div>
        <div className="h-2 bg-muted rounded-full overflow-hidden mb-5">
          <div
            className="h-full bg-primary rounded-full transition-all duration-500"
            style={{ width: `${(completedCount / steps.length) * 100}%` }}
          />
        </div>
        <div className="space-y-3">
          {steps.map((step) => (
            <div key={step.id} className={cn("flex items-center gap-3", step.done && "opacity-60")}>
              {step.done ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
              ) : (
                <Circle className="w-5 h-5 text-muted-foreground shrink-0" />
              )}
              <span className={cn("text-sm font-medium", step.done && "line-through text-muted-foreground")}>
                {step.label}
              </span>
            </div>
          ))}
        </div>
      </motion.div>

      {/* Chrome Extension Setup */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
        <ChromeExtensionGuide />
      </motion.div>

      {/* Feature Cards */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
        <h2 className="text-xl font-semibold text-foreground mb-4">What You Can Do</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          {features.map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="bg-card rounded-2xl border border-border p-5 flex flex-col gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                  <Icon className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold text-foreground">{f.title}</h3>
                  <p className="text-sm text-muted-foreground mt-1">{f.description}</p>
                </div>
                {f.link && (
                  <Link
                    to={f.link}
                    className="text-sm font-medium text-primary hover:text-primary/80 flex items-center gap-1 mt-auto"
                  >
                    {f.linkLabel} <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                )}
              </div>
            );
          })}
        </div>
      </motion.div>

      {/* CTA */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25 }}
        className="text-center py-6"
      >
        <Button asChild size="lg" className="rounded-full">
          <Link to="/">
            Go to Dashboard <ArrowRight className="w-4 h-4 ml-2" />
          </Link>
        </Button>
      </motion.div>
    </div>
  );
}