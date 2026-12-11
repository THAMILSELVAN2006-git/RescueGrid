import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Crosshair,
  FileText,
  Send,
  Trash2,
  Upload,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import DisclaimerBanner from '../../components/DisclaimerBanner';
import FormField from '../../components/FormField';
import MapPanel from '../../components/MapPanel';
import Modal from '../../components/Modal';
import { emergencyApi } from '../../api/emergencyApi';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  COIMBATORE_CENTER,
  EMERGENCY_CATEGORIES,
  TAMIL_NADU_DISTRICTS,
} from '../../utils/constants';

const INPUT_CLASS =
  'w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:border-brand-500';

export default function ReportEmergencyPage() {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    category: 'ROAD_ACCIDENT',
    district: user?.district || 'Coimbatore',
    contactPhone: user?.phone || '',
    description: '',
    address: '',
    landmark: '',
  });
  // [lng, lat]
  const [coords, setCoords] = useState([COIMBATORE_CENTER[1], COIMBATORE_CENTER[0]]);
  const [isSimulated, setIsSimulated] = useState(true);
  const [files, setFiles] = useState([]);
  const [consentChecked, setConsentChecked] = useState(false);
  const [geoModalOpen, setGeoModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleFileChange = (e) => {
    const selected = Array.from(e.target.files || []);
    const valid = [];
    for (const file of selected) {
      if (file.size > 5 * 1024 * 1024) {
        toast.error(`${file.name} exceeds 5 MB limit`);
        continue;
      }
      if (!['image/jpeg', 'image/png', 'application/pdf'].includes(file.type)) {
        toast.error(`${file.name}: Only JPG, PNG, or PDF allowed`);
        continue;
      }
      valid.push(file);
    }
    setFiles((prev) => [...prev, ...valid].slice(0, 5));
    e.target.value = '';
  };

  const handleUseCurrentLocation = () => {
    setGeoModalOpen(false);
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported by your browser');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords([
          Number(pos.coords.longitude.toFixed(6)),
          Number(pos.coords.latitude.toFixed(6)),
        ]);
        setIsSimulated(false);
        toast.success('Device location captured');
      },
      () => {
        toast.warning(
          'Location permission denied; keeping simulated Coimbatore pin'
        );
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!consentChecked) {
      toast.warning('Please confirm the prototype & 112 disclaimer checkbox');
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('category', form.category);
      fd.append('district', form.district);
      fd.append('contactPhone', form.contactPhone);
      fd.append('description', form.description);
      fd.append('address', form.address);
      fd.append('landmark', form.landmark);
      fd.append('coordinates', JSON.stringify(coords));
      fd.append('isLocationSimulated', String(isSimulated));
      files.forEach((f) => fd.append('attachments', f));

      const res = await emergencyApi.create(fd);
      toast.success(`Emergency submitted: ${res.emergency.requestId}`);
      navigate(`/citizen/requests/${res.emergency._id}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-5">
        <DisclaimerBanner compact />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Report an Emergency
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Provide accurate incident details and pin the location for
              operator verification.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
        >
          {/* Left Form Card */}
          <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField label="Emergency Type" htmlFor="em-cat" required>
                <select
                  id="em-cat"
                  value={form.category}
                  onChange={(e) =>
                    setForm({ ...form, category: e.target.value })
                  }
                  className={INPUT_CLASS}
                >
                  {EMERGENCY_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="District (Tamil Nadu)" htmlFor="em-dist" required>
                <select
                  id="em-dist"
                  value={form.district}
                  onChange={(e) =>
                    setForm({ ...form, district: e.target.value })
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
            </div>

            <FormField
              label="Contact Number"
              htmlFor="em-phone"
              hint="Shared only with verified emergency operators."
              required
            >
              <input
                id="em-phone"
                required
                value={form.contactPhone}
                onChange={(e) =>
                  setForm({ ...form, contactPhone: e.target.value })
                }
                placeholder="+91-98422-00000"
                className={INPUT_CLASS}
              />
            </FormField>

            <FormField label="Incident Description" htmlFor="em-desc" required>
              <textarea
                id="em-desc"
                rows={4}
                required
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                placeholder="Describe the situation, number of people affected, and immediate hazards..."
                className={INPUT_CLASS}
              />
            </FormField>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField label="Street Address" htmlFor="em-addr" required>
                <input
                  id="em-addr"
                  required
                  value={form.address}
                  onChange={(e) =>
                    setForm({ ...form, address: e.target.value })
                  }
                  placeholder="Avinashi Road, Peelamedu"
                  className={INPUT_CLASS}
                />
              </FormField>

              <FormField label="Nearest Landmark" htmlFor="em-landmark">
                <input
                  id="em-landmark"
                  value={form.landmark}
                  onChange={(e) =>
                    setForm({ ...form, landmark: e.target.value })
                  }
                  placeholder="Near Fun Republic Mall"
                  className={INPUT_CLASS}
                />
              </FormField>
            </div>

            {/* File Attachments */}
            <div className="space-y-2">
              <label
                htmlFor="em-files"
                className="block text-xs font-semibold text-slate-700"
              >
                Photo or Document Attachment (Optional)
              </label>
              <label
                htmlFor="em-files"
                className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 hover:bg-slate-100/70 px-4 py-5 cursor-pointer transition-colors"
              >
                <Upload className="w-5 h-5 text-slate-400 mb-1.5" />
                <span className="text-xs font-semibold text-slate-700">
                  Click to upload JPG, PNG, or PDF
                </span>
                <span className="text-[11px] text-slate-500 mt-0.5">
                  Max 5 MB per file, up to 5 files
                </span>
                <input
                  id="em-files"
                  type="file"
                  multiple
                  accept=".jpg,.jpeg,.png,.pdf"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>

              {files.length > 0 && (
                <ul className="space-y-1.5 pt-1">
                  {files.map((file, idx) => (
                    <li
                      key={`${file.name}-${idx}`}
                      className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                    >
                      <span className="inline-flex items-center gap-2 truncate">
                        <FileText className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <span className="truncate font-medium text-slate-800">
                          {file.name}
                        </span>
                        <span className="text-slate-400">
                          ({Math.round(file.size / 1024)} KB)
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setFiles((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label={`Remove ${file.name}`}
                        className="text-slate-400 hover:text-red-600 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Consent Checkbox */}
            <label className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50/60 border border-red-200 cursor-pointer">
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => setConsentChecked(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-red-600 focus:ring-red-500"
              />
              <span className="text-xs text-slate-700 leading-relaxed">
                I understand RescueGrid is a{' '}
                <strong>coordination prototype</strong> and{' '}
                <strong>not an official 112 emergency dispatch service</strong>.
                I consent to share these details with verified operators.
              </span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              {submitting ? 'Submitting Request...' : 'Submit Emergency Request'}
            </button>
          </div>

          {/* Right Map Pin Card */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Pin Incident Location
                  </h2>
                  <p className="text-xs text-slate-500">
                    Click on the map or use your device GPS (with consent).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setGeoModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-brand-50 text-brand-700 border border-brand-200 hover:bg-brand-100 shrink-0"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  Use My Location
                </button>
              </div>

              <MapPanel
                title="Incident Location Pin"
                center={[coords[1], coords[0]]}
                zoom={13}
                height="h-72"
                simulatedBadge={isSimulated}
                onPickLocation={([lng, lat]) => {
                  setCoords([Number(lng.toFixed(6)), Number(lat.toFixed(6))]);
                  setIsSimulated(true);
                }}
                markers={[
                  {
                    id: 'incident-pin',
                    type: 'emergency',
                    lat: coords[1],
                    lng: coords[0],
                    label: 'Pinned Incident Location',
                    sublabel: `${coords[1]}, ${coords[0]}`,
                    simulated: isSimulated,
                  },
                ]}
              />

              <div className="flex items-center justify-between text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                <span className="text-slate-600">
                  Selected Coordinates:{' '}
                  <strong className="font-mono text-slate-900">
                    {coords[1]}, {coords[0]}
                  </strong>
                </span>
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                    isSimulated
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {isSimulated ? 'Simulated Pin' : 'Device GPS'}
                </span>
              </div>
            </div>

            <div className="rounded-xl bg-slate-100 border border-slate-200 p-4 text-xs text-slate-600 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
              <span>
                Need immediate ambulance or police response in Tamil Nadu?
                Always call <strong>112</strong> or <strong>108</strong> directly.
              </span>
            </div>
          </div>
        </form>
      </div>

      {/* Geolocation Consent Modal */}
      <Modal
        open={geoModalOpen}
        onClose={() => setGeoModalOpen(false)}
        title="Location Access Consent"
        subtitle="Allow RescueGrid to read your current browser coordinates?"
        footer={
          <>
            <button
              type="button"
              onClick={() => setGeoModalOpen(false)}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            >
              Keep Map Pin
            </button>
            <button
              type="button"
              onClick={handleUseCurrentLocation}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-brand-600 text-white hover:bg-brand-700"
            >
              Allow Location Access
            </button>
          </>
        }
      >
        <p className="text-xs text-slate-600 leading-relaxed">
          Your browser will prompt for GPS coordinates to populate this
          emergency report. Coordinates are shared only with authorized
          operators handling your request.
        </p>
      </Modal>
    </DashboardLayout>
  );
}
