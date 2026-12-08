import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Sparkles } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ConnectionCombobox } from './connection-combobox';
import {
  BRANCHES,
  PRIMARY_ROLES,
  ROOT_ID,
  descendantsOf,
  inferGender,
  newId,
  type Branch,
  type Gender,
  type Person,
} from '@/lib/people';

type GenderChoice = 'auto' | Gender;

interface FormState {
  name: string;
  branch: Branch;
  primaryRole: string;
  extraRole: string;
  parentId: string;
  freqDays: string;
  daysAgo: string;
  gender: GenderChoice;
  phone: string;
  email: string;
  notes: string;
  context: string;
}

const empty: FormState = {
  name: '', branch: 'Immediate Family', primaryRole: '', extraRole: '', parentId: ROOT_ID,
  freqDays: '7', daysAgo: '0', gender: 'auto', phone: '', email: '', notes: '', context: '',
};

const field = 'w-full rounded-xl border border-input bg-background/60 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/50 focus:border-primary transition';
const lbl = 'block text-sm font-medium mb-1.5';

export function PersonDialog({
  open,
  onOpenChange,
  editing,
  people,
  onSave,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  editing: Person | null;
  people: Person[];
  onSave: (p: Person) => void;
}) {
  const [f, setF] = useState<FormState>(empty);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setErrors({});
    if (editing) {
      setF({
        name: editing.name, branch: editing.branch,
        primaryRole: editing.roles[0] ?? '', extraRole: editing.roles.slice(1).join(', '),
        parentId: editing.parentId, freqDays: String(editing.freqDays), daysAgo: String(editing.daysAgo),
        gender: editing.genderManual && editing.gender ? editing.gender : 'auto',
        phone: editing.phone ?? '', email: editing.email ?? '',
        notes: editing.notes, context: editing.context,
      });
    } else setF(empty);
  }, [open, editing]);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF((s) => ({ ...s, [k]: v }));

  const roles = useMemo(
    () => [f.primaryRole, ...f.extraRole.split(',')].map((r) => r.trim()).filter(Boolean)
      .filter((r, i, a) => a.findIndex((x) => x.toLowerCase() === r.toLowerCase()) === i),
    [f.primaryRole, f.extraRole],
  );
  const inferred = inferGender(roles);

  const blocked = useMemo(
    () => (editing ? descendantsOf(people, editing.id) : new Set<string>()),
    [editing, people],
  );
  // Preserve existing custom roles instead of silently replacing them while editing.
  const roleOptions: readonly string[] = f.primaryRole && !PRIMARY_ROLES.some((role) => role === f.primaryRole)
    ? [...PRIMARY_ROLES, f.primaryRole]
    : PRIMARY_ROLES;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    const freq = Number(f.freqDays);
    const ago = Number(f.daysAgo);
    if (!f.name.trim()) errs.name = 'A name helps you remember who this is.';
    if (!Number.isInteger(freq) || freq < 1) errs.freqDays = 'Use a whole number of days, 1 or more.';
    if (!Number.isInteger(ago) || ago < 0) errs.daysAgo = 'Use a whole number, 0 or more.';
    const parentId = f.parentId !== ROOT_ID && (blocked.has(f.parentId) || !people.some((p) => p.id === f.parentId)) ? ROOT_ID : f.parentId;
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const manual = f.gender !== 'auto';
    const phone = f.phone.trim();
    const email = f.email.trim();
    onSave({
      id: editing?.id ?? newId(),
      name: f.name.trim(),
      branch: f.branch,
      parentId,
      roles,
      gender: manual ? (f.gender as Gender) : inferred,
      genderManual: manual,
      freqDays: freq,
      daysAgo: ago,
      notes: f.notes.trim(),
      context: f.context.trim(),
      ...(phone ? { phone } : {}),
      ...(email ? { email } : {}),
    });
    onOpenChange(false);
  };

  const err = (k: string) => errors[k] && <p id={`err-${k}`} role="alert" className="text-xs text-destructive mt-1">{errors[k]}</p>;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[92dvh] overflow-y-auto rounded-2xl bg-card border-card-border">
        <DialogHeader>
          <DialogTitle className="font-display text-3xl font-medium">{editing ? `Edit ${editing.name}` : 'Add someone dear'}</DialogTitle>
          <DialogDescription>Only what helps you show up well. Everything stays on this device.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-2" noValidate>
          <div className="sm:col-span-2">
            <label htmlFor="pf-name" className={lbl}>Name</label>
            <input id="pf-name" data-testid="input-name" className={field} value={f.name} onChange={(e) => set('name', e.target.value)} aria-invalid={!!errors.name} aria-describedby={errors.name ? 'err-name' : undefined} autoFocus />
            {err('name')}
          </div>
          <div>
            <label htmlFor="pf-branch" className={lbl}>Branch</label>
            <select id="pf-branch" data-testid="select-branch" className={field} value={f.branch} onChange={(e) => set('branch', e.target.value as Branch)}>
              {BRANCHES.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
          </div>
          <ConnectionCombobox key={`${open}-${editing?.id ?? 'new'}`} people={people} editingId={editing?.id} value={f.parentId} onChange={(id) => set('parentId', id)} />
          <div>
            <label htmlFor="pf-role" className={lbl}>Primary role</label>
            <select id="pf-role" data-testid="select-role" className={field} value={f.primaryRole} onChange={(e) => set('primaryRole', e.target.value)}>
              <option value="">Choose a primary role</option>
              {roleOptions.map((role) => <option key={role} value={role}>{role}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="pf-extra" className={lbl}>Additional context tag <span className="text-muted-foreground font-normal">(optional)</span></label>
            <input id="pf-extra" data-testid="input-extra-role" placeholder="e.g. Neighbor" className={field} value={f.extraRole} onChange={(e) => set('extraRole', e.target.value)} />
          </div>
          <div>
            <label htmlFor="pf-freq" className={lbl}>Check-in every (days)</label>
            <input id="pf-freq" data-testid="input-freq" type="number" min={1} step={1} inputMode="numeric" className={field} value={f.freqDays} onChange={(e) => set('freqDays', e.target.value)} aria-invalid={!!errors.freqDays} aria-describedby={errors.freqDays ? 'err-freqDays' : undefined} />
            {err('freqDays')}
          </div>
          <div>
            <label htmlFor="pf-ago" className={lbl}>Days since last contact</label>
            <input id="pf-ago" data-testid="input-days-ago" type="number" min={0} step={1} inputMode="numeric" className={field} value={f.daysAgo} onChange={(e) => set('daysAgo', e.target.value)} aria-invalid={!!errors.daysAgo} aria-describedby={errors.daysAgo ? 'err-daysAgo' : undefined} />
            {err('daysAgo')}
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="pf-gender" className={lbl}>Gender <span className="text-muted-foreground font-normal">(optional)</span></label>
            <select id="pf-gender" data-testid="select-gender" className={field} value={f.gender} onChange={(e) => set('gender', e.target.value as GenderChoice)} aria-describedby="pf-gender-hint">
              <option value="auto">Auto</option>
              <option value="female">Female</option>
              <option value="male">Male</option>
              <option value="unspecified">Prefer not to say</option>
            </select>
            <p id="pf-gender-hint" className="flex items-center gap-1.5 text-xs text-muted-foreground mt-1.5">
              <Sparkles className="h-3 w-3 text-accent" aria-hidden />
              {f.gender === 'auto'
                ? inferred ? `Auto-detected from role: ${inferred === 'female' ? 'Female' : 'Male'}` : 'Auto: nothing inferred from these roles'
                : 'Set by you — overrides auto-detection'}
            </p>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="pf-context" className={lbl}>Context</label>
            <input id="pf-context" data-testid="input-context" placeholder="Where they are, how you know them" className={field} value={f.context} onChange={(e) => set('context', e.target.value)} />
          </div>
          <div>
            <label htmlFor="pf-phone" className={lbl}>Phone <span className="text-muted-foreground font-normal">(optional)</span></label>
            <input id="pf-phone" data-testid="input-phone" type="tel" inputMode="tel" autoComplete="off" placeholder="e.g. +1 555 014 2810" className={field} value={f.phone} onChange={(e) => set('phone', e.target.value)} />
          </div>
          <div>
            <label htmlFor="pf-email" className={lbl}>Email <span className="text-muted-foreground font-normal">(optional)</span></label>
            <input id="pf-email" data-testid="input-email" type="email" inputMode="email" autoComplete="off" placeholder="e.g. name@example.com" className={field} value={f.email} onChange={(e) => set('email', e.target.value)} />
          </div>
          <p className="sm:col-span-2 -mt-2 text-xs text-muted-foreground">
            Typed and saved only in this browser. Amanah never asks for device contacts or email inbox access.
          </p>
          <div className="sm:col-span-2">
            <label htmlFor="pf-notes" className={lbl}>Care notes</label>
            <textarea id="pf-notes" data-testid="input-notes" rows={3} placeholder="What matters to them right now?" className={field + ' resize-y'} value={f.notes} onChange={(e) => set('notes', e.target.value)} />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => onOpenChange(false)} data-testid="button-cancel" className="rounded-full px-5 py-2.5 text-sm border border-border hover:bg-secondary transition">Cancel</button>
            <button type="submit" data-testid="button-save-person" className="rounded-full px-5 py-2.5 text-sm bg-primary text-primary-foreground font-medium hover:bg-primary/90 transition active:scale-[0.97]">
              {editing ? 'Save changes' : 'Add to my people'}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
