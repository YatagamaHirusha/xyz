import { Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import NotFoundPage from './pages/NotFoundPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import LandingPage from './pages/LandingPage';
import QuestionnairePage from './pages/QuestionnairePage';
import AttachmentResultPage from './pages/AttachmentResultPage';
import ProfileSetupPage from './pages/ProfileSetupPage';
import PrivacyPage from './pages/PrivacyPage';
import DiscoverPage from './pages/DiscoverPage';
import MatchesPage from './pages/MatchesPage';
import ChatPage from './pages/ChatPage';
import CoachPage from './pages/CoachPage';
import { AuthProvider } from './auth/AuthContext';
import { PublicHome, RequireAuth, RequireGuest } from './auth/guards';

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        {/* Public landing page. Authenticated users get redirected into the
            app by PublicHome so this URL doubles as a "home" shortcut. */}
        <Route
          path="/"
          element={
            <PublicHome>
              <LandingPage />
            </PublicHome>
          }
        />

        {/* Public auth routes */}
        <Route element={<RequireGuest />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>

        {/* Authenticated app */}
        <Route element={<RequireAuth />}>
          <Route element={<Layout />}>
            <Route path="/discover" element={<DiscoverPage />} />
            <Route path="/matches" element={<MatchesPage />} />
            <Route path="/chat/:matchId" element={<ChatPage />} />
            <Route path="/coach" element={<CoachPage />} />
            <Route path="/onboarding/questionnaire" element={<QuestionnairePage />} />
            <Route path="/onboarding/result" element={<AttachmentResultPage />} />
            <Route path="/onboarding/profile" element={<ProfileSetupPage />} />
            <Route path="/onboarding/privacy" element={<PrivacyPage />} />
            <Route path="/settings/profile" element={<ProfileSetupPage />} />
            <Route path="/settings/privacy" element={<PrivacyPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>
      </Routes>
    </AuthProvider>
  );
}
