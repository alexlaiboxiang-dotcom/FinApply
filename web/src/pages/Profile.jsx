import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import ProfileForm from '@/components/profile/ProfileForm';
import { motion } from 'framer-motion';
import { Skeleton } from '@/components/ui/skeleton';

export default function Profile() {
  const queryClient = useQueryClient();

  const { data: profile, isLoading } = useQuery({
    queryKey: ['profile'],
    queryFn: async () => {
      const me = await base44.auth.me();
      const profiles = await base44.entities.StudentProfile.filter({ created_by: me.email });
      return profiles?.[0] || null;
    },
  });

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="p-4 md:p-8 max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-foreground">My Profile</h1>
        <p className="text-muted-foreground mt-1">The information below will help our LLM model auto-fill your job applications.</p>
      </div>

      <div className="bg-card rounded-2xl border border-border p-6 md:p-8">
        {isLoading ? (
          <div className="space-y-6">
            {Array(4).fill(0).map((_, i) => (
              <div key={i} className="space-y-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-10 w-full" />
              </div>
            ))}
          </div>
        ) : (
          <ProfileForm
            profile={profile}
            onSave={() => queryClient.invalidateQueries({ queryKey: ['profile'] })}
          />
        )}
      </div>
    </motion.div>
  );
}