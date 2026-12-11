export const ROLES = {
  CITIZEN: 'CITIZEN',
  ADMIN: 'ADMIN',
  AMBULANCE: 'AMBULANCE',
  HOSPITAL: 'HOSPITAL',
  VOLUNTEER: 'VOLUNTEER',
  RESOURCE_MANAGER: 'RESOURCE_MANAGER',
};

export const ROLE_LABELS = {
  CITIZEN: 'Citizen',
  ADMIN: 'Emergency Operator / Admin',
  AMBULANCE: 'Ambulance Team',
  HOSPITAL: 'Hospital Admin',
  VOLUNTEER: 'Volunteer',
  RESOURCE_MANAGER: 'Resource Manager',
};

export const ROLE_HOME_ROUTES = {
  CITIZEN: '/citizen/requests',
  ADMIN: '/admin/dashboard',
  AMBULANCE: '/ambulance/dashboard',
  HOSPITAL: '/hospital/dashboard',
  VOLUNTEER: '/volunteer/dashboard',
  RESOURCE_MANAGER: '/resource/dashboard',
};

export const TAMIL_NADU_DISTRICTS = [
  'Coimbatore',
  'Chennai',
  'Madurai',
  'Tiruchirappalli',
  'Salem',
  'Tiruppur',
  'Erode',
  'Vellore',
  'Thoothukudi',
  'Thanjavur',
  'Tirunelveli',
  'Dindigul',
  'Kanyakumari',
  'Nilgiris',
];

export const EMERGENCY_CATEGORIES = [
  { value: 'ROAD_ACCIDENT', label: 'Road Accident' },
  { value: 'FIRE', label: 'Fire' },
  { value: 'MEDICAL', label: 'Medical Emergency' },
  { value: 'FLOOD', label: 'Flood / Waterlogging' },
  { value: 'NATURAL_DISASTER', label: 'Natural Disaster' },
  { value: 'OTHER', label: 'Other' },
];

export const PRIORITY_LEVELS = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

export const EMERGENCY_STATUSES = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'VERIFIED',
  'RESOURCE_ASSIGNED',
  'IN_PROGRESS',
  'RESOLVED',
  'REJECTED',
];

export const VOLUNTEER_SKILLS = [
  { value: 'FIRST_AID', label: 'First Aid' },
  { value: 'FOOD_DISTRIBUTION', label: 'Food Distribution' },
  { value: 'TRANSPORT', label: 'Transport Support' },
  { value: 'RESCUE', label: 'Rescue Operations' },
  { value: 'RELIEF_OPS', label: 'Relief Operations' },
];

export const DEMO_QUICK_ACCOUNTS = [
  { label: 'Emergency Operator / Admin (Command Center)', email: 'admin@rescuegrid.in', role: 'ADMIN' },
  { label: 'Citizen (Karthik Subramanian)', email: 'citizen1@rescuegrid.in', role: 'CITIZEN' },
  { label: 'Ambulance Team (AMB-CBE-01)', email: 'ambulance1@rescuegrid.in', role: 'AMBULANCE' },
  { label: 'Hospital Admin (PSG Demo Hospital)', email: 'hospital1@rescuegrid.in', role: 'HOSPITAL' },
  { label: 'Volunteer (Nandhini Rajendran)', email: 'volunteer1@rescuegrid.in', role: 'VOLUNTEER' },
  { label: 'Resource Manager (Central Relief Depot)', email: 'resource@rescuegrid.in', role: 'RESOURCE_MANAGER' },
];

export const COIMBATORE_CENTER = [11.0168, 76.9558]; // [lat, lng] for Leaflet

export function formatEnum(val) {
  if (!val) return '';
  return String(val)
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function formatDateTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export function formatRelativeTime(value) {
  if (!value) return '—';
  const diffMs = Date.now() - new Date(value).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}
