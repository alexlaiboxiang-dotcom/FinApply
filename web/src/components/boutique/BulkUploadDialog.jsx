import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Upload, Loader2, FileSpreadsheet, Download } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { toast } from 'sonner';

export default function BulkUploadDialog({ open, onOpenChange, onUploaded }) {
  const [uploading, setUploading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [fileUrl, setFileUrl] = useState(null);
  const [fileName, setFileName] = useState('');
  const [preview, setPreview] = useState(null);

  const reset = () => {
    setUploading(false);
    setImporting(false);
    setFileUrl(null);
    setFileName('');
    setPreview(null);
  };

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setUploading(true);
    const { file_url } = await base44.integrations.Core.UploadFile({ file });
    setFileUrl(file_url);

    // Extract preview
    const result = await base44.integrations.Core.ExtractDataFromUploadedFile({
      file_url,
      json_schema: {
        type: "object",
        properties: {
          companies: {
            type: "array",
            items: {
              type: "object",
              properties: {
                name: { type: "string", description: "Company name" },
                division: { type: "string", description: "Type of finance division (e.g. Investment Banking, Private Equity, Venture Capital, Wealth Management, Hedge Fund, Corporate Advisory, Consulting Services, Restructuring, Real Estate, Investment Management)" },
                location: { type: "string", description: "City/region" },
                website: { type: "string", description: "Company website URL" },
                linkedin_url: { type: "string", description: "Company LinkedIn URL" },
                employee_count: { type: "string", description: "Approximate number of employees" },
                description: { type: "string", description: "Brief description" },
                contact_name: { type: "string", description: "Key contact full name" },
                contact_title: { type: "string", description: "Contact title" },
                contact_email: { type: "string", description: "Contact email address" },
                contact_linkedin: { type: "string", description: "Contact LinkedIn URL" }
              }
            }
          }
        }
      }
    });

    setUploading(false);

    if (result.status === 'success' && result.output?.companies?.length) {
      setPreview(result.output.companies);
    } else {
      toast.error('Could not parse the file. Please check the format.');
      setFileUrl(null);
    }
  };

  const handleImport = async () => {
    if (!preview?.length) return;
    setImporting(true);

    const valid = preview.filter(c => c.name && c.contact_name && c.contact_email);
    if (valid.length === 0) {
      toast.error('No valid companies found. Each needs at least: name, contact_name, contact_email');
      setImporting(false);
      return;
    }

    await base44.entities.BoutiqueCompany.bulkCreate(valid.map(c => ({
      name: c.name,
      division: c.division || 'Investment Banking',
      location: c.location || '',
      website: c.website || '',
      linkedin_url: c.linkedin_url || '',
      employee_count: c.employee_count || '',
      description: c.description || '',
      contact_name: c.contact_name,
      contact_title: c.contact_title || '',
      contact_email: c.contact_email,
      contact_linkedin: c.contact_linkedin || '',
    })));

    toast.success(`Imported ${valid.length} companies`);
    setImporting(false);
    reset();
    onUploaded?.();
    onOpenChange(false);
  };

  const handleClose = () => {
    reset();
    onOpenChange(false);
  };

  const downloadTemplate = () => {
    const csv = 'name,division,location,website,contact_name,contact_title,contact_email,contact_linkedin,employee_count,description\nExample Corp,Investment Banking,New York,https://example.com,John Smith,Managing Director,john@example.com,https://linkedin.com/in/john,10-15,Boutique advisory firm';
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'boutique_companies_template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5" />
            Bulk Upload Companies
          </DialogTitle>
          <DialogDescription>
            Upload a CSV or Excel file with company and contact information
          </DialogDescription>
        </DialogHeader>

        {!preview && (
          <div className="space-y-4">
            <div className="border-2 border-dashed border-border rounded-xl p-8 text-center">
              <Upload className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
              {uploading ? (
                <div className="flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <p className="text-sm text-muted-foreground">Parsing {fileName}...</p>
                </div>
              ) : (
                <>
                  <p className="text-sm font-medium mb-1">Drop your file here or click to browse</p>
                  <p className="text-xs text-muted-foreground mb-3">CSV or Excel (.xlsx) — include columns: name, contact_name, contact_email</p>
                  <label className="cursor-pointer">
                    <Button type="button" variant="outline" size="sm" className="rounded-full" asChild>
                      <span>Choose File</span>
                    </Button>
                    <input type="file" className="hidden" accept=".csv,.xlsx,.xls" onChange={handleFile} />
                  </label>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={downloadTemplate}
              className="flex items-center gap-1.5 text-xs text-primary hover:underline"
            >
              <Download className="w-3.5 h-3.5" />
              Download CSV template
            </button>
          </div>
        )}

        {preview && (
          <div className="space-y-4">
            <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 text-sm text-emerald-700">
              Found {preview.length} companies in {fileName}
            </div>

            <div className="max-h-60 overflow-y-auto space-y-2">
              {preview.slice(0, 20).map((c, i) => (
                <div key={i} className="bg-muted/50 rounded-lg p-3 text-sm">
                  <p className="font-medium">{c.name || 'Unnamed'}</p>
                  <p className="text-xs text-muted-foreground">
                    {c.contact_name} · {c.contact_email} {c.division ? `· ${c.division}` : ''}
                  </p>
                </div>
              ))}
              {preview.length > 20 && (
                <p className="text-xs text-muted-foreground text-center">...and {preview.length - 20} more</p>
              )}
            </div>

            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => { setPreview(null); setFileUrl(null); }}>
                Choose Different File
              </Button>
              <Button onClick={handleImport} disabled={importing} className="gap-1.5">
                {importing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                Import {preview.length} Companies
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}