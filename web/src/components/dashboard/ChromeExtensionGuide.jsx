import { useState } from 'react';
import { Chrome, Copy, Check, Eye, EyeOff, RefreshCw, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { base44 } from '@/api/base44Client';
import { toast } from 'sonner';
import { useQuery } from '@tanstack/react-query';

export default function ChromeExtensionGuide() {
  const [localApiKey, setLocalApiKey] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [visible, setVisible] = useState(false);

  const { data: currentUser } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => base44.auth.me(),
  });

  const apiKey = localApiKey ?? currentUser?.extension_api_key ?? '';

  const handleGenerate = async () => {
    setGenerating(true);
    const res = await base44.functions.invoke('generateApiKey', {});
    setLocalApiKey(res.data.api_key);
    setGenerating(false);
    toast.success('New API key generated!');
  };

  const handleCopy = () => {
    if (!apiKey) return;
    navigator.clipboard.writeText(apiKey);
    setCopied(true);
    toast.success('API key copied! Paste it into the Chrome extension.');
    setTimeout(() => setCopied(false), 3000);
  };

  const steps = [
    { number: '1', title: 'Install the Extension', description: 'Add the FinApply Auto-Fill extension from the Chrome Web Store.' },
    { number: '2', title: 'Generate Your API Key', description: 'Click the button below to create a permanent key.' },
    { number: '3', title: 'Connect the Extension', description: 'Open the extension popup and paste your API key to connect.' },
  ];

  return (
    <div className="bg-card rounded-2xl border border-border overflow-hidden">
      <div className="bg-gradient-to-r from-primary/5 to-accent/5 border-b border-border px-6 py-5 flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
          <Chrome className="w-5 h-5 text-primary" />
        </div>
        <div>
          <h3 className="text-lg font-semibold text-foreground">Connect Chrome Extension</h3>
          <p className="text-sm text-muted-foreground">Auto-fill job applications with one click</p>
        </div>
      </div>

      <div className="p-6 space-y-6">
        <div className="grid sm:grid-cols-3 gap-4">
          {steps.map((step, i) => (
            <div key={i} className="flex gap-3">
              <div className="w-7 h-7 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-bold flex-shrink-0">
                {step.number}
              </div>
              <div className="min-w-0">
                <p className="font-medium text-foreground text-sm">{step.title}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{step.description}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="bg-muted/50 rounded-xl p-4 space-y-3">
          <p className="text-sm font-medium text-foreground">Your API Key</p>
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1 min-w-0 bg-background rounded-lg px-4 py-2.5 font-mono text-sm text-muted-foreground overflow-hidden flex items-center border border-border">
              <span className="truncate">
                {!apiKey ? 'No API key generated yet' : visible ? apiKey : '••••••••••••••••••••••••••••••••'}
              </span>
            </div>
            <div className="flex gap-2 flex-shrink-0">
              {apiKey && (
                <Button variant="outline" size="sm" onClick={() => setVisible(v => !v)} className="rounded-lg">
                  {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </Button>
              )}
              {apiKey && (
                <Button onClick={handleCopy} size="sm" variant="outline" className="rounded-lg gap-2">
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copied ? 'Copied' : 'Copy'}
                </Button>
              )}
              <Button onClick={handleGenerate} size="sm" disabled={generating} className="rounded-lg gap-2">
                {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                {apiKey ? 'Regenerate' : 'Generate Key'}
              </Button>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            {apiKey
              ? 'This key is permanent and tied to your account. Regenerating will invalidate the old key.'
              : 'Click "Generate Key" to create your permanent API key.'}
          </p>
        </div>
      </div>
    </div>
  );
}