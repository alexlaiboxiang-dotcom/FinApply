import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Copy, Check, Chrome, Eye, EyeOff, RefreshCw, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { base44 } from '@/api/base44Client';

export default function ExtensionTokenCard({ apiKey, onKeyGenerated }) {
  const [copied, setCopied] = useState(false);
  const [visible, setVisible] = useState(false);
  const [generating, setGenerating] = useState(false);

  const handleGenerate = async () => {
    setGenerating(true);
    const res = await base44.functions.invoke('generateApiKey', {});
    const newKey = res.data.api_key;
    onKeyGenerated(newKey);
    setGenerating(false);
    toast.success('New API key generated!');
  };

  const handleCopy = () => {
    if (!apiKey) {
      toast.error('Generate an API key first.');
      return;
    }
    navigator.clipboard.writeText(apiKey);
    setCopied(true);
    toast.success('API key copied! Paste it into the Chrome extension.');
    setTimeout(() => setCopied(false), 3000);
  };

  return (
    <div className="bg-card rounded-2xl border border-border p-6 md:p-8">
      <div className="flex items-start gap-4">
        <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
          <Chrome className="w-5 h-5 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-lg font-semibold text-foreground">Chrome Extension</h3>
          <p className="text-sm text-muted-foreground mt-1">
            Generate a permanent API key and paste it into the FinApply Chrome extension. This key won't expire when you log out.
          </p>

          <div className="mt-4 flex flex-col sm:flex-row gap-3">
            <div className="flex-1 min-w-0 bg-muted rounded-lg px-4 py-2.5 font-mono text-sm text-muted-foreground overflow-hidden flex items-center">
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

          <p className="text-xs text-muted-foreground mt-3">
            {apiKey 
              ? 'This key is permanent and tied to your account. Regenerating will invalidate the old key.' 
              : 'Click "Generate Key" to create your permanent API key.'}
          </p>
        </div>
      </div>
    </div>
  );
}