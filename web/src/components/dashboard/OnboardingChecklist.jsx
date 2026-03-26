import { Link } from 'react-router-dom';
import { CheckCircle2, Circle, User, Key, Chrome, ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';

const steps = [
  {
    id: 'profile',
    title: 'Complete Your Profile',
    description: 'Add your education, skills, and experience so we can auto-fill applications.',
    icon: User,
    link: '/profile',
    linkLabel: 'Go to Profile',
  },
  {
    id: 'apikey',
    title: 'Generate Your API Key',
    description: 'Create a permanent API key on the Profile page for the Chrome extension.',
    icon: Key,
    link: '/profile',
    linkLabel: 'Generate Key',
  },
  {
    id: 'extension',
    title: 'Install Chrome Extension',
    description: 'Add the FinApply extension from the Chrome Web Store and paste your API key.',
    icon: Chrome,
    linkLabel: 'Learn More',
  },
];

export default function OnboardingChecklist({ profile, apiKey }) {
  const completedSteps = {
    profile: !!profile?.profile_complete,
    apikey: !!apiKey,
    extension: false, // we can't detect this
  };

  const completedCount = Object.values(completedSteps).filter(Boolean).length;
  const allDone = completedCount === steps.length;

  if (allDone) return null;

  return (
    <div className="bg-card rounded-2xl border border-border overflow-hidden">
      <div className="px-6 py-5 border-b border-border">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-foreground">Getting Started</h3>
          <span className="text-sm text-muted-foreground">{completedCount}/{steps.length} complete</span>
        </div>
        <div className="mt-3 h-2 bg-muted rounded-full overflow-hidden">
          <div
            className="h-full bg-primary rounded-full transition-all duration-500"
            style={{ width: `${(completedCount / steps.length) * 100}%` }}
          />
        </div>
      </div>

      <div className="divide-y divide-border">
        {steps.map((step) => {
          const done = completedSteps[step.id];
          const Icon = step.icon;
          return (
            <div key={step.id} className={cn("px-6 py-4 flex items-start gap-4", done && "opacity-60")}>
              <div className="mt-0.5">
                {done ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                ) : (
                  <Circle className="w-5 h-5 text-muted-foreground" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className={cn("font-medium text-foreground", done && "line-through")}>{step.title}</p>
                <p className="text-sm text-muted-foreground mt-0.5">{step.description}</p>
              </div>
              {!done && step.link && (
                <Link
                  to={step.link}
                  className="flex items-center gap-1 text-sm font-medium text-primary hover:text-primary/80 transition-colors whitespace-nowrap flex-shrink-0"
                >
                  {step.linkLabel} <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}