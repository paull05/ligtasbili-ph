import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { NavbarLayout } from './components/Navbar';
import { AuthProvider } from './context/AuthContext';
import { LangProvider } from './context/LangContext';
import { AppealPage } from './pages/AppealPage';
import { CheckPage } from './pages/CheckPage';
import { GuidePage } from './pages/GuidePage';
import { ModerationPage } from './pages/ModerationPage';
import { PrivacyTermsPage } from './pages/PrivacyTermsPage';
import { ReportPage } from './pages/ReportPage';

export function App() {
  return (
    <LangProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<NavbarLayout />}>
              <Route path="/" element={<CheckPage />} />
              <Route path="/report" element={<ReportPage />} />
              <Route path="/guide" element={<GuidePage />} />
              <Route path="/appeal" element={<AppealPage />} />
              <Route path="/moderation" element={<ModerationPage />} />
              <Route path="/legal" element={<PrivacyTermsPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </LangProvider>
  );
}

export default App;
