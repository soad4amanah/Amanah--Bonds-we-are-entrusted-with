import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Check, Feather } from 'lucide-react';
import { NOTES_KEY } from '@/lib/people';
import { AMANAH_DATA_IMPORTED_EVENT } from '@/lib/backup';

function readNotes(): { text: string; error: string | null } {
  try {
    return { text: localStorage.getItem(NOTES_KEY) ?? '', error: null };
  } catch (e) {
    return { text: '', error: String(e) };
  }
}

export default function NotesPage() {
  const initial = useRef(readNotes());
  const [text, setText] = useState(initial.current.text);
  const [status, setStatus] = useState<'saved' | 'saving' | 'error'>(initial.current.error ? 'error' : 'saved');
  const [error, setError] = useState<string | null>(initial.current.error);
  const timer = useRef<number | undefined>(undefined);
  const dirty = useRef(false);

  useEffect(() => {
    if (!dirty.current) return;
    setStatus('saving');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      try {
        localStorage.setItem(NOTES_KEY, text);
        setStatus('saved');
        setError(null);
      } catch (e) {
        setStatus('error');
        setError(e instanceof Error ? e.message : String(e));
      }
    }, 450);
    return () => window.clearTimeout(timer.current);
  }, [text]);

  useEffect(() => {
    const onImported = () => {
      window.clearTimeout(timer.current);
      dirty.current = false;
      const fresh = readNotes();
      setText(fresh.text);
      setError(fresh.error);
      setStatus(fresh.error ? 'error' : 'saved');
    };
    window.addEventListener(AMANAH_DATA_IMPORTED_EVENT, onImported);
    return () => window.removeEventListener(AMANAH_DATA_IMPORTED_EVENT, onImported);
  }, []);

  const words = text.trim() ? text.trim().split(/\s+/).length : 0;

  return (
    <div className="rise mt-6 max-w-3xl mx-auto">
      <div className="flex items-end justify-between gap-4 mb-4">
        <div>
          <h2 className="font-display text-3xl flex items-center gap-2"><Feather className="h-6 w-6 text-accent" aria-hidden /> Kickoff Notes</h2>
          <p className="text-sm text-muted-foreground mt-1">A private scratchpad. Intentions, names to add, things you don't want to forget.</p>
        </div>
        <span aria-live="polite" data-testid="status-notes" className="shrink-0 flex items-center gap-1.5 text-xs text-muted-foreground">
          {status === 'saved' && <><Check className="h-3.5 w-3.5 text-primary" aria-hidden /> Saved on this device</>}
          {status === 'saving' && 'Saving…'}
          {status === 'error' && <span className="text-destructive">Not saved</span>}
        </span>
      </div>
      {error && (
        <div role="alert" data-testid="status-notes-error" className="mb-4 rounded-2xl border border-destructive/40 bg-destructive/5 p-4 flex gap-3 text-sm">
          <AlertTriangle className="h-5 w-5 text-destructive shrink-0" aria-hidden />
          Couldn't save to browser storage ({error}). Copy your text somewhere safe before leaving.
        </div>
      )}
      <label htmlFor="kickoff" className="sr-only">Kickoff notes</label>
      <textarea
        id="kickoff"
        data-testid="input-kickoff-notes"
        value={text}
        onChange={(e) => { dirty.current = true; setText(e.target.value); }}
        placeholder="This Ramadan, I want to…"
        className="w-full min-h-[55dvh] rounded-2xl border border-card-border bg-card p-6 sm:p-8 font-display text-lg leading-8 focus:outline-none focus:ring-2 focus:ring-ring/30 resize-y bg-[linear-gradient(transparent_31px,hsl(34_24%_88%)_32px)] bg-[length:100%_32px] bg-local"
      />
      <p className="text-xs text-muted-foreground mt-2 text-right tabular-nums">{words} words</p>
    </div>
  );
}
