import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext';

// Splash shown while we rehydrate the session on app boot.
function AuthBootSplash() {
  return (
    <div style={{ padding: '2rem', textAlign: 'center' }} className="muted">
      Loading…
    </div>
  );
}

/**
 * Gate for routes that require an authenticated user.
 * - loading -> splash
 * - unauthenticated -> /login (preserving intended destination)
 * - authenticated but not onboarded -> /onboarding/questionnaire
 *   (with one escape: routes under /onboarding themselves)
 */
export function RequireAuth() {
  const { status, user } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <AuthBootSplash />;
  if (status === 'unauthenticated') {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  const onOnboardingRoute = location.pathname.startsWith('/onboarding');
  if (user && !user.onboardingComplete && !onOnboardingRoute) {
    return <Navigate to="/onboarding/questionnaire" replace />;
  }

  return <Outlet />;
}

/**
 * Gate for the public auth pages (login/register). If the user is already signed
 * in, bounce them into the app.
 */
export function RequireGuest() {
  const { status, user } = useAuth();
  if (status === 'loading') return <AuthBootSplash />;
  if (status === 'authenticated') {
    return (
      <Navigate
        to={user && !user.onboardingComplete ? '/onboarding/questionnaire' : '/'}
        replace
      />
    );
  }
  return <Outlet />;
}
