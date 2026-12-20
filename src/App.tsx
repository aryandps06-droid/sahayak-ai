import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { LandingPage } from './components/LandingPage';
import { AppProvider } from './contexts/AppContext';
import { AppLayout } from './layouts/AppLayout';

const DashboardHome = lazy(() =>
  import('./pages/DashboardHome').then((m) => ({ default: m.DashboardHome })),
);
const AssistantPage = lazy(() =>
  import('./pages/AssistantPage').then((m) => ({ default: m.AssistantPage })),
);
const SchemesPage = lazy(() =>
  import('./pages/SchemesPage').then((m) => ({ default: m.SchemesPage })),
);
const SchemeDetailPage = lazy(() =>
  import('./pages/SchemeDetailPage').then((m) => ({ default: m.SchemeDetailPage })),
);
const ScholarshipsPage = lazy(() =>
  import('./pages/ScholarshipsPage').then((m) => ({ default: m.ScholarshipsPage })),
);
const DocumentsPage = lazy(() =>
  import('./pages/DocumentsPage').then((m) => ({ default: m.DocumentsPage })),
);
const SavedPage = lazy(() =>
  import('./pages/SavedPage').then((m) => ({ default: m.SavedPage })),
);
const PosterPage = lazy(() =>
  import('./pages/PosterPage').then((m) => ({ default: m.PosterPage })),
);

function RouteFallback() {
  return (
    <div className="flex min-h-[50dvh] items-center justify-center bg-[#1C1C1B] font-mono text-sm text-[#A8A08A]">
      Loading...
    </div>
  );
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AppProvider>
        <BrowserRouter basename={import.meta.env.BASE_URL}>
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/app" element={<DashboardHome />} />
              <Route element={<AppLayout />}>
                <Route path="/app/assistant" element={<AssistantPage />} />
                <Route path="/app/schemes" element={<SchemesPage />} />
                <Route path="/app/schemes/:id" element={<SchemeDetailPage />} />
                <Route path="/app/scholarships" element={<ScholarshipsPage />} />
                <Route path="/app/documents" element={<DocumentsPage />} />
                <Route path="/app/saved" element={<SavedPage />} />
                <Route path="/app/poster" element={<PosterPage />} />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AppProvider>
    </MotionConfig>
  );
}

export default App;
