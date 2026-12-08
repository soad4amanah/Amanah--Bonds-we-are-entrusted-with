import { type ReactNode } from 'react';
import { Link, useLocation } from 'wouter';
import { Brain, Download, Heart, Lock, MessageCircleHeart, RefreshCw, Feather } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { downloadAmanahExport } from '@/lib/backup';

const PILLARS = [
  { label: 'Remember', icon: Brain },
  { label: 'Appreciate', icon: Heart },
  { label: 'Reconnect', icon: RefreshCw },
  { label: 'Express', icon: MessageCircleHeart },
];

export const TABS: Array<{ href: string; label: string; badge?: string }> = [
  { href: '/', label: 'My People & Check-ins' },
  { href: '/family-tree', label: 'Family Tree' },
  { href: '/gratitude', label: 'Gratitude Journal' },
  { href: '/prompts', label: 'Connection Prompts' },
  { href: '/notes', label: 'Kickoff Notes' },
];

export function Shell({ children }: { children: ReactNode }) {
  const [loc] = useLocation();
  const { toast } = useToast();

  const handleExportData = () => {
    try {
      const result = downloadAmanahExport();
      toast({
        title: `Exported ${result.filename}`,
        description: `Bundled ${result.peopleCount} people, ${result.gratitudeCount} journal entries, intentions, and notes.`,
      });
    } catch (e) {
      toast({
        title: 'Could not export data',
        description: e instanceof Error ? e.message : String(e),
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="min-h-[100dvh] flex flex-col">
      <div
        className="bg-primary text-primary-foreground text-xs tracking-[0.14em] uppercase py-2 px-4 flex items-center justify-center gap-2"
        data-testid="text-privacy-strip"
      >
        <Lock className="h-3 w-3 opacity-80" aria-hidden />
        <span>Private by default • Zero guilt scores</span>
      </div>

      <header className="px-5 sm:px-8 pt-8 pb-4 max-w-7xl w-full mx-auto rise">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6">
          <div>
            <div className="flex items-baseline gap-4">
              <h1 className="font-display text-5xl sm:text-6xl font-medium tracking-tight text-primary">Amanah</h1>
              <span className="font-arabic text-3xl text-accent" lang="ar" dir="rtl">أمانة</span>
            </div>
            <p className="font-display italic text-lg text-muted-foreground mt-1">The bonds we are entrusted with.</p>
          </div>
          <ul className="flex flex-wrap gap-2" aria-label="Pillars">
            {PILLARS.map(({ label, icon: Icon }, i) => (
              <li
                key={label}
                className="rise flex items-center gap-1.5 rounded-full border border-card-border bg-card/70 px-3 py-1.5 text-sm"
                style={{ animationDelay: `${120 + i * 70}ms` }}
              >
                <Icon className="h-3.5 w-3.5 text-accent" aria-hidden />
                {label}
              </li>
            ))}
          </ul>
        </div>

        <nav aria-label="Sections" className="mt-7 -mx-5 px-5 sm:mx-0 sm:px-0 overflow-x-auto">
          <div className="flex items-center justify-between gap-4 border-b border-border min-w-max">
            <ul className="flex gap-1">
              {TABS.map((t) => {
                const active = loc === t.href;
                return (
                  <li key={t.href}>
                    <Link
                      href={t.href}
                      aria-current={active ? 'page' : undefined}
                      data-testid={`link-tab-${t.href.replace('/', '') || 'people'}`}
                      className={cn(
                        'relative flex items-center gap-2 px-3.5 py-2.5 text-sm transition-colors whitespace-nowrap rounded-t-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        active ? 'text-primary font-medium' : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {t.href === '/notes' && <Feather className="h-3.5 w-3.5" aria-hidden />}
                      {t.label}
                      {t.badge && (
                        <span className="text-[10px] uppercase tracking-wider rounded-full bg-secondary px-1.5 py-0.5 text-muted-foreground">
                          {t.badge}
                        </span>
                      )}
                      <span
                        className={cn(
                          'absolute left-2 right-2 -bottom-px h-0.5 rounded-full bg-accent origin-center transition-transform duration-300',
                          active ? 'scale-x-100' : 'scale-x-0',
                        )}
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>
            <button
              type="button"
              onClick={handleExportData}
              data-testid="button-export-data"
              title="Download all Amanah data as a single dated JSON backup"
              className="mb-1.5 inline-flex items-center gap-1.5 rounded-full border border-card-border bg-card/80 px-3 py-1.5 text-xs font-medium text-foreground/85 hover:bg-secondary transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Download className="h-3.5 w-3.5 text-accent" aria-hidden />
              Export Data
            </button>
          </div>
        </nav>
      </header>

      <main className="flex-1 px-5 sm:px-8 pb-16 max-w-7xl w-full mx-auto">{children}</main>
      <footer className="text-center text-xs text-muted-foreground pb-6 px-4">
        Everything stays in this browser. No accounts, no sync, no tracking.
      </footer>
    </div>
  );
}
