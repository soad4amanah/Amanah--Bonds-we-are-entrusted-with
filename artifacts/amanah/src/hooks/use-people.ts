import { useCallback, useEffect, useRef, useState } from 'react';
import { loadPeople, savePeople, seedPeople, ROOT_ID, type Person } from '@/lib/people';

export function usePeople() {
  const initial = useRef(loadPeople());
  const [people, setPeople] = useState<Person[]>(
    initial.current.status === 'ok' ? initial.current.people : [],
  );
  const [loadError, setLoadError] = useState<string | null>(
    initial.current.status === 'corrupt' ? initial.current.error : null,
  );
  const [saveError, setSaveError] = useState<string | null>(null);

  const persist = useCallback((next: Person[]) => {
    try {
      savePeople(next);
      setSaveError(null);
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  // Write once on load (fresh seed or re-anchored dates) — never overwrite corrupt data.
  useEffect(() => {
    if (initial.current.status === 'ok') persist(initial.current.people);
  }, [persist]);

  const commit = useCallback(
    (fn: (prev: Person[]) => Person[]) => {
      if (loadError) return; // protect unreadable saved data until the user chooses to reset
      setPeople((prev) => {
        const next = fn(prev);
        persist(next);
        return next;
      });
    },
    [loadError, persist],
  );

  const add = useCallback((p: Person) => commit((prev) => [...prev, p]), [commit]);
  const update = useCallback(
    (p: Person) => commit((prev) => prev.map((x) => (x.id === p.id ? p : x))),
    [commit],
  );
  const remove = useCallback(
    (id: string) =>
      commit((prev) =>
        prev.filter((x) => x.id !== id).map((x) => (x.parentId === id ? { ...x, parentId: ROOT_ID } : x)),
      ),
    [commit],
  );
  const logCheckIn = useCallback(
    (id: string) => commit((prev) => prev.map((x) => (x.id === id ? { ...x, daysAgo: 0 } : x))),
    [commit],
  );
  const resetSample = useCallback(() => {
    const seed = seedPeople();
    setLoadError(null);
    setPeople(seed);
    persist(seed);
  }, [persist]);

  const retrySave = useCallback(() => persist(people), [persist, people]);

  return { people, loadError, saveError, add, update, remove, logCheckIn, resetSample, retrySave };
}
