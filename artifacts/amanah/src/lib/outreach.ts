import type { Branch, Person } from './people.ts';

export type OutreachGroupId =
  | 'family'
  | 'immediate'
  | 'extended'
  | 'friends'
  | 'mentors'
  | 'community';

export interface OutreachGroup {
  id: OutreachGroupId;
  label: string;
  subtitle: string;
  branches: readonly Branch[];
  defaultDraft: string;
}

export const OUTREACH_GROUPS: readonly OutreachGroup[] = [
  {
    id: 'family',
    label: 'Family',
    subtitle: 'Immediate & Extended Family',
    branches: ['Immediate Family', 'Extended Family'],
    defaultDraft:
      'Thinking of you all warmly today and hoping everyone at home is well. No rush to reply—just wanted to check in and send love your way.',
  },
  {
    id: 'immediate',
    label: 'Immediate Family',
    subtitle: 'Closest household & family ties',
    branches: ['Immediate Family'],
    defaultDraft:
      'Just checking in on everyone—how has your week been feeling? Sending warmth and hoping we can catch up soon.',
  },
  {
    id: 'extended',
    label: 'Extended Family',
    subtitle: 'Aunts, uncles, grandparents & cousins',
    branches: ['Extended Family'],
    defaultDraft:
      'Salaam and warm hello to everyone! You all crossed my mind today—hoping your week is peaceful and restful. Zero pressure to write back right away.',
  },
  {
    id: 'friends',
    label: 'Friends',
    subtitle: 'Close Friends',
    branches: ['Close Friends'],
    defaultDraft:
      'Hey everyone—just wanted to drop a quick, zero-pressure hello and say I’m grateful for you all. Hope this week is treating you kindly!',
  },
  {
    id: 'mentors',
    label: 'Mentors & Elders',
    subtitle: 'Teachers, mentors & elders',
    branches: ['Mentors & Elders'],
    defaultDraft:
      'Warm greetings—I was thinking of you with gratitude today and wanted to check in and wish you ease, health, and a peaceful week ahead.',
  },
  {
    id: 'community',
    label: 'Community',
    subtitle: 'Community & Neighbors',
    branches: ['Community & Neighbors'],
    defaultDraft:
      'Hello neighbors! Just wanted to send a warm greeting and check how everyone is doing this week. Let me know if there’s ever a small hand I can lend.',
  },
];

export function getOutreachGroup(id: OutreachGroupId): OutreachGroup {
  return OUTREACH_GROUPS.find((g) => g.id === id) ?? OUTREACH_GROUPS[0];
}

export function membersInOutreachGroup(people: readonly Person[], groupId: OutreachGroupId): Person[] {
  const group = getOutreachGroup(groupId);
  return people
    .filter((p) => group.branches.includes(p.branch))
    .sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
}

export function collectContactLists(members: readonly Person[]): {
  phones: string[];
  emails: string[];
} {
  const phones: string[] = [];
  const emails: string[] = [];
  const seenPhones = new Set<string>();
  const seenEmails = new Set<string>();

  for (const m of members) {
    const phone = m.phone?.trim();
    if (phone) {
      const normalized = phone.replace(/[\s()-]/g, '');
      if (normalized && !seenPhones.has(normalized)) {
        seenPhones.add(normalized);
        phones.push(phone);
      }
    }
    const email = m.email?.trim();
    if (email) {
      const normalized = email.toLowerCase();
      if (!seenEmails.has(normalized)) {
        seenEmails.add(normalized);
        emails.push(email);
      }
    }
  }
  return { phones, emails };
}

/**
 * Builds a local mailto: link opened only when the user clicks.
 * Uses BCC when emailing multiple people so addresses are not exposed to one another.
 */
export function buildMailtoHref(emails: readonly string[], body: string, subject?: string): string | null {
  if (emails.length === 0) return null;
  const params = new URLSearchParams();
  if (emails.length > 1) params.set('bcc', emails.join(','));
  if (subject?.trim()) params.set('subject', subject.trim());
  if (body.trim()) params.set('body', body);
  const to = emails.length === 1 ? encodeURIComponent(emails[0]) : '';
  const qs = params.toString().replace(/\+/g, '%20');
  return `mailto:${to}${qs ? `?${qs}` : ''}`;
}

/**
 * Builds a local sms: link opened only when the user clicks.
 * Never sends messages automatically.
 */
export function buildSmsHref(phones: readonly string[], body: string): string | null {
  if (phones.length === 0) return null;
  const cleaned = phones.map((p) => p.replace(/[^\d+]/g, '')).filter(Boolean);
  if (cleaned.length === 0) return null;
  const recipients = cleaned.join(',');
  const encodedBody = encodeURIComponent(body);
  return body.trim() ? `sms:${recipients}?&body=${encodedBody}` : `sms:${recipients}`;
}
