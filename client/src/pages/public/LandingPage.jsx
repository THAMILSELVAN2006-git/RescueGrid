import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Ambulance,
  ArrowRight,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  Lock,
  Package,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import PublicLayout from '../../layouts/PublicLayout';
import MapPanel from '../../components/MapPanel';

const DEMO_TN_MARKERS = [
  {
    id: 'coimbatore',
    type: 'emergency',
    lat: 11.0168,
    lng: 76.9558,
    label: 'Coimbatore Command Hub',
    sublabel: 'Primary Simulation City (Demo Dataset)',
    simulated: true,
  },
  {
    id: 'chennai',
    type: 'hospital',
    lat: 13.0827,
    lng: 80.2707,
    label: 'Chennai Regional Node',
    sublabel: 'Illustrative Tamil Nadu marker',
    simulated: true,
  },
  {
    id: 'madurai',
    type: 'ambulance',
    lat: 9.9252,
    lng: 78.1198,
    label: 'Madurai Regional Node',
    sublabel: 'Illustrative Tamil Nadu marker',
    simulated: true,
  },
];

const WORKFLOW_STEPS = [
  {
    num: '1. Report Emergency',
    desc: 'Citizens submit incident category, address, landmark, pin-drop coordinates, and optional attachments.',
    icon: AlertCircle,
  },
  {
    num: '2. Verify Request',
    desc: 'Human operators review, verify authenticity, assign priority, and maintain internal notes.',
    icon: ClipboardCheck,
  },
  {
    num: '3. Allocate Resources',
    desc: 'Operators choose from geospatial suggestions to assign ambulances, hospital referrals, and volunteers.',
    icon: Radio,
  },
  {
    num: '4. Track Response',
    desc: 'Real-time Socket.IO status updates keep citizens, units, and command center synchronized.',
    icon: CheckCircle2,
  },
];

const CAPABILITIES = [
  {
    title: 'Emergency Reporting',
    desc: 'Mobile-friendly intake with map pin selection, consent-based GPS, and photo/PDF evidence.',
    icon: AlertCircle,
    accent: 'text-red-600 bg-red-50',
  },
  {
    title: 'Ambulance Coordination',
    desc: 'Accept/decline workflows, atomic double-booking protection, and simulated unit tracking.',
    icon: Ambulance,
    accent: 'text-brand-600 bg-blue-50',
  },
  {
    title: 'Hospital Availability',
    desc: 'Track emergency & ICU beds with mandatory update timestamps and stale-data warnings.',
    icon: Building2,
    accent: 'text-emerald-600 bg-emerald-50',
  },
  {
    title: 'Volunteer Network',
    desc: 'Skill-matched task dispatch for first aid, rescue, transport, and relief distribution.',
    icon: Users,
    accent: 'text-amber-600 bg-amber-50',
  },
  {
    title: 'Resource Management',
    desc: 'Depot inventory tracking with low-stock alerts and transactional supply dispatch logs.',
    icon: Package,
    accent: 'text-indigo-600 bg-indigo-50',
  },
];

export default function LandingPage() {
  return (
    <PublicLayout>
      {/* Hero Section */}
      <section className="bg-white border-b border-slate-200 py-12 lg:py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-6">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 text-brand-700 border border-blue-200 text-xs font-semibold">
              TAMIL NADU EMERGENCY COORDINATION PROTOTYPE
            </span>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-900 tracking-tight leading-[1.15]">
              Coordinating Emergency Response. Saving Valuable Time.
            </h1>

            <p className="text-base text-slate-600 leading-relaxed max-w-xl">
              RescueGrid connects citizens, verified emergency operators,
              ambulance teams, hospitals, volunteers, and resource managers across
              Tamil Nadu in one structured coordination workspace.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/citizen/report"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold bg-red-600 text-white hover:bg-red-700 shadow-sm"
              >
                <AlertCircle className="w-4 h-4" />
                Report an Emergency
              </Link>
              <a
                href="#how-it-works"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              >
                Explore Platform
                <ArrowRight className="w-4 h-4" />
              </a>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-2 max-w-lg">
              <div className="rounded-xl border border-slate-200 p-3.5 bg-slate-50/70">
                <p className="text-xl font-extrabold text-slate-900">100%</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Operator Verified
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-3.5 bg-slate-50/70">
                <p className="text-xl font-extrabold text-slate-900">6 Roles</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Coordinated Access
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-3.5 bg-slate-50/70">
                <p className="text-xl font-extrabold text-emerald-700">Demo</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Coimbatore Dataset
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <MapPanel
              title="Tamil Nadu Coordination Preview (Illustrative)"
              center={[11.1271, 78.6569]}
              zoom={7}
              height="h-80"
              markers={DEMO_TN_MARKERS}
              simulatedBadge
            />
          </div>
        </div>
      </section>

      {/* How RescueGrid Works */}
      <section id="how-it-works" className="py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold text-slate-900">
              How RescueGrid Works
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              A four-stage human-verified coordination workflow designed to
              verify incidents and allocate available responders transparently.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {WORKFLOW_STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.num}
                  className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm"
                >
                  <div className="w-10 h-10 rounded-lg bg-blue-50 text-brand-600 flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {step.num}
                  </h3>
                  <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                    {step.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Platform Capabilities */}
      <section
        id="capabilities"
        className="py-14 px-4 sm:px-6 lg:px-8 bg-white border-y border-slate-200"
      >
        <div className="max-w-7xl mx-auto">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold text-slate-900">
              Platform Capabilities
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Purpose-built workspaces for every stakeholder in the emergency
              response chain.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {CAPABILITIES.map((cap) => {
              const Icon = cap.icon;
              return (
                <div
                  key={cap.title}
                  className="rounded-xl border border-slate-200 p-5 bg-slate-50/40 hover:bg-white hover:shadow-sm transition-all"
                >
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center mb-3.5 ${cap.accent}`}
                  >
                    <Icon className="w-4.5 h-4.5" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {cap.title}
                  </h3>
                  <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                    {cap.desc}
                  </p>
                </div>
              );
            })}

            {/* Dark Navy Command Center Card matching Stitch */}
            <div className="rounded-xl bg-navy-900 text-white p-5 flex flex-col justify-between shadow-md">
              <div>
                <div className="w-9 h-9 rounded-lg bg-brand-600 text-white flex items-center justify-center mb-3.5">
                  <ShieldAlert className="w-4.5 h-4.5" />
                </div>
                <h3 className="text-sm font-bold">Command Center</h3>
                <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">
                  Real-time operational overview with live KPIs, geospatial
                  suggestions, verification controls, and audit logging.
                </p>
              </div>
              <Link
                to="/login"
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-brand-400 hover:text-white"
              >
                Open Operator Portal
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Trust, Verification & Disclaimer */}
      <section id="trust-safety" className="py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-5">
            <h2 className="text-2xl font-bold text-slate-900">
              Trust, Verification &amp; Accountability
            </h2>
            <p className="text-sm text-slate-600">
              Every action inside RescueGrid is governed by role-based access
              control and recorded in an append-only audit trail.
            </p>

            <div className="space-y-3">
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div className="text-xs text-slate-600">
                  <strong className="text-slate-900">
                    Verified Operators &amp; Organizations:
                  </strong>{' '}
                  Hospitals, ambulance teams, volunteers, and resource managers
                  undergo admin verification before receiving operational access.
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Lock className="w-5 h-5 text-brand-600 shrink-0 mt-0.5" />
                <div className="text-xs text-slate-600">
                  <strong className="text-slate-900">
                    Privacy-First Resource Sharing:
                  </strong>{' '}
                  Resource Managers track supply inventory and dispatch without
                  accessing citizen/patient personal contact details.
                </div>
              </div>
              <div className="flex items-start gap-3">
                <FileCheck2 className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
                <div className="text-xs text-slate-600">
                  <strong className="text-slate-900">
                    Transparent Availability:
                  </strong>{' '}
                  Hospital bed counts always show last-updated timestamps and
                  visibly flag stale records.
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-amber-50 border border-amber-200 rounded-2xl p-6 space-y-3">
            <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
              <ShieldAlert className="w-5 h-5 text-amber-600" />
              Important Prototype Disclaimer
            </div>
            <p className="text-xs text-amber-900/90 leading-relaxed">
              RescueGrid is a coordination software prototype built for
              demonstration in Coimbatore, Tamil Nadu. It is{' '}
              <strong>NOT</strong> a replacement for India&apos;s{' '}
              <strong>112</strong> emergency helpline or an official government
              ambulance dispatch system. All demo coordinates and hospital
              bed counts are simulated.
            </p>
            <div className="pt-2 flex flex-wrap gap-2">
              <Link
                to="/onboarding"
                className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-amber-900 text-white hover:bg-amber-950"
              >
                Register Organization
              </Link>
              <Link
                to="/register"
                className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-amber-300 bg-white text-amber-900 hover:bg-amber-100/50"
              >
                Citizen Sign Up
              </Link>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
