import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Mail, MessageSquare, Phone, Users } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { lastContactLabel, type Person } from '@/lib/people';
import {
  OUTREACH_GROUPS,
  buildMailtoHref,
  buildSmsHref,
  collectContactLists,
  getOutreachGroup,
  membersInOutreachGroup,
  type OutreachGroupId,
} from '@/lib/outreach';

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

export function GroupOutreachDialog({
  open,
  onOpenChange,
  people,
  initialGroup = 'family',
  onLogCheckIns,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  people: readonly Person[];
  initialGroup?: OutreachGroupId;
  onLogCheckIns: (ids: string[], groupLabel: string) => void;
}) {
  const [groupId, setGroupId] = useState<OutreachGroupId>(initialGroup);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [draft, setDraft] = useState('');
  const [copied, setCopied] = useState(false);

  const group = useMemo(() => getOutreachGroup(groupId), [groupId]);
  const members = useMemo(() => membersInOutreachGroup(people, groupId), [people, groupId]);

  useEffect(() => {
    if (!open) return;
    setGroupId(initialGroup);
    const initialMembers = membersInOutreachGroup(people, initialGroup);
    setSelectedIds(initialMembers.map((m) => m.id));
    setDraft(getOutreachGroup(initialGroup).defaultDraft);
    setCopied(false);
  }, [open, initialGroup, people]);

  const handleSelectGroup = (nextId: OutreachGroupId) => {
    setGroupId(nextId);
    const nextMembers = membersInOutreachGroup(people, nextId);
    setSelectedIds(nextMembers.map((m) => m.id));
    setDraft(getOutreachGroup(nextId).defaultDraft);
    setCopied(false);
  };

  const selectedMembers = useMemo(
    () => members.filter((m) => selectedIds.includes(m.id)),
    [members, selectedIds],
  );
  const { phones, emails } = useMemo(() => collectContactLists(selectedMembers), [selectedMembers]);
  const mailtoHref = useMemo(
    () => buildMailtoHref(emails, draft, `Warm hello · ${group.label}`),
    [emails, draft, group.label],
  );
  const smsHref = useMemo(() => buildSmsHref(phones, draft), [phones, draft]);

  const groupCounts = useMemo(
    () =>
      Object.fromEntries(
        OUTREACH_GROUPS.map((g) => [g.id, membersInOutreachGroup(people, g.id).length]),
      ) as Record<OutreachGroupId, number>,
    [people],
  );

  const toggleMember = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleCopy = async () => {
    if (!draft.trim()) return;
    const ok = await copyText(draft);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleLogGroupCheckIn = () => {
    if (selectedMembers.length === 0) return;
    onLogCheckIns(
      selectedMembers.map((m) => m.id),
      group.label,
    );
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-testid="dialog-group-outreach"
        className="max-w-2xl max-h-[92dvh] overflow-y-auto rounded-2xl bg-card border-card-border"
      >
        <DialogHeader>
          <DialogTitle className="font-display text-3xl font-medium flex items-center gap-2.5">
            <Users className="h-6 w-6 text-accent" aria-hidden />
            Group Outreach
          </DialogTitle>
          <DialogDescription>
            Choose a circle, review who you’re reaching out to, and prepare one warm message. Nothing is ever sent automatically.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 mt-1">
          <div role="group" aria-label="Choose a circle for group outreach" className="flex flex-wrap gap-1.5">
            {OUTREACH_GROUPS.map((g) => {
              const active = g.id === groupId;
              return (
                <button
                  key={g.id}
                  type="button"
                  aria-pressed={active}
                  data-testid={`button-outreach-group-${g.id}`}
                  onClick={() => handleSelectGroup(g.id)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    active
                      ? 'bg-primary border-primary text-primary-foreground'
                      : 'bg-background/70 border-card-border text-foreground/80 hover:bg-secondary',
                  )}
                >
                  {g.label}
                  <span className={cn('tabular-nums text-[11px]', active ? 'opacity-80' : 'text-muted-foreground')}>
                    {groupCounts[g.id]}
                  </span>
                </button>
              );
            })}
          </div>

          <section aria-label="Group members" className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium text-muted-foreground uppercase tracking-[0.14em]">
                {group.label} · {selectedMembers.length} of {members.length} selected
              </span>
              {members.length > 0 && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedIds(members.map((m) => m.id))}
                    className="text-primary hover:underline"
                  >
                    Select all
                  </button>
                  <span className="text-border">·</span>
                  <button
                    type="button"
                    onClick={() => setSelectedIds([])}
                    className="text-muted-foreground hover:text-foreground hover:underline"
                  >
                    Clear
                  </button>
                </div>
              )}
            </div>

            {members.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-background/50 p-5 text-center text-sm text-muted-foreground">
                No one in {group.label} yet. Add someone in My People to include them here.
              </div>
            ) : (
              <ul
                data-testid="list-outreach-members"
                className="max-h-52 overflow-y-auto divide-y divide-border/60 rounded-2xl border border-card-border bg-background/60"
              >
                {members.map((person) => {
                  const checked = selectedIds.includes(person.id);
                  return (
                    <li key={person.id}>
                      <label className="flex items-start gap-3 px-3.5 py-2.5 hover:bg-secondary/50 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          data-testid={`checkbox-outreach-member-${person.id}`}
                          onChange={() => toggleMember(person.id)}
                          className="mt-1 h-4 w-4 accent-primary"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <span className="text-sm font-medium truncate">{person.name}</span>
                            <span className="text-[11px] text-muted-foreground">
                              {person.roles[0] || person.branch} · {lastContactLabel(person.daysAgo)}
                            </span>
                          </div>
                          {(person.phone || person.email) ? (
                            <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-1 text-xs text-muted-foreground">
                              {person.phone && (
                                <span className="inline-flex items-center gap-1">
                                  <Phone className="h-3 w-3" aria-hidden />
                                  {person.phone}
                                </span>
                              )}
                              {person.email && (
                                <span className="inline-flex items-center gap-1">
                                  <Mail className="h-3 w-3" aria-hidden />
                                  {person.email}
                                </span>
                              )}
                            </div>
                          ) : (
                            <p className="text-[11px] text-muted-foreground/80 mt-0.5">
                              No phone or email saved (optional—edit profile to add manually)
                            </p>
                          )}
                        </div>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="space-y-1.5">
            <label htmlFor="outreach-draft" className="block text-sm font-medium">
              Group message draft
            </label>
            <textarea
              id="outreach-draft"
              data-testid="input-outreach-draft"
              rows={4}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Write a warm, unhurried note to share with this group…"
              className="w-full rounded-2xl border border-input bg-background/70 px-3.5 py-2.5 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-ring/50 focus:border-primary resize-y"
            />
            <p className="text-xs text-muted-foreground">
              Copy this message to paste anywhere, or open a draft in your own messaging or email app. Amanah never sends anything on its own.
            </p>
          </section>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleCopy}
              disabled={!draft.trim()}
              data-testid="button-copy-group-message"
              className="inline-flex items-center gap-1.5 rounded-full bg-primary text-primary-foreground px-4 py-2 text-sm font-medium hover:bg-primary/90 transition active:scale-[0.97] disabled:opacity-50"
            >
              {copied ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
              {copied ? 'Copied message' : 'Copy Group Message'}
            </button>

            {smsHref ? (
              <a
                href={smsHref}
                data-testid="link-outreach-sms"
                title={`Open Messages with ${phones.length} selected ${phones.length === 1 ? 'number' : 'numbers'} and this draft`}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background/80 px-3.5 py-2 text-xs font-medium hover:bg-secondary transition"
              >
                <MessageSquare className="h-3.5 w-3.5 text-accent" aria-hidden />
                Open in Messages ({phones.length})
              </a>
            ) : (
              <button
                type="button"
                disabled
                data-testid="button-outreach-sms-unavailable"
                title="Select someone with a manually saved phone number to open Messages"
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background/50 px-3.5 py-2 text-xs font-medium text-muted-foreground disabled:opacity-60"
              >
                <MessageSquare className="h-3.5 w-3.5" aria-hidden />
                Open in Messages
              </button>
            )}

            {mailtoHref ? (
              <a
                href={mailtoHref}
                data-testid="link-outreach-mailto"
                title={`Open Email with ${emails.length} selected ${emails.length === 1 ? 'address' : 'addresses'} and this draft`}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background/80 px-3.5 py-2 text-xs font-medium hover:bg-secondary transition"
              >
                <Mail className="h-3.5 w-3.5 text-accent" aria-hidden />
                Open in Email ({emails.length})
              </a>
            ) : (
              <button
                type="button"
                disabled
                data-testid="button-outreach-email-unavailable"
                title="Select someone with a manually saved email address to open Email"
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background/50 px-3.5 py-2 text-xs font-medium text-muted-foreground disabled:opacity-60"
              >
                <Mail className="h-3.5 w-3.5" aria-hidden />
                Open in Email
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-border/70">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="rounded-full border border-border px-4 py-2 text-sm hover:bg-secondary transition"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleLogGroupCheckIn}
              disabled={selectedMembers.length === 0}
              data-testid="button-log-group-checkin"
              className="inline-flex items-center gap-1.5 rounded-full bg-accent text-accent-foreground px-4 py-2 text-sm font-medium hover:bg-accent/90 transition active:scale-[0.97] disabled:opacity-50"
            >
              <Check className="h-4 w-4" aria-hidden />
              Log Check-in for {selectedMembers.length} {selectedMembers.length === 1 ? 'person' : 'people'}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
