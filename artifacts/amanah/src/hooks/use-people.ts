import { useCallback, useEffect, useState } from 'react';
import { loadPeople, savePeople, seedPeople, PEOPLE_KEY, ROOT_ID, type Person } from '@/lib/people';
import { AMANAH_DATA_IMPORTED_EVENT } from '@/lib/backup';

export function usePeople() {
  const [initial] = useState(loadPeople);
  const [people, setPeople] = useState<Person[]>(
    initial.status === 'ok' ? initial.people : [],
  );
  const [loadError, setLoadError] = useState<string | null>(
    initial.status === 'corrupt' ? initial.error : null,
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

  // Update React first, then save after rendering. State updaters must stay pure:
  // changing saveError inside an updater can interrupt the people/count render.
  useEffect(() => {
    if (!loadError) persist(people);
  }, [people, loadError, persist]);

  // A canvas preview, a separate preview, and another tab may share this store.
  // The writer updates immediately via setPeople; other windows get storage events.
  useEffect(() => {
    const syncPeople = (event: StorageEvent) => {
      if (event.storageArea !== window.localStorage || (event.key !== PEOPLE_KEY && event.key !== null)) return;
      if (saveError) return; // never discard local changes that have not been saved
      const loaded = loadPeople();
      if (loaded.status === 'corrupt') {
        setLoadError(loaded.error);
        return;
      }
      setLoadError(null);
      setPeople(loaded.people);
    };
    const reloadFromImport = () => {
      const loaded = loadPeople();
      if (loaded.status === 'corrupt') {
        setLoadError(loaded.error);
        return;
      }
      setLoadError(null);
      setSaveError(null);
      setPeople(loaded.people);
    };
    window.addEventListener('storage', syncPeople);
    window.addEventListener(AMANAH_DATA_IMPORTED_EVENT, reloadFromImport);
    return () => {
      window.removeEventListener('storage', syncPeople);
      window.removeEventListener(AMANAH_DATA_IMPORTED_EVENT, reloadFromImport);
    };
  }, [saveError]);

  const commit = useCallback(
    (fn: (prev: Person[]) => Person[]) => {
      if (loadError) return; // protect unreadable saved data until the user chooses to reset
      setPeople(fn);
    },
    [loadError],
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
  const logCheckInMany = useCallback(
    (ids: readonly string[]) => {
      const target = new Set(ids);
      if (target.size === 0) return;
      commit((prev) => prev.map((x) => (target.has(x.id) ? { ...x, daysAgo: 0 } : x)));
    },
    [commit],
  );
  const resetSample = useCallback(() => {
    const seed = seedPeople();
    setLoadError(null);
    setPeople(seed);
  }, []);

  const retrySave = useCallback(() => persist(people), [persist, people]);

  return { people, loadError, saveError, add, update, remove, logCheckIn, logCheckInMany, resetSample, retrySave };
}
