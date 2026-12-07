import { type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Route, Switch, useLocation, Router as WouterRouter } from 'wouter';
import { GitBranch, NotebookPen, MessagesSquare } from 'lucide-react';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import PeoplePage from '@/pages/people';
import NotesPage from '@/pages/notes';
import { Placeholder } from '@/pages/placeholder';
import { Shell } from '@/components/amanah/shell';

const queryClient = new QueryClient();

const FamilyTree = () => (
  <Placeholder title="Family Tree" day="Day 2" icon={GitBranch} line="See how everyone in your circle connects — built from the same people you add today." />
);
const Gratitude = () => (
  <Placeholder title="Gratitude Journal" day="Day 4" icon={NotebookPen} line="A quiet place to note what you appreciate about the people you love." />
);
const Prompts = () => (
  <Placeholder title="Connection Prompts" day="Day 4" icon={MessagesSquare} line="Gentle ideas for what to say when you don't know where to begin." />
);

function Router() {
  return (
    <Shell>
      <RoutedErrorBoundary>
        <Switch>
          <Route path="/" component={PeoplePage} />
          <Route path="/family-tree" component={FamilyTree} />
          <Route path="/gratitude" component={Gratitude} />
          <Route path="/prompts" component={Prompts} />
          <Route path="/notes" component={NotesPage} />
          <Route component={NotFound} />
        </Switch>
      </RoutedErrorBoundary>
    </Shell>
  );
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
