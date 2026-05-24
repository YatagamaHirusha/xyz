import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

export default function Layout() {
  const { user, logout } = useAuth();

  return (
    <div className="app-shell">
      <header className="app-shell__header">
        <div className="app-shell__brand">Kindred</div>
        <nav className="app-shell__nav">
          {user?.onboardingComplete && (
            <>
              <NavLink to="/discover">Discover</NavLink>
              <NavLink to="/matches">Matches</NavLink>
              <NavLink to="/coach">Coach</NavLink>
              <NavLink to="/settings/profile">Profile</NavLink>
              <NavLink to="/settings/privacy">Privacy</NavLink>
            </>
          )}
          {user && (
            <button
              type="button"
              className="linklike"
              onClick={() => {
                void logout();
              }}
            >
              Sign out
            </button>
          )}
        </nav>
      </header>
      <main className="app-shell__main">
        <Outlet />
      </main>
    </div>
  );
}
