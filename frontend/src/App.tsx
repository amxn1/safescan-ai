import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { LandingPage } from './pages/LandingPage';
import { LoginPage, RegisterPage } from './auth/AuthPages';
import { DashboardPage } from './pages/DashboardPage';
import { ScanPage } from './pages/ScanPage';
import { ProductReviewPage } from './pages/ProductReviewPage';
import { AnalysisPage } from './pages/AnalysisPage';
import {
  AnalysesHistoryPage,
  EvidencePage,
  ProfileAndSettingsPage,
  ReportsDirectoryPage,
  SearchPage,
  TimelineDirectoryPage,
} from './pages/SearchAndEvidencePages';
import { AdminPage } from './pages/AdminPage';

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/scan" element={<ScanPage />} />
          <Route path="/product-review" element={<ProductReviewPage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/analysis/:id" element={<AnalysisPage />} />
          <Route path="/analyses" element={<AnalysesHistoryPage />} />
          <Route path="/timeline" element={<TimelineDirectoryPage />} />
          <Route path="/evidence" element={<EvidencePage />} />
          <Route path="/reports" element={<ReportsDirectoryPage />} />
          <Route path="/profile" element={<ProfileAndSettingsPage mode="profile" />} />
          <Route path="/settings" element={<ProfileAndSettingsPage mode="settings" />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
