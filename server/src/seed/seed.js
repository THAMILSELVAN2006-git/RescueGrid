const bcrypt = require('bcrypt');
const { connectDB, disconnectDB } = require('../config/db');
const {
  Counter,
  User,
  EmergencyRequest,
  Ambulance,
  Hospital,
  Volunteer,
  VolunteerTask,
  Assignment,
  ResourceItem,
  ResourceTransaction,
  Notification,
  AuditLog,
} = require('../models');
const { getNextRequestId } = require('../services/counterService');
const {
  ROLES,
  VERIFICATION_STATUS,
  EMERGENCY_CATEGORIES,
  PRIORITY_LEVELS,
  EMERGENCY_STATUS,
  AMBULANCE_STATUS,
  VOLUNTEER_SKILLS,
  VOLUNTEER_TASK_STATUS,
  ASSIGNMENT_STATUS,
  REFERRAL_STATUS,
  RESOURCE_TRANSACTION_TYPE,
} = require('../utils/constants');

const DEMO_PASSWORD = 'Password@123';

async function seed() {
  await connectDB();

  // Clear existing data in dependency-safe order
  await Promise.all([
    Counter.deleteMany({}),
    User.deleteMany({}),
    EmergencyRequest.deleteMany({}),
    Ambulance.deleteMany({}),
    Hospital.deleteMany({}),
    Volunteer.deleteMany({}),
    VolunteerTask.deleteMany({}),
    Assignment.deleteMany({}),
    ResourceItem.deleteMany({}),
    ResourceTransaction.deleteMany({}),
    Notification.deleteMany({}),
    AuditLog.collection.deleteMany({}),
  ]);

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  // 1. Users
  const admin = await User.create({
    name: 'Arjun Nair (Emergency Operator)',
    email: 'admin@rescuegrid.in',
    phone: '+91-98422-10001',
    passwordHash,
    role: ROLES.ADMIN,
    district: 'Coimbatore',
    address: 'District Collectorate Command Center, Coimbatore',
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
  });

  const citizens = await User.insertMany([
    {
      name: 'Karthik Subramanian',
      email: 'citizen1@rescuegrid.in',
      phone: '+91-98422-20001',
      passwordHash,
      role: ROLES.CITIZEN,
      district: 'Coimbatore',
      address: 'RS Puram, Coimbatore',
      verificationStatus: VERIFICATION_STATUS.VERIFIED,
    },
    {
      name: 'Divya Bharathi',
      email: 'citizen2@rescuegrid.in',
      phone: '+91-98422-20002',
      passwordHash,
      role: ROLES.CITIZEN,
      district: 'Coimbatore',
      address: 'Gandhipuram, Coimbatore',
      verificationStatus: VERIFICATION_STATUS.VERIFIED,
    },
    {
      name: 'Senthil Kumar',
      email: 'citizen3@rescuegrid.in',
      phone: '+91-98422-20003',
      passwordHash,
      role: ROLES.CITIZEN,
      district: 'Coimbatore',
      address: 'Peelamedu, Coimbatore',
      verificationStatus: VERIFICATION_STATUS.VERIFIED,
    },
  ]);

  const resourceManager = await User.create({
    name: 'Meenakshi Sundaram',
    email: 'resource@rescuegrid.in',
    phone: '+91-98422-60001',
    passwordHash,
    role: ROLES.RESOURCE_MANAGER,
    district: 'Coimbatore',
    address: 'SIDCO Central Relief Depot, Kurichi, Coimbatore',
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    organizationDetails: {
      organizationName: 'Coimbatore Central Relief Depot (Simulated)',
      warehouseCode: 'DEPOT-CBE-01',
    },
  });

  // 2. Ambulance users + 5 Ambulance units (Coimbatore simulated coordinates)
  const ambulanceDefs = [
    {
      email: 'ambulance1@rescuegrid.in',
      userName: 'AMB-CBE-01 Lead (Ravi)',
      phone: '+91-98422-30001',
      unitId: 'AMB-CBE-01',
      registrationNumber: 'TN-37-RG-1001',
      serviceArea: 'Gandhipuram & RS Puram',
      status: AMBULANCE_STATUS.AVAILABLE,
      coords: [76.9616, 11.0183],
      team: [
        { name: 'Ravi Shankar', phone: '+91-98422-30001', role: 'Driver' },
        { name: 'Anitha M', phone: '+91-98422-30101', role: 'EMT Paramedic' },
      ],
    },
    {
      email: 'ambulance2@rescuegrid.in',
      userName: 'AMB-CBE-02 Lead (Prakash)',
      phone: '+91-98422-30002',
      unitId: 'AMB-CBE-02',
      registrationNumber: 'TN-37-RG-1002',
      serviceArea: 'Peelamedu & Avinashi Road',
      status: AMBULANCE_STATUS.AVAILABLE,
      coords: [77.0028, 11.0283],
      team: [
        { name: 'Prakash V', phone: '+91-98422-30002', role: 'Driver' },
        { name: 'Deepak K', phone: '+91-98422-30102', role: 'EMT Paramedic' },
      ],
    },
    {
      email: 'ambulance3@rescuegrid.in',
      userName: 'AMB-CBE-03 Lead (Suresh)',
      phone: '+91-98422-30003',
      unitId: 'AMB-CBE-03',
      registrationNumber: 'TN-37-RG-1003',
      serviceArea: 'Ukkadam & Singanallur',
      status: AMBULANCE_STATUS.ASSIGNED,
      coords: [76.9631, 10.9905],
      team: [
        { name: 'Suresh Babu', phone: '+91-98422-30003', role: 'Driver' },
        { name: 'Kavitha R', phone: '+91-98422-30103', role: 'EMT Paramedic' },
      ],
    },
    {
      email: 'ambulance4@rescuegrid.in',
      userName: 'AMB-CBE-04 Lead (Murugan)',
      phone: '+91-98422-30004',
      unitId: 'AMB-CBE-04',
      registrationNumber: 'TN-37-RG-1004',
      serviceArea: 'Saibaba Colony & Mettupalayam Rd',
      status: AMBULANCE_STATUS.ON_SCENE,
      coords: [76.9438, 11.0268],
      team: [
        { name: 'Murugan S', phone: '+91-98422-30004', role: 'Driver' },
        { name: 'Lakshmi N', phone: '+91-98422-30104', role: 'Critical Care Nurse' },
      ],
    },
    {
      email: 'ambulance5@rescuegrid.in',
      userName: 'AMB-CBE-05 Lead (Vignesh)',
      phone: '+91-98422-30005',
      unitId: 'AMB-CBE-05',
      registrationNumber: 'TN-37-RG-1005',
      serviceArea: 'Podanur & Pollachi Road',
      status: AMBULANCE_STATUS.OUT_OF_SERVICE,
      coords: [76.9885, 10.9641],
      team: [
        { name: 'Vignesh P', phone: '+91-98422-30005', role: 'Driver' },
      ],
    },
  ];

  const ambulances = [];
  for (const def of ambulanceDefs) {
    const user = await User.create({
      name: def.userName,
      email: def.email,
      phone: def.phone,
      passwordHash,
      role: ROLES.AMBULANCE,
      district: 'Coimbatore',
      address: `${def.serviceArea}, Coimbatore`,
      verificationStatus: VERIFICATION_STATUS.VERIFIED,
    });
    const amb = await Ambulance.create({
      unitId: def.unitId,
      registrationNumber: def.registrationNumber,
      serviceArea: def.serviceArea,
      district: 'Coimbatore',
      team: def.team,
      status: def.status,
      location: { type: 'Point', coordinates: def.coords },
      isLocationSimulated: true,
      locationUpdatedAt: new Date(),
      owner: user._id,
    });
    user.organizationRef = amb._id;
    user.organizationModel = 'Ambulance';
    await user.save();
    ambulances.push(amb);
  }

  // 3. Hospital users + 4 Hospitals (1 intentionally stale > 6 hours)
  const now = Date.now();
  const hospitalDefs = [
    {
      email: 'hospital1@rescuegrid.in',
      userName: 'PSG Demo Hospital Admin',
      name: 'PSG Demo Hospital, Peelamedu',
      registrationNumber: 'TN-HOSP-CBE-001',
      address: 'Avinashi Road, Peelamedu, Coimbatore 641004',
      phone: '+91-422-2570170',
      coords: [77.0025, 11.0186],
      capacity: { totalBeds: 300, availableBeds: 48, icuAvailable: 10, emergencyBeds: 16 },
      capacityUpdatedAt: new Date(now - 25 * 60 * 1000), // 25 mins ago
    },
    {
      email: 'hospital2@rescuegrid.in',
      userName: 'KMCH Demo Center Admin',
      name: 'KMCH Demo Medical Center',
      registrationNumber: 'TN-HOSP-CBE-002',
      address: 'Avinashi Road, Civil Aerodrome Post, Coimbatore 641014',
      phone: '+91-422-4323800',
      coords: [77.0405, 11.0419],
      capacity: { totalBeds: 260, availableBeds: 34, icuAvailable: 8, emergencyBeds: 12 },
      capacityUpdatedAt: new Date(now - 45 * 60 * 1000),
    },
    {
      email: 'hospital3@rescuegrid.in',
      userName: 'Ganga Demo Trauma Center',
      name: 'Ganga Demo Trauma & Emergency Center',
      registrationNumber: 'TN-HOSP-CBE-003',
      address: 'Mettupalayam Road, Saibaba Colony, Coimbatore 641043',
      phone: '+91-422-2485000',
      coords: [76.9491, 11.0235],
      capacity: { totalBeds: 180, availableBeds: 22, icuAvailable: 5, emergencyBeds: 9 },
      capacityUpdatedAt: new Date(now - 90 * 60 * 1000),
    },
    {
      email: 'hospital4@rescuegrid.in',
      userName: 'CMCH Demo General Hospital',
      name: 'Coimbatore Medical College Demo Hospital',
      registrationNumber: 'TN-HOSP-CBE-004',
      address: 'Trichy Road, Near Railway Station, Coimbatore 641018',
      phone: '+91-422-2301393',
      coords: [76.9702, 10.9963],
      capacity: { totalBeds: 420, availableBeds: 64, icuAvailable: 12, emergencyBeds: 18 },
      // Intentionally stale (> 6 hours) to showcase stale-data warning
      capacityUpdatedAt: new Date(now - 10 * 60 * 60 * 1000),
    },
  ];

  const hospitals = [];
  for (const def of hospitalDefs) {
    const user = await User.create({
      name: def.userName,
      email: def.email,
      phone: def.phone,
      passwordHash,
      role: ROLES.HOSPITAL,
      district: 'Coimbatore',
      address: def.address,
      verificationStatus: VERIFICATION_STATUS.VERIFIED,
    });
    const hosp = await Hospital.create({
      name: def.name,
      registrationNumber: def.registrationNumber,
      district: 'Coimbatore',
      address: def.address,
      phone: def.phone,
      verificationStatus: VERIFICATION_STATUS.VERIFIED,
      location: { type: 'Point', coordinates: def.coords },
      isLocationSimulated: true,
      capacity: def.capacity,
      capacityUpdatedAt: def.capacityUpdatedAt,
      owner: user._id,
    });
    user.organizationRef = hosp._id;
    user.organizationModel = 'Hospital';
    await user.save();
    hospitals.push(hosp);
  }

  // 4. 5 Volunteers with skills
  const volunteerDefs = [
    {
      email: 'volunteer1@rescuegrid.in',
      name: 'Nandhini Rajendran',
      phone: '+91-98422-50001',
      serviceArea: 'RS Puram & Race Course',
      skills: [VOLUNTEER_SKILLS.FIRST_AID, VOLUNTEER_SKILLS.RESCUE],
      isAvailable: true,
    },
    {
      email: 'volunteer2@rescuegrid.in',
      name: 'Harish Balakrishnan',
      phone: '+91-98422-50002',
      serviceArea: 'Peelamedu & Singanallur',
      skills: [VOLUNTEER_SKILLS.TRANSPORT, VOLUNTEER_SKILLS.RELIEF_OPS],
      isAvailable: true,
    },
    {
      email: 'volunteer3@rescuegrid.in',
      name: 'Priya Dharshini',
      phone: '+91-98422-50003',
      serviceArea: 'Gandhipuram & Town Hall',
      skills: [VOLUNTEER_SKILLS.FIRST_AID, VOLUNTEER_SKILLS.FOOD_DISTRIBUTION],
      isAvailable: true,
    },
    {
      email: 'volunteer4@rescuegrid.in',
      name: 'Gowtham Natarajan',
      phone: '+91-98422-50004',
      serviceArea: 'Ukkadam & Kuniyamuthur',
      skills: [VOLUNTEER_SKILLS.RESCUE, VOLUNTEER_SKILLS.TRANSPORT],
      isAvailable: false,
    },
    {
      email: 'volunteer5@rescuegrid.in',
      name: 'Swathi Mohan',
      phone: '+91-98422-50005',
      serviceArea: 'Saravanampatti & Kalapatti',
      skills: [VOLUNTEER_SKILLS.FOOD_DISTRIBUTION, VOLUNTEER_SKILLS.RELIEF_OPS],
      isAvailable: true,
    },
  ];

  const volunteers = [];
  for (const def of volunteerDefs) {
    const user = await User.create({
      name: def.name,
      email: def.email,
      phone: def.phone,
      passwordHash,
      role: ROLES.VOLUNTEER,
      district: 'Coimbatore',
      address: `${def.serviceArea}, Coimbatore`,
      verificationStatus: VERIFICATION_STATUS.VERIFIED,
    });
    const vol = await Volunteer.create({
      user: user._id,
      district: 'Coimbatore',
      serviceArea: def.serviceArea,
      skills: def.skills,
      verificationStatus: VERIFICATION_STATUS.VERIFIED,
      isAvailable: def.isAvailable,
    });
    user.organizationRef = vol._id;
    user.organizationModel = 'Volunteer';
    await user.save();
    volunteers.push(vol);
  }

  // 5. 10 Resource Items (mix of AVAILABLE, LOW, OUT)
  const resourceDefs = [
    { name: 'Trauma First-Aid Kits', category: 'MEDICAL_SUPPLIES', quantity: 85, unit: 'kits', storageLocation: 'SIDCO Central Depot - Bay A1', minThreshold: 20 },
    { name: 'Portable Oxygen Cylinders (10L)', category: 'MEDICAL_SUPPLIES', quantity: 9, unit: 'cylinders', storageLocation: 'SIDCO Central Depot - Bay A2', minThreshold: 12 },
    { name: 'Emergency IV Fluid Packs', category: 'MEDICAL_SUPPLIES', quantity: 140, unit: 'packs', storageLocation: 'Peelamedu Medical Cache', minThreshold: 30 },
    { name: 'Sterile Burn Dressing Kits', category: 'MEDICAL_SUPPLIES', quantity: 6, unit: 'kits', storageLocation: 'Gandhipuram Hub', minThreshold: 10 },
    { name: 'Packaged Drinking Water (20L Cans)', category: 'FOOD_WATER', quantity: 220, unit: 'cans', storageLocation: 'Ukkadam Relief Store', minThreshold: 50 },
    { name: 'High-Energy Meal Ration Packs', category: 'FOOD_WATER', quantity: 35, unit: 'boxes', storageLocation: 'Ukkadam Relief Store', minThreshold: 40 },
    { name: 'Hydraulic Rescue Cutter Set', category: 'RESCUE_GEAR', quantity: 4, unit: 'sets', storageLocation: 'Fire & Rescue Annex, Race Course', minThreshold: 2 },
    { name: 'Inflatable Flood Rescue Rafts', category: 'RESCUE_GEAR', quantity: 0, unit: 'rafts', storageLocation: 'Singanallur Boat Shed', minThreshold: 3 },
    { name: 'Heavy-Duty Tarpaulin & Relief Tents', category: 'SHELTER', quantity: 48, unit: 'units', storageLocation: 'SIDCO Central Depot - Bay C1', minThreshold: 15 },
    { name: 'Portable 5kVA Backup Generators', category: 'FUEL_POWER', quantity: 5, unit: 'units', storageLocation: 'SIDCO Central Depot - Bay D1', minThreshold: 5 },
  ];

  const resourceItems = [];
  for (const def of resourceDefs) {
    const item = await ResourceItem.create({
      ...def,
      district: 'Coimbatore',
      managedBy: resourceManager._id,
    });
    resourceItems.push(item);

    await ResourceTransaction.create({
      item: item._id,
      type: RESOURCE_TRANSACTION_TYPE.ADD,
      quantity: Math.max(def.quantity, 1),
      destination: def.storageLocation,
      notes: 'Initial simulated depot inventory baseline',
      performedBy: resourceManager._id,
    });
  }

  // 6. 8 Emergencies across ALL statuses (SUBMITTED, UNDER_REVIEW, VERIFIED, RESOURCE_ASSIGNED, IN_PROGRESS, RESOLVED, REJECTED)
  const emergencyDefs = [
    {
      reportedBy: citizens[0]._id,
      category: EMERGENCY_CATEGORIES.ROAD_ACCIDENT,
      description: 'Multi-vehicle collision near Avinashi Flyover Peelamedu junction. Two motorists reported injured, traffic lane partially blocked.',
      contactPhone: citizens[0].phone,
      address: 'Avinashi Road Flyover Approach, Peelamedu, Coimbatore',
      landmark: 'Near Fun Republic Mall',
      coords: [77.0112, 11.0245],
      priority: PRIORITY_LEVELS.CRITICAL,
      status: EMERGENCY_STATUS.VERIFIED,
      verifiedBy: admin._id,
      timeline: [
        { status: EMERGENCY_STATUS.SUBMITTED, by: citizens[0]._id, note: 'Citizen submitted emergency report', at: new Date(now - 50 * 60 * 1000) },
        { status: EMERGENCY_STATUS.UNDER_REVIEW, by: admin._id, note: 'Operator opened incident for verification', at: new Date(now - 45 * 60 * 1000) },
        { status: EMERGENCY_STATUS.VERIFIED, by: admin._id, note: 'Verified via caller follow-up; ready for ambulance & hospital referral', at: new Date(now - 40 * 60 * 1000) },
      ],
    },
    {
      reportedBy: citizens[1]._id,
      category: EMERGENCY_CATEGORIES.FIRE,
      description: 'Electrical short-circuit smoke reported inside a textile warehouse store room near Town Hall market lane.',
      contactPhone: citizens[1].phone,
      address: 'Big Bazaar Street, Town Hall, Coimbatore',
      landmark: 'Opposite Clock Tower',
      coords: [76.9602, 10.9968],
      priority: PRIORITY_LEVELS.HIGH,
      status: EMERGENCY_STATUS.SUBMITTED,
      timeline: [
        { status: EMERGENCY_STATUS.SUBMITTED, by: citizens[1]._id, note: 'Citizen submitted emergency report', at: new Date(now - 12 * 60 * 1000) },
      ],
    },
    {
      reportedBy: citizens[2]._id,
      category: EMERGENCY_CATEGORIES.MEDICAL,
      description: 'Elderly resident experiencing acute chest discomfort and breathlessness near Gandhipuram Cross Cut Road.',
      contactPhone: citizens[2].phone,
      address: '100 Feet Road, Gandhipuram, Coimbatore',
      landmark: 'Near Central Bus Stand',
      coords: [76.9674, 11.0195],
      priority: PRIORITY_LEVELS.CRITICAL,
      status: EMERGENCY_STATUS.RESOURCE_ASSIGNED,
      verifiedBy: admin._id,
      timeline: [
        { status: EMERGENCY_STATUS.SUBMITTED, by: citizens[2]._id, note: 'Citizen submitted medical emergency', at: new Date(now - 35 * 60 * 1000) },
        { status: EMERGENCY_STATUS.VERIFIED, by: admin._id, note: 'Verified critical medical priority', at: new Date(now - 30 * 60 * 1000) },
        { status: EMERGENCY_STATUS.RESOURCE_ASSIGNED, by: admin._id, note: 'Assigned AMB-CBE-03 and referred to PSG Demo Hospital', at: new Date(now - 25 * 60 * 1000) },
      ],
    },
    {
      reportedBy: citizens[0]._id,
      category: EMERGENCY_CATEGORIES.ROAD_ACCIDENT,
      description: 'Two-wheeler skid near Saibaba Colony junction due to oil spill on wet road; rider conscious with leg injury.',
      contactPhone: citizens[0].phone,
      address: 'Mettupalayam Road, Saibaba Colony, Coimbatore',
      landmark: 'Near Saibaba Koil Stop',
      coords: [76.9465, 11.0251],
      priority: PRIORITY_LEVELS.HIGH,
      status: EMERGENCY_STATUS.IN_PROGRESS,
      verifiedBy: admin._id,
      timeline: [
        { status: EMERGENCY_STATUS.SUBMITTED, by: citizens[0]._id, note: 'Citizen reported road accident', at: new Date(now - 75 * 60 * 1000) },
        { status: EMERGENCY_STATUS.VERIFIED, by: admin._id, note: 'Verified with caller', at: new Date(now - 70 * 60 * 1000) },
        { status: EMERGENCY_STATUS.RESOURCE_ASSIGNED, by: admin._id, note: 'Assigned AMB-CBE-04 & Ganga Demo Trauma Center', at: new Date(now - 62 * 60 * 1000) },
        { status: EMERGENCY_STATUS.IN_PROGRESS, by: admin._id, note: 'Ambulance AMB-CBE-04 arrived on scene', at: new Date(now - 42 * 60 * 1000) },
      ],
    },
    {
      reportedBy: citizens[1]._id,
      category: EMERGENCY_CATEGORIES.FLOOD,
      description: 'Heavy waterlogging blocking low-lying residential street near Ukkadam Lake bund after evening downpour.',
      contactPhone: citizens[1].phone,
      address: 'Perur Bypass Link, Ukkadam, Coimbatore',
      landmark: 'Near Ukkadam Tank Bund',
      coords: [76.9571, 10.9879],
      priority: PRIORITY_LEVELS.MEDIUM,
      status: EMERGENCY_STATUS.UNDER_REVIEW,
      timeline: [
        { status: EMERGENCY_STATUS.SUBMITTED, by: citizens[1]._id, note: 'Citizen reported localized flooding', at: new Date(now - 95 * 60 * 1000) },
        { status: EMERGENCY_STATUS.UNDER_REVIEW, by: admin._id, note: 'Checking drainage clearance crew availability', at: new Date(now - 80 * 60 * 1000) },
      ],
    },
    {
      reportedBy: citizens[2]._id,
      category: EMERGENCY_CATEGORIES.NATURAL_DISASTER,
      description: 'Large avenue tree uprooted across Race Course walking track perimeter, blocking two-lane traffic.',
      contactPhone: citizens[2].phone,
      address: 'Race Course Road, Gopalapuram, Coimbatore',
      landmark: 'Near Cosmopolitan Club',
      coords: [76.9766, 11.0021],
      priority: PRIORITY_LEVELS.MEDIUM,
      status: EMERGENCY_STATUS.RESOLVED,
      verifiedBy: admin._id,
      resolvedBy: admin._id,
      timeline: [
        { status: EMERGENCY_STATUS.SUBMITTED, by: citizens[2]._id, note: 'Citizen reported fallen tree', at: new Date(now - 6 * 60 * 60 * 1000) },
        { status: EMERGENCY_STATUS.VERIFIED, by: admin._id, note: 'Verified road obstruction', at: new Date(now - 5.5 * 60 * 60 * 1000) },
        { status: EMERGENCY_STATUS.IN_PROGRESS, by: admin._id, note: 'Volunteer rescue & municipal clearing active', at: new Date(now - 4.5 * 60 * 60 * 1000) },
        { status: EMERGENCY_STATUS.RESOLVED, by: admin._id, note: 'Road cleared and traffic restored', at: new Date(now - 3 * 60 * 60 * 1000) },
      ],
    },
    {
      reportedBy: citizens[0]._id,
      category: EMERGENCY_CATEGORIES.OTHER,
      description: 'Duplicate test report submitted for earlier Race Course tree incident.',
      contactPhone: citizens[0].phone,
      address: 'Race Course Road, Coimbatore',
      landmark: 'Near Police Commissioner Office',
      coords: [76.9749, 11.0012],
      priority: PRIORITY_LEVELS.LOW,
      status: EMERGENCY_STATUS.REJECTED,
      rejectionReason: 'Duplicate report of an already resolved incident',
      timeline: [
        { status: EMERGENCY_STATUS.SUBMITTED, by: citizens[0]._id, note: 'Submitted report', at: new Date(now - 5 * 60 * 60 * 1000) },
        { status: EMERGENCY_STATUS.REJECTED, by: admin._id, note: 'Marked duplicate and closed', at: new Date(now - 4.8 * 60 * 60 * 1000) },
      ],
    },
    {
      reportedBy: citizens[1]._id,
      category: EMERGENCY_CATEGORIES.MEDICAL,
      description: 'Factory worker fainted due to heat exhaustion near Singanallur industrial estate.',
      contactPhone: citizens[1].phone,
      address: 'Trichy Road, Singanallur, Coimbatore',
      landmark: 'Near Singanallur Bus Stand',
      coords: [77.0268, 10.9989],
      priority: PRIORITY_LEVELS.HIGH,
      status: EMERGENCY_STATUS.VERIFIED,
      verifiedBy: admin._id,
      timeline: [
        { status: EMERGENCY_STATUS.SUBMITTED, by: citizens[1]._id, note: 'Citizen submitted medical request', at: new Date(now - 22 * 60 * 1000) },
        { status: EMERGENCY_STATUS.VERIFIED, by: admin._id, note: 'Verified; awaiting ambulance selection', at: new Date(now - 18 * 60 * 1000) },
      ],
    },
  ];

  const emergencies = [];
  for (const def of emergencyDefs) {
    const requestId = await getNextRequestId();
    const em = await EmergencyRequest.create({
      requestId,
      reportedBy: def.reportedBy,
      category: def.category,
      description: def.description,
      contactPhone: def.contactPhone,
      district: 'Coimbatore',
      address: def.address,
      landmark: def.landmark,
      location: { type: 'Point', coordinates: def.coords },
      isLocationSimulated: true,
      priority: def.priority,
      status: def.status,
      timeline: def.timeline,
      verifiedBy: def.verifiedBy || null,
      resolvedBy: def.resolvedBy || null,
      rejectionReason: def.rejectionReason || undefined,
      operatorNotes: [
        {
          by: admin._id,
          text: 'Simulated Coimbatore demo incident record for coordination testing.',
          at: new Date(),
        },
      ],
    });
    emergencies.push(em);
  }

  // 7. Assignments (matching emergencies[2] RESOURCE_ASSIGNED and emergencies[3] IN_PROGRESS)
  await Assignment.create({
    emergency: emergencies[2]._id,
    ambulance: ambulances[2]._id, // AMB-CBE-03 (ASSIGNED)
    hospital: hospitals[0]._id,   // PSG Demo Hospital
    referralStatus: REFERRAL_STATUS.PENDING,
    assignmentStatus: ASSIGNMENT_STATUS.ASSIGNED,
    assignedBy: admin._id,
    history: [
      {
        status: ASSIGNMENT_STATUS.ASSIGNED,
        by: admin._id,
        note: 'Dispatched AMB-CBE-03 and initiated PSG Demo Hospital referral',
        at: new Date(now - 25 * 60 * 1000),
      },
    ],
  });

  await Assignment.create({
    emergency: emergencies[3]._id,
    ambulance: ambulances[3]._id, // AMB-CBE-04 (ON_SCENE)
    hospital: hospitals[2]._id,   // Ganga Demo Trauma Center
    referralStatus: REFERRAL_STATUS.ACCEPTED,
    assignmentStatus: ASSIGNMENT_STATUS.ON_SCENE,
    assignedBy: admin._id,
    history: [
      {
        status: ASSIGNMENT_STATUS.ASSIGNED,
        by: admin._id,
        note: 'Assigned AMB-CBE-04 & Ganga Demo Trauma Center',
        at: new Date(now - 62 * 60 * 1000),
      },
      {
        status: ASSIGNMENT_STATUS.ACCEPTED,
        by: ambulances[3].owner,
        note: 'Unit accepted dispatch',
        at: new Date(now - 58 * 60 * 1000),
      },
      {
        status: ASSIGNMENT_STATUS.EN_ROUTE,
        by: ambulances[3].owner,
        note: 'En route via Mettupalayam Road',
        at: new Date(now - 52 * 60 * 1000),
      },
      {
        status: ASSIGNMENT_STATUS.ON_SCENE,
        by: ambulances[3].owner,
        note: 'Arrived at Saibaba Colony incident site',
        at: new Date(now - 42 * 60 * 1000),
      },
    ],
  });

  // 8. Volunteer Tasks
  await VolunteerTask.insertMany([
    {
      title: 'Traffic Perimeter & First Aid Support — Peelamedu Flyover',
      description: 'Assist arriving responders with bystander crowd guidance and basic first-aid kit readiness at Peelamedu junction.',
      relatedEmergency: emergencies[0]._id,
      requiredSkills: [VOLUNTEER_SKILLS.FIRST_AID, VOLUNTEER_SKILLS.RESCUE],
      district: 'Coimbatore',
      locationAddress: 'Avinashi Road Flyover, Peelamedu, Coimbatore',
      location: { type: 'Point', coordinates: [77.0112, 11.0245] },
      isLocationSimulated: true,
      status: VOLUNTEER_TASK_STATUS.AVAILABLE,
      createdBy: admin._id,
    },
    {
      title: 'Water & Relief Ration Distribution — Ukkadam Bund',
      description: 'Distribute packaged drinking water cans to families affected by street waterlogging near Ukkadam Tank Bund.',
      relatedEmergency: emergencies[4]._id,
      requiredSkills: [VOLUNTEER_SKILLS.FOOD_DISTRIBUTION, VOLUNTEER_SKILLS.RELIEF_OPS],
      district: 'Coimbatore',
      locationAddress: 'Ukkadam Tank Bund Road, Coimbatore',
      location: { type: 'Point', coordinates: [76.9571, 10.9879] },
      isLocationSimulated: true,
      status: VOLUNTEER_TASK_STATUS.ACCEPTED,
      assignedTo: volunteers[2]._id,
      createdBy: admin._id,
    },
    {
      title: 'Road Clearing Support — Race Course',
      description: 'Coordinate pedestrian safety while fallen avenue tree branches are cleared.',
      relatedEmergency: emergencies[5]._id,
      requiredSkills: [VOLUNTEER_SKILLS.RESCUE],
      district: 'Coimbatore',
      locationAddress: 'Race Course Road, Coimbatore',
      location: { type: 'Point', coordinates: [76.9766, 11.0021] },
      isLocationSimulated: true,
      status: VOLUNTEER_TASK_STATUS.COMPLETED,
      assignedTo: volunteers[0]._id,
      createdBy: admin._id,
    },
  ]);

  // 9. Sample Resource Distribution Transaction (consistent with existing stock)
  await ResourceTransaction.create({
    item: resourceItems[0]._id,
    type: RESOURCE_TRANSACTION_TYPE.DISTRIBUTE,
    quantity: 5,
    destination: 'Saibaba Colony Field Aid Post',
    relatedEmergency: emergencies[3]._id,
    notes: 'Simulated field trauma kit dispatch',
    performedBy: resourceManager._id,
  });

  // 10. Notifications & Audit Logs
  await Notification.insertMany([
    {
      user: admin._id,
      type: 'LOW_STOCK',
      title: 'Low / Out-of-Stock Alert',
      message: 'Inflatable Flood Rescue Rafts are OUT OF STOCK and Portable Oxygen Cylinders are LOW.',
      link: '/admin/resources',
      isRead: false,
    },
    {
      user: ambulances[2].owner,
      type: 'ASSIGNMENT',
      title: `New Assignment: ${emergencies[2].requestId}`,
      message: 'AMB-CBE-03 has been assigned to a Critical medical emergency at Gandhipuram.',
      link: '/ambulance/dashboard',
      isRead: false,
    },
    {
      user: hospitals[0].owner,
      type: 'REFERRAL',
      title: `Incoming Hospital Referral: ${emergencies[2].requestId}`,
      message: 'Please review and accept/reject incoming medical referral from Gandhipuram.',
      link: '/hospital/dashboard',
      isRead: false,
    },
    {
      user: citizens[0]._id,
      type: 'EMERGENCY_STATUS',
      title: `${emergencies[0].requestId} Verified`,
      message: 'Your road accident report at Peelamedu has been verified by the operator.',
      link: `/citizen/requests/${emergencies[0]._id}`,
      isRead: false,
    },
  ]);

  await AuditLog.create({
    actor: admin._id,
    role: ROLES.ADMIN,
    action: 'SYSTEM_SEED_COMPLETED',
    entityType: 'System',
    entityId: 'seed',
    metadata: {
      city: 'Coimbatore (Simulated)',
      emergenciesSeeded: emergencies.length,
      ambulancesSeeded: ambulances.length,
      hospitalsSeeded: hospitals.length,
      volunteersSeeded: volunteers.length,
      resourcesSeeded: resourceItems.length,
    },
    ip: '127.0.0.1',
  });

  // Sync indexes on all collections
  await Promise.all([
    Counter.syncIndexes(),
    User.syncIndexes(),
    EmergencyRequest.syncIndexes(),
    Ambulance.syncIndexes(),
    Hospital.syncIndexes(),
    Volunteer.syncIndexes(),
    VolunteerTask.syncIndexes(),
    Assignment.syncIndexes(),
    ResourceItem.syncIndexes(),
    ResourceTransaction.syncIndexes(),
    Notification.syncIndexes(),
    AuditLog.syncIndexes(),
  ]);

  console.warn('\n============================================================');
  console.warn(' RescueGrid Demo Database Seeded (Coimbatore - Simulated)');
  console.warn('============================================================');
  console.warn(` Database : ${process.env.MONGO_URI || 'mongodb://localhost:27017/rescuegrid'}`);
  console.warn(` Password : ${DEMO_PASSWORD} (all demo accounts)`);
  console.warn('------------------------------------------------------------');
  console.warn(' Role              | Email');
  console.warn('------------------------------------------------------------');
  console.warn(' ADMIN             | admin@rescuegrid.in');
  console.warn(' CITIZEN           | citizen1@rescuegrid.in');
  console.warn(' AMBULANCE         | ambulance1@rescuegrid.in');
  console.warn(' HOSPITAL          | hospital1@rescuegrid.in');
  console.warn(' VOLUNTEER         | volunteer1@rescuegrid.in');
  console.warn(' RESOURCE_MANAGER  | resource@rescuegrid.in');
  console.warn('============================================================\n');

  await disconnectDB();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
