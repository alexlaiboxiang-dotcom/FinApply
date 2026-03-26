import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Plus, MessageSquare } from 'lucide-react';
import { format } from 'date-fns';

export default function ActivityNotes({ notes, onAddNote }) {
  const [showInput, setShowInput] = useState(false);
  const [newNote, setNewNote] = useState('');
  const [saving, setSaving] = useState(false);

  // notes is a JSON string array of { text, date }
  let parsedNotes = [];
  if (notes) {
    try {
      parsedNotes = JSON.parse(notes);
    } catch {
      // Legacy single-string notes
      parsedNotes = [{ text: notes, date: null }];
    }
  }

  const handleAdd = async () => {
    if (!newNote.trim()) return;
    setSaving(true);
    const updated = [
      { text: newNote.trim(), date: new Date().toISOString() },
      ...parsedNotes,
    ];
    await onAddNote(JSON.stringify(updated));
    setNewNote('');
    setShowInput(false);
    setSaving(false);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-primary" />
          <h3 className="font-semibold text-foreground">Activity Log</h3>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setShowInput(!showInput)}
          className="gap-1.5 text-primary"
        >
          <Plus className="w-4 h-4" />
          Add Note
        </Button>
      </div>

      {showInput && (
        <div className="space-y-2">
          <Textarea
            value={newNote}
            onChange={e => setNewNote(e.target.value)}
            placeholder="e.g., Phone screen with recruiter went well..."
            className="rounded-xl text-sm"
            rows={3}
          />
          <div className="flex gap-2">
            <Button size="sm" onClick={handleAdd} disabled={saving || !newNote.trim()} className="rounded-lg">
              {saving ? 'Saving...' : 'Save Note'}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => { setShowInput(false); setNewNote(''); }} className="rounded-lg">
              Cancel
            </Button>
          </div>
        </div>
      )}

      {parsedNotes.length === 0 && !showInput && (
        <p className="text-sm text-muted-foreground bg-muted/50 rounded-xl p-4">No notes yet. Add one to keep track of your progress.</p>
      )}

      {parsedNotes.length > 0 && (
        <div className="space-y-2">
          {parsedNotes.map((note, i) => (
            <div key={i} className="bg-muted/50 rounded-xl p-3 border border-border">
              <p className="text-sm text-foreground leading-relaxed">{note.text || note}</p>
              {note.date && (
                <p className="text-xs text-muted-foreground mt-1.5">
                  {format(new Date(note.date), 'MMM d, yyyy · h:mm a')}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}