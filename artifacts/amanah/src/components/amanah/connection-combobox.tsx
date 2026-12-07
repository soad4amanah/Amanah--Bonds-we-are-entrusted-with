import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Check, ChevronDown, X } from 'lucide-react';
import { getAnchorOptions, ROOT_ID, type Person } from '@/lib/people';

export function ConnectionCombobox({
  people, editingId, value, onChange,
}: {
  people: Person[];
  editingId?: string;
  value: string;
  onChange: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const container = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();
  const inputId = useId();
  const matches = useMemo(() => getAnchorOptions(people, editingId, query), [people, editingId, query]);
  const options = [
    { id: ROOT_ID, name: 'You (Center Anchor)', subtitle: 'Your circle starts here' },
    ...matches.map((p) => ({ id: p.id, name: p.name, subtitle: [...p.roles, p.branch].join(' · ') })),
  ];
  const selected = value === ROOT_ID ? 'You (Center Anchor)' : people.find((p) => p.id === value)?.name ?? 'You (Center Anchor)';

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (!container.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [open]);

  useEffect(() => {
    if (open) document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [active, open, listId]);

  const show = () => { setQuery(''); setActive(0); setOpen(true); };
  const choose = (id: string) => { onChange(id); setOpen(false); setQuery(''); };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape' && open) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) show();
      else setActive((index) => Math.max(0, Math.min(options.length - 1, index + (event.key === 'ArrowDown' ? 1 : -1))));
    } else if (event.key === 'Enter' && open) {
      event.preventDefault();
      choose((options[active] ?? options[0]).id);
    } else if (open && (event.key === 'Home' || event.key === 'End') && event.ctrlKey) {
      event.preventDefault();
      setActive(event.key === 'Home' ? 0 : options.length - 1);
    }
  };

  return (
    <div ref={container} className="relative min-w-0" onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false);
    }}>
      <label htmlFor={inputId} className="block text-sm font-medium mb-1.5">Connected through</label>
      <div className="relative">
        <input
          ref={input}
          id={inputId}
          data-testid="combobox-parent"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-activedescendant={open ? `${listId}-${Math.min(active, options.length - 1)}` : undefined}
          aria-describedby={`${inputId}-hint`}
          autoComplete="off"
          value={open ? query : selected}
          placeholder={open ? 'Search names, roles, or branches…' : 'You (Center Anchor)'}
          onFocus={show}
          onClick={() => { if (!open) show(); }}
          onChange={(event) => { setQuery(event.target.value); setActive(0); setOpen(true); }}
          onKeyDown={onKeyDown}
          className="w-full rounded-xl border border-input bg-background/60 pl-3.5 pr-16 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/50 focus:border-primary transition"
        />
        <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
          {value !== ROOT_ID && (
            <button type="button" aria-label="Reset connection to You (Center Anchor)" data-testid="button-reset-parent"
              onMouseDown={(event) => event.preventDefault()} onClick={() => choose(ROOT_ID)}
              className="rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
              <X className="h-3.5 w-3.5" aria-hidden />
            </button>
          )}
          <button type="button" aria-label={open ? 'Close connections' : 'Show connections'} tabIndex={-1}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => { if (open) setOpen(false); else { input.current?.focus(); show(); } }}
            className="rounded-md p-1 text-muted-foreground hover:bg-secondary">
            <ChevronDown className={`h-4 w-4 transition ${open ? 'rotate-180' : ''}`} aria-hidden />
          </button>
        </div>
      </div>
      {open && (
        <div className="absolute top-full left-0 right-0 z-50 mt-1 overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-lg" data-testid="popover-parent">
          <ul id={listId} role="listbox" aria-label="Connections" className="max-h-64 overflow-y-auto overscroll-contain p-1">
            {options.map((option, index) => (
              <li key={option.id} id={`${listId}-${index}`} role="option" aria-selected={value === option.id}
                onMouseDown={(event) => event.preventDefault()} onClick={() => choose(option.id)}
                onMouseMove={() => setActive(index)}
                className={`flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2.5 text-sm ${index === 0 ? 'sticky top-0 z-10 border-b border-border ' : ''}${active === index ? 'bg-secondary' : 'bg-popover hover:bg-secondary'}`}>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium break-words">{option.name}</span>
                  <span className="block text-xs text-muted-foreground break-words mt-0.5">{option.subtitle}</span>
                </span>
                {value === option.id && <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden />}
              </li>
            ))}
            {matches.length === 0 && <li role="presentation" className="px-3 py-4 text-sm text-muted-foreground">No matching people. Try another name, role, or branch.</li>}
          </ul>
        </div>
      )}
      <p id={`${inputId}-hint`} className="text-xs text-muted-foreground mt-1.5">
        {open ? `Selected: ${selected}. Use arrows and Enter to choose.` : 'Search by name, role, or branch. You is always the first option.'}
      </p>
    </div>
  );
}
