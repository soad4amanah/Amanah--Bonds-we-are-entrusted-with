import { Link } from 'wouter';
import { CalendarClock, type LucideIcon } from 'lucide-react';

export function Placeholder({ title, day, line, icon: Icon }: { title: string; day: string; line: string; icon: LucideIcon }) {
  return (
    <div className="rise mt-10 mx-auto max-w-xl text-center rounded-3xl border border-dashed border-border bg-card/60 px-6 py-16" data-testid={`placeholder-${title.toLowerCase().replace(/\s+/g, '-')}`}>
      <div className="mx-auto h-16 w-16 rounded-full bg-secondary grid place-items-center mb-5">
        <Icon className="h-7 w-7 text-primary" aria-hidden />
      </div>
      <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/15 text-[hsl(22_55%_38%)] px-3 py-1 text-xs uppercase tracking-wider">
        <CalendarClock className="h-3.5 w-3.5" aria-hidden /> Arrives on {day}
      </span>
      <h2 className="font-display text-3xl mt-4">{title}</h2>
      <p className="text-muted-foreground mt-2">{line}</p>
      <Link href="/" className="inline-block mt-6 rounded-full bg-primary text-primary-foreground px-5 py-2.5 text-sm" data-testid="link-back-people">
        Back to My People
      </Link>
    </div>
  );
}
