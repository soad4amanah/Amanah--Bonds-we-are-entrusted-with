import { inferGender, resolveGender, type Person } from './people.ts';

export type UserGender = 'male' | 'female';
export interface AwarenessResult {
  kind: 'blood' | 'non-mahram' | 'same-gender' | 'unknown';
  label: string;
  reason: string;
}

/**
 * An optional role-based awareness aid, never a ruling.
 * parentId records a social connection, not verified ancestry or marriage/milk ties.
 */
export function getMahramAwareness(person: Person, userGender: UserGender): AwarenessResult {
  const roles = person.roles.map((r) => r.trim().toLowerCase());
  const context = `${person.roles.join(' ')} ${person.context}`;
  if (/\b(in[- ]law|step[- ]?(mother|father|sister|brother|daughter|son)|adopt(ed|ive)?|foster|milk|by marriage)\b/i.test(context)) {
    return { kind: 'unknown', label: 'Context needed', reason: 'Marriage, step, adoptive, or milk-kinship context may change the assessment. These records do not establish a mahram relationship; ask a qualified scholar for guidance.' };
  }
  const gender = resolveGender(person);
  const inferred = inferGender(person.roles);
  if (!gender || gender === 'unspecified' || (inferred && gender !== inferred)) {
    return { kind: 'unknown', label: 'Gender / context needed', reason: 'The recorded gender or kinship role is missing or inconsistent. No mahram distinction is inferred.' };
  }
  if (gender === userGender) {
    return { kind: 'same-gender', label: 'Same gender', reason: 'The recorded genders match. This opposite-gender awareness distinction is not applied; this is not a religious classification.' };
  }
  const lineal = ['mother', 'mom', 'mum', 'father', 'dad', 'grandmother', 'grandma', 'grandfather', 'grandpa', 'daughter', 'son'];
  const collateral = ['sister', 'brother', 'aunt', 'uncle', 'niece', 'nephew'];
  if (roles.some((r) => lineal.includes(r))) {
    return { kind: 'blood', label: 'Lineal blood mahram', reason: 'The recorded role indicates a direct ancestor or descendant, generally a permanent blood-mahram relationship. This assumes the role describes blood kinship; the app does not verify lineage.' };
  }
  if (roles.some((r) => collateral.includes(r))) {
    return { kind: 'blood', label: 'Blood mahram', reason: 'The recorded sibling, aunt/uncle, or niece/nephew role generally indicates permanent blood-mahram kinship. This assumes a blood relationship, not a title or a relative by marriage.' };
  }
  if (roles.includes('cousin')) {
    return { kind: 'non-mahram', label: 'Cousin · not blood-mahram', reason: 'An opposite-gender cousin is not mahram through the cousin relationship alone. Separate marriage or milk-kinship ties may change the context and are not recorded here.' };
  }
  return { kind: 'non-mahram', label: 'No mahram tie recorded', reason: 'Friend, mentor, and neighbor roles alone do not establish a mahram relationship. A missing or additional marriage/milk-kinship tie needs individual guidance; this is not a ruling.' };
}
