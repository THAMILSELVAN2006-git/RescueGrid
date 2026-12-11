import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  LogIn,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import FormField from '../../components/FormField';
import {
  DEMO_QUICK_ACCOUNTS,
  ROLE_HOME_ROUTES,
  ROLES,
  TAMIL_NADU_DISTRICTS,
  VOLUNTEER_SKILLS,
} from '../../utils/constants';

const INPUT_CLASS =
  'w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:border-brand-500';

export default function AuthPage({ defaultTab = 'login' }) {
  const [tab, setTab] = useState(defaultTab);
  const { login, registerCitizen, submitOnboarding } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    setTab(defaultTab);
  }, [defaultTab]);

  // Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Citizen Register state
  const [regForm, setRegForm] = useState({
    name: '',
    email: '',
    phone: '',
    district: 'Coimbatore',
    address: '',
    password: '',
  });

  // Organization Onboarding state
  const [orgForm, setOrgForm] = useState({
    role: ROLES.AMBULANCE,
    name: '',
    email: '',
    phone: '',
    password: '',
    district: 'Coimbatore',
    address: '',
    organizationName: '',
    registrationNumber: '',
    unitId: '',
    serviceArea: '',
    totalBeds: '',
    availableBeds: '',
    icuAvailable: '',
    emergencyBeds: '',
    storageLocation: '',
    skills: [],
  });
  const [onboardingResult, setOnboardingResult] = useState(null);

  const handleQuickDemoSelect = (email) => {
    setLoginEmail(email);
    setLoginPassword(email ? 'Password@123' : '');
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const loggedUser = await login({
        email: loginEmail,
        password: loginPassword,
      });
      toast.success(`Signed in as ${loggedUser.name}`);
      if (loggedUser.verificationStatus !== 'VERIFIED') {
        navigate('/pending-verification', { replace: true });
      } else {
        const target =
          location.state?.from || ROLE_HOME_ROUTES[loggedUser.role] || '/';
        navigate(target, { replace: true });
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const createdUser = await registerCitizen(regForm);
      toast.success('Citizen account created');
      navigate(ROLE_HOME_ROUTES[createdUser.role], { replace: true });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const toggleSkill = (skillValue) => {
    setOrgForm((prev) => ({
      ...prev,
      skills: prev.skills.includes(skillValue)
        ? prev.skills.filter((s) => s !== skillValue)
        : [...prev.skills, skillValue],
    }));
  };

  const handleOnboardingSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setOnboardingResult(null);
    try {
      const payload = {
        role: orgForm.role,
        name: orgForm.name,
        email: orgForm.email,
        phone: orgForm.phone,
        password: orgForm.password,
        district: orgForm.district,
        address: orgForm.address,
      };
      if (orgForm.role === ROLES.HOSPITAL) {
        payload.organizationName = orgForm.organizationName;
        payload.registrationNumber = orgForm.registrationNumber;
        payload.totalBeds = Number(orgForm.totalBeds || 0);
        payload.availableBeds = Number(orgForm.availableBeds || 0);
        payload.icuAvailable = Number(orgForm.icuAvailable || 0);
        payload.emergencyBeds = Number(orgForm.emergencyBeds || 0);
      } else if (orgForm.role === ROLES.AMBULANCE) {
        payload.unitId = orgForm.unitId;
        payload.registrationNumber = orgForm.registrationNumber;
        payload.serviceArea = orgForm.serviceArea;
      } else if (orgForm.role === ROLES.VOLUNTEER) {
        payload.serviceArea = orgForm.serviceArea;
        payload.skills = orgForm.skills;
      } else if (orgForm.role === ROLES.RESOURCE_MANAGER) {
        payload.organizationName = orgForm.organizationName;
        payload.storageLocation = orgForm.storageLocation;
      }

      const res = await submitOnboarding(payload);
      setOnboardingResult(res.message);
      toast.success('Onboarding request submitted for admin review');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-white">
      {/* Left Form Panel */}
      <div className="flex flex-col justify-between px-6 sm:px-12 lg:px-16 py-8 overflow-y-auto">
        <div className="flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-navy-900 text-white flex items-center justify-center">
              <ShieldAlert className="w-4.5 h-4.5 text-brand-400" />
            </div>
            <span className="font-bold text-slate-900">RescueGrid</span>
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Home
          </Link>
        </div>

        <div className="my-8 max-w-md w-full mx-auto">
          {/* Segmented Tabs matching Stitch */}
          <div
            role="tablist"
            aria-label="Authentication mode"
            className="grid grid-cols-3 p-1 rounded-xl bg-slate-100 mb-6 text-xs font-semibold"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'login'}
              onClick={() => setTab('login')}
              className={`py-2 rounded-lg transition-all ${
                tab === 'login'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Login
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'register'}
              onClick={() => setTab('register')}
              className={`py-2 rounded-lg transition-all ${
                tab === 'register'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Citizen Sign Up
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'onboarding'}
              onClick={() => setTab('onboarding')}
              className={`py-2 rounded-lg transition-all ${
                tab === 'onboarding'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Organization
            </button>
          </div>

          {tab === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <h1 className="text-2xl font-bold text-slate-900">
                  Sign in to RescueGrid
                </h1>
                <p className="mt-1 text-xs text-slate-500">
                  Select a demo role or enter your credentials to access your
                  workspace.
                </p>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="demo-quick-fill"
                    className="text-xs font-semibold text-slate-700"
                  >
                    Demo Quick Fill
                  </label>
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                    Simulated Demo
                  </span>
                </div>
                <select
                  id="demo-quick-fill"
                  value={loginEmail}
                  onChange={(e) => handleQuickDemoSelect(e.target.value)}
                  className={INPUT_CLASS}
                >
                  <option value="">Choose a demo account...</option>
                  {DEMO_QUICK_ACCOUNTS.map((acc) => (
                    <option key={acc.email} value={acc.email}>
                      {acc.label}
                    </option>
                  ))}
                </select>
              </div>

              <FormField label="Email Address" htmlFor="login-email" required>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="name@rescuegrid.in"
                  className={INPUT_CLASS}
                />
              </FormField>

              <FormField label="Password" htmlFor="login-password" required>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter your password"
                    className={`${INPUT_CLASS} pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </FormField>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm disabled:opacity-50"
              >
                <LogIn className="w-4 h-4" />
                {submitting ? 'Signing in...' : 'Sign Into Dashboard'}
              </button>
            </form>
          )}

          {tab === 'register' && (
            <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
              <div>
                <h1 className="text-2xl font-bold text-slate-900">
                  Citizen Registration
                </h1>
                <p className="mt-1 text-xs text-slate-500">
                  Public sign-up creates a Citizen account for reporting and
                  tracking emergencies.
                </p>
              </div>

              <FormField label="Full Name" htmlFor="reg-name" required>
                <input
                  id="reg-name"
                  required
                  value={regForm.name}
                  onChange={(e) =>
                    setRegForm({ ...regForm, name: e.target.value })
                  }
                  placeholder="Karthik Subramanian"
                  className={INPUT_CLASS}
                />
              </FormField>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField label="Email" htmlFor="reg-email" required>
                  <input
                    id="reg-email"
                    type="email"
                    required
                    value={regForm.email}
                    onChange={(e) =>
                      setRegForm({ ...regForm, email: e.target.value })
                    }
                    placeholder="citizen@example.in"
                    className={INPUT_CLASS}
                  />
                </FormField>
                <FormField label="Phone Number" htmlFor="reg-phone" required>
                  <input
                    id="reg-phone"
                    required
                    value={regForm.phone}
                    onChange={(e) =>
                      setRegForm({ ...regForm, phone: e.target.value })
                    }
                    placeholder="+91-98422-00000"
                    className={INPUT_CLASS}
                  />
                </FormField>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField label="District (Tamil Nadu)" htmlFor="reg-district">
                  <select
                    id="reg-district"
                    value={regForm.district}
                    onChange={(e) =>
                      setRegForm({ ...regForm, district: e.target.value })
                    }
                    className={INPUT_CLASS}
                  >
                    {TAMIL_NADU_DISTRICTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </FormField>
                <FormField label="Password (min 8 chars)" htmlFor="reg-pass" required>
                  <input
                    id="reg-pass"
                    type="password"
                    required
                    minLength={8}
                    value={regForm.password}
                    onChange={(e) =>
                      setRegForm({ ...regForm, password: e.target.value })
                    }
                    className={INPUT_CLASS}
                  />
                </FormField>
              </div>

              <FormField label="Address" htmlFor="reg-address">
                <input
                  id="reg-address"
                  value={regForm.address}
                  onChange={(e) =>
                    setRegForm({ ...regForm, address: e.target.value })
                  }
                  placeholder="Street / Area, Coimbatore"
                  className={INPUT_CLASS}
                />
              </FormField>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold disabled:opacity-50"
              >
                {submitting ? 'Creating Account...' : 'Create Citizen Account'}
              </button>
            </form>
          )}

          {tab === 'onboarding' && (
            <form onSubmit={handleOnboardingSubmit} className="space-y-3.5">
              <div>
                <h1 className="text-2xl font-bold text-slate-900">
                  Organization Onboarding
                </h1>
                <p className="mt-1 text-xs text-slate-500">
                  Ambulance, Hospital, Volunteer, and Resource Manager accounts
                  require Admin verification before activation.
                </p>
              </div>

              {onboardingResult && (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{onboardingResult}</span>
                </div>
              )}

              <FormField label="Organization / Responder Role" htmlFor="org-role" required>
                <select
                  id="org-role"
                  value={orgForm.role}
                  onChange={(e) =>
                    setOrgForm({ ...orgForm, role: e.target.value })
                  }
                  className={INPUT_CLASS}
                >
                  <option value={ROLES.AMBULANCE}>Ambulance Team</option>
                  <option value={ROLES.HOSPITAL}>Hospital</option>
                  <option value={ROLES.VOLUNTEER}>Volunteer</option>
                  <option value={ROLES.RESOURCE_MANAGER}>Resource Manager</option>
                </select>
              </FormField>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField label="Contact Person Name" htmlFor="org-name" required>
                  <input
                    id="org-name"
                    required
                    value={orgForm.name}
                    onChange={(e) =>
                      setOrgForm({ ...orgForm, name: e.target.value })
                    }
                    className={INPUT_CLASS}
                  />
                </FormField>
                <FormField label="Phone" htmlFor="org-phone" required>
                  <input
                    id="org-phone"
                    required
                    value={orgForm.phone}
                    onChange={(e) =>
                      setOrgForm({ ...orgForm, phone: e.target.value })
                    }
                    className={INPUT_CLASS}
                  />
                </FormField>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField label="Work Email" htmlFor="org-email" required>
                  <input
                    id="org-email"
                    type="email"
                    required
                    value={orgForm.email}
                    onChange={(e) =>
                      setOrgForm({ ...orgForm, email: e.target.value })
                    }
                    className={INPUT_CLASS}
                  />
                </FormField>
                <FormField label="Password" htmlFor="org-pass" required>
                  <input
                    id="org-pass"
                    type="password"
                    required
                    minLength={8}
                    value={orgForm.password}
                    onChange={(e) =>
                      setOrgForm({ ...orgForm, password: e.target.value })
                    }
                    className={INPUT_CLASS}
                  />
                </FormField>
              </div>

              {orgForm.role === ROLES.HOSPITAL && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <FormField label="Hospital Name" htmlFor="org-hname" required>
                    <input
                      id="org-hname"
                      required
                      value={orgForm.organizationName}
                      onChange={(e) =>
                        setOrgForm({ ...orgForm, organizationName: e.target.value })
                      }
                      className={INPUT_CLASS}
                    />
                  </FormField>
                  <FormField label="Registration No." htmlFor="org-reg" required>
                    <input
                      id="org-reg"
                      required
                      value={orgForm.registrationNumber}
                      onChange={(e) =>
                        setOrgForm({
                          ...orgForm,
                          registrationNumber: e.target.value,
                        })
                      }
                      className={INPUT_CLASS}
                    />
                  </FormField>
                </div>
              )}

              {orgForm.role === ROLES.AMBULANCE && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <FormField label="Unit ID" htmlFor="org-unit" required>
                    <input
                      id="org-unit"
                      required
                      placeholder="AMB-CBE-09"
                      value={orgForm.unitId}
                      onChange={(e) =>
                        setOrgForm({ ...orgForm, unitId: e.target.value })
                      }
                      className={INPUT_CLASS}
                    />
                  </FormField>
                  <FormField label="Reg. Number" htmlFor="org-areg" required>
                    <input
                      id="org-areg"
                      required
                      placeholder="TN-37-..."
                      value={orgForm.registrationNumber}
                      onChange={(e) =>
                        setOrgForm({
                          ...orgForm,
                          registrationNumber: e.target.value,
                        })
                      }
                      className={INPUT_CLASS}
                    />
                  </FormField>
                  <FormField label="Service Area" htmlFor="org-area" required>
                    <input
                      id="org-area"
                      required
                      value={orgForm.serviceArea}
                      onChange={(e) =>
                        setOrgForm({ ...orgForm, serviceArea: e.target.value })
                      }
                      className={INPUT_CLASS}
                    />
                  </FormField>
                </div>
              )}

              {orgForm.role === ROLES.VOLUNTEER && (
                <>
                  <FormField label="Service Area" htmlFor="org-varea" required>
                    <input
                      id="org-varea"
                      required
                      placeholder="Peelamedu & Gandhipuram"
                      value={orgForm.serviceArea}
                      onChange={(e) =>
                        setOrgForm({ ...orgForm, serviceArea: e.target.value })
                      }
                      className={INPUT_CLASS}
                    />
                  </FormField>
                  <div className="space-y-1.5">
                    <span className="block text-xs font-semibold text-slate-700">
                      Skills
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {VOLUNTEER_SKILLS.map((sk) => (
                        <button
                          key={sk.value}
                          type="button"
                          onClick={() => toggleSkill(sk.value)}
                          className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${
                            orgForm.skills.includes(sk.value)
                              ? 'bg-brand-600 text-white border-brand-600'
                              : 'bg-white text-slate-600 border-slate-300'
                          }`}
                        >
                          {sk.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {orgForm.role === ROLES.RESOURCE_MANAGER && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <FormField label="Depot / Org Name" htmlFor="org-rname">
                    <input
                      id="org-rname"
                      value={orgForm.organizationName}
                      onChange={(e) =>
                        setOrgForm({ ...orgForm, organizationName: e.target.value })
                      }
                      className={INPUT_CLASS}
                    />
                  </FormField>
                  <FormField label="Storage Location" htmlFor="org-rloc">
                    <input
                      id="org-rloc"
                      value={orgForm.storageLocation}
                      onChange={(e) =>
                        setOrgForm({ ...orgForm, storageLocation: e.target.value })
                      }
                      className={INPUT_CLASS}
                    />
                  </FormField>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField label="District" htmlFor="org-dist">
                  <select
                    id="org-dist"
                    value={orgForm.district}
                    onChange={(e) =>
                      setOrgForm({ ...orgForm, district: e.target.value })
                    }
                    className={INPUT_CLASS}
                  >
                    {TAMIL_NADU_DISTRICTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </FormField>
                <FormField label="Address" htmlFor="org-addr">
                  <input
                    id="org-addr"
                    value={orgForm.address}
                    onChange={(e) =>
                      setOrgForm({ ...orgForm, address: e.target.value })
                    }
                    className={INPUT_CLASS}
                  />
                </FormField>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold disabled:opacity-50"
              >
                {submitting ? 'Submitting Request...' : 'Submit Onboarding Request'}
              </button>
            </form>
          )}
        </div>

        <p className="text-[11px] text-slate-400 text-center">
          Coordination Prototype (Tamil Nadu Demo). Not an official 112 dispatch service.
        </p>
      </div>

      {/* Right Dark Navy Showcase Panel matching Stitch */}
      <div className="hidden lg:flex flex-col justify-between bg-navy-900 text-white p-12 relative overflow-hidden">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>Tamil Nadu Coordination Network</span>
          <span className="px-2.5 py-1 rounded-full bg-navy-800 border border-navy-700 text-slate-300">
            Coimbatore Demo
          </span>
        </div>

        <div className="my-auto text-center max-w-md mx-auto space-y-6">
          <div className="relative w-32 h-32 mx-auto flex items-center justify-center">
            <div className="absolute inset-0 rounded-full border border-brand-500/30 animate-pulse" />
            <div className="absolute inset-4 rounded-full border border-emerald-500/30" />
            <div className="w-16 h-16 rounded-2xl bg-brand-600/20 border border-brand-500/50 flex items-center justify-center shadow-lg">
              <ShieldCheck className="w-8 h-8 text-brand-400" />
            </div>
          </div>

          <h2 className="text-3xl font-extrabold tracking-tight">
            Every Second Matters. Every Resource Counts.
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Unified verification, ambulance dispatch, hospital bed referrals,
            volunteer coordination, and relief supply tracking across a single
            role-governed control plane.
          </p>
        </div>

        <div className="rounded-xl bg-navy-800/80 border border-navy-700 p-4 text-xs text-slate-300 flex items-start gap-3">
          <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <span>
            Security Notice: All operational endpoints enforce JWT authentication,
            strict role ownership rules, and append-only audit logging.
          </span>
        </div>
      </div>
    </div>
  );
}
