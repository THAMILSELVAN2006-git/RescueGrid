import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import DisclaimerBanner from '../components/DisclaimerBanner';
import { useAuth } from '../context/AuthContext';
import { ROLE_HOME_ROUTES } from '../utils/constants';

export default function PublicLayout({ children }) {
  const { isAuthenticated, user } = useAuth();
  const dashboardRoute = user ? ROLE_HOME_ROUTES[user.role] || '/profile' : '/login';

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <DisclaimerBanner />

      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-navy-900 text-white flex items-center justify-center shadow-sm">
              <ShieldAlert className="w-5 h-5 text-brand-400" />
            </div>
            <div>
              <span className="text-base font-bold text-slate-900 block leading-none">
                RescueGrid
              </span>
              <span className="text-[11px] text-slate-500">
                Tamil Nadu Coordination
              </span>
            </div>
          </Link>

          <nav aria-label="Public navigation" className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#how-it-works" className="hover:text-slate-900">
              How It Works
            </a>
            <a href="#capabilities" className="hover:text-slate-900">
              Capabilities
            </a>
            <a href="#trust-safety" className="hover:text-slate-900">
              Trust &amp; Safety
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            {isAuthenticated ? (
              <Link
                to={dashboardRoute}
                className="px-4 py-2 rounded-lg text-sm font-semibold bg-brand-600 text-white hover:bg-brand-700"
              >
                Open Dashboard
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-3.5 py-2 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Login
                </Link>
                <Link
                  to="/citizen/report"
                  className="px-4 py-2 rounded-lg text-sm font-semibold bg-red-600 text-white hover:bg-red-700 shadow-sm"
                >
                  Report Emergency
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="bg-navy-900 text-slate-300 border-t border-navy-800 py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            <div className="flex items-center gap-2 text-white font-bold text-base">
              <ShieldAlert className="w-5 h-5 text-brand-400" />
              RescueGrid
            </div>
            <p className="mt-2 text-xs text-slate-400 leading-relaxed">
              Smart Emergency Resource Coordination &amp; Management Platform
              prototype for Tamil Nadu (Coimbatore demonstration dataset).
            </p>
          </div>
          <div className="text-xs space-y-2">
            <p className="font-semibold text-white uppercase tracking-wider">
              Quick Access
            </p>
            <ul className="space-y-1.5 text-slate-400">
              <li>
                <Link to="/login" className="hover:text-white">
                  Sign In / Demo Quick Fill
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-white">
                  Citizen Registration
                </Link>
              </li>
              <li>
                <Link to="/onboarding" className="hover:text-white">
                  Organization Onboarding
                </Link>
              </li>
            </ul>
          </div>
          <div className="text-xs space-y-2">
            <p className="font-semibold text-white uppercase tracking-wider">
              Important Prototype Disclaimer
            </p>
            <p className="text-slate-400 leading-relaxed">
              RescueGrid is an educational/coordination prototype. It is{' '}
              <strong className="text-slate-200">NOT</strong> a replacement for
              India&apos;s <strong className="text-white">112</strong> emergency
              response service or an official ambulance dispatch system.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
