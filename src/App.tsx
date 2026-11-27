import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import { Analytics } from "@vercel/analytics/react";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import ErrorBoundary from "@/components/ErrorBoundary";
import { DataProvider } from "@/context/DataContext";
import AppLayout from "@/components/layout/AppLayout";
import ExecutiveOverview from "./pages/Index";
import MapPage from "./pages/MapPage";
import TopLocationsPage from "./pages/TopLocationsPage";
import OperationsPage from "./pages/OperationsPage";
import IncidentExplorer from "./pages/IncidentExplorer";
import ResponseTimesPage from "./pages/ResponseTimesPage";
import ReportsPage from "./pages/ReportsPage";
import VehicleRiskPage from "./pages/VehicleRiskPage";
import NotFound from "./pages/NotFound";
import AskDataPage from "./pages/AskDataPage";

const queryClient = new QueryClient();

const App = () => (
  <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false}>
    <QueryClientProvider client={queryClient}>
      <ErrorBoundary>
        <DataProvider>
          <TooltipProvider>
            <Toaster />
            <Sonner />
            <BrowserRouter>
              <Routes>
                <Route element={<AppLayout />}>
                  <Route path="/" element={<ExecutiveOverview />} />
                  <Route path="/map" element={<MapPage />} />
                  <Route path="/locations" element={<TopLocationsPage />} />
                  <Route path="/operations" element={<OperationsPage />} />
                  <Route path="/explorer" element={<IncidentExplorer />} />
                  <Route path="/response-times" element={<ResponseTimesPage />} />
                  <Route path="/reports" element={<ReportsPage />} />
                  <Route path="/vehicle-risk" element={<VehicleRiskPage />} />
                  <Route path="/ask-data" element={<AskDataPage />} />
                </Route>
                <Route path="*" element={<NotFound />} />
              </Routes>
              <Analytics />
            </BrowserRouter>
          </TooltipProvider>
        </DataProvider>
      </ErrorBoundary>
    </QueryClientProvider>
  </ThemeProvider>
);

export default App;
