import { useState } from 'react';
import { Check, Clock, Mail, MapPin, Pencil, Phone, Repeat, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { daysUntil, isDue, isSoon, lastContactLabel, rhythmLabel, type Person } from '@/lib/people';

const BRANCH_TINT: Record<string, string> = {
  'Immediate Family': 'hsl(22 62% 58%)',
  'Extended Family': 'hsl(340 26% 56%)',
  'Close Friends': 'hsl(186 38% 38%)',
  'Mentors & Elders': 'hsl(44 60% 50%)',
  'Community & Neighbors': 'hsl(92 18% 44%)',
};

export function PersonCard({
  person,
  anchorName,
  index,
  onLog,
  onEdit,
  onRemove,
}: {
  person: Person;
  anchorName: string;
  index: number;
  onLog: () => void;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const due = isDue(person);
  const soon = isSoon(person);
  const [justLogged, setJustLogged] = useState(false);
  const tint = BRANCH_TINT[person.branch];
  const initials = person.name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('');

  return (
    <article
      data-testid={`card-person-${person.id}`}
      className="rise group relative flex flex-col rounded-2xl border border-card-border bg-card p-5 shadow-[0_1px_0_hsl(34_24%_86%),0_10px_30px_-18px_hsl(200_30%_20%/0.25)] transition-transform duration-300 hover:-translate-y-0.5"
      style={{ animationDelay: `${Math.min(index, 10) * 45}ms` }}
    >
      <div className="flex items-start gap-3.5">
        <div
          className="h-11 w-11 shrink-0 rounded-full grid place-items-center font-display text-lg text-white"
          style={{ background: tint }}
          aria-hidden
        >
          {initials || '?'}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-xl leading-tight truncate" data-testid={`text-name-${person.id}`}>{person.name}</h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            {person.branch} · via {anchorName}
          </p>
        </div>
        {(due || soon) && (
          <span
            data-testid={`status-${person.id}`}
            className={cn(
              'shrink-0 flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium',
              due ? 'bg-accent/15 text-[hsl(22_55%_38%)]' : 'bg-primary/10 text-primary',
            )}
          >
            <span className={cn('h-1.5 w-1.5 rounded-full', due ? 'bg-accent pulse-soft' : 'bg-primary')} />
            {due ? 'Ready for a hello' : `In ${daysUntil(person)} day${daysUntil(person) === 1 ? '' : 's'}`}
          </span>
        )}
      </div>

      {person.roles.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-3.5">
          {person.roles.map((r) => (
            <span key={r} className="rounded-md border px-2 py-0.5 text-xs" style={{ borderColor: tint, color: tint }}>
              {r}
            </span>
          ))}
        </div>
      )}

      <dl className="mt-3.5 grid grid-cols-1 gap-1.5 text-sm text-muted-foreground">
        {person.context && (
          <div className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden /><dt className="sr-only">Context</dt><dd className="truncate">{person.context}</dd></div>
        )}
        {person.phone && (
          <div className="flex items-center gap-2"><Phone className="h-3.5 w-3.5 shrink-0" aria-hidden /><dt className="sr-only">Phone</dt><dd className="truncate" data-testid={`text-phone-${person.id}`}>{person.phone}</dd></div>
        )}
        {person.email && (
          <div className="flex items-center gap-2"><Mail className="h-3.5 w-3.5 shrink-0" aria-hidden /><dt className="sr-only">Email</dt><dd className="truncate" data-testid={`text-email-${person.id}`}>{person.email}</dd></div>
        )}
        <div className="flex items-center gap-2"><Repeat className="h-3.5 w-3.5 shrink-0" aria-hidden /><dt className="sr-only">Rhythm</dt><dd>{rhythmLabel(person.freqDays)}</dd></div>
        <div className="flex items-center gap-2"><Clock className="h-3.5 w-3.5 shrink-0" aria-hidden /><dt className="sr-only">Last contact</dt><dd data-testid={`text-last-${person.id}`}>Last contact: {lastContactLabel(person.daysAgo)}</dd></div>
      </dl>

      {person.notes && (
        <p className="mt-3.5 text-sm leading-relaxed border-l-2 pl-3 italic font-display text-foreground/80" style={{ borderColor: tint }}>
          {person.notes}
        </p>
      )}

      <div className="mt-auto pt-4 flex items-center gap-2">
        <button
          type="button"
          data-testid={`button-log-${person.id}`}
          onClick={() => {
            onLog();
            setJustLogged(true);
            window.setTimeout(() => setJustLogged(false), 1600);
          }}
          className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-primary text-primary-foreground px-4 py-2 text-sm font-medium transition active:scale-[0.97] hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <Check className={cn('h-4 w-4 transition-transform', justLogged && 'scale-125')} aria-hidden />
          {justLogged ? 'Logged — thank you' : 'Log Check-in'}
        </button>
        <button type="button" onClick={onEdit} data-testid={`button-edit-${person.id}`} aria-label={`Edit ${person.name}`} className="h-9 w-9 grid place-items-center rounded-full border border-border text-muted-foreground hover:text-foreground hover:bg-secondary transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Pencil className="h-4 w-4" aria-hidden />
        </button>
        <button type="button" onClick={onRemove} data-testid={`button-remove-${person.id}`} aria-label={`Remove ${person.name}`} className="h-9 w-9 grid place-items-center rounded-full border border-border text-muted-foreground hover:text-destructive hover:border-destructive/40 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Trash2 className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </article>
  );
}
