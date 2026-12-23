import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from './models/User.js';
import Emergency from './models/Emergency.js';
import Prescription from './models/Prescription.js';
import AmbulanceDispatch from './models/AmbulanceDispatch.js';
import Message from './models/Message.js';

dotenv.config();

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/telecure';
const DEMO_PASSWORD = 'Password@123';

async function upsertUser(data) {
  const existing = await User.findOne({ email: data.email });
  if (existing) {
    Object.assign(existing, data);
    await existing.save();
    return existing;
  }
  return User.create(data);
}

export async function seedDatabase() {
  console.log('Seeding TeleCure database...');

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  const admin = await upsertUser({
    name: 'Dr. Ramesh Kulkarni (Admin)',
    email: 'admin@telecure.in',
    passwordHash,
    role: 'admin',
    phone: '+91-9845001001',
    isVerified: true,
    isOnline: true,
    lastSeen: new Date(),
    location: { lat: 13.1007, lng: 77.5963, address: 'District Health HQ, Yelahanka' }
  });

  const patient = await upsertUser({
    name: 'Lakshmi Devi',
    email: 'patient@telecure.in',
    passwordHash,
    role: 'patient',
    phone: '+91-9900112201',
    isVerified: true,
    isOnline: false,
    location: { lat: 13.1055, lng: 77.5992, address: 'Yelahanka Old Town, Bengaluru Rural' }
  });

  const worker = await upsertUser({
    name: 'Savitha ASHA Worker',
    email: 'worker@telecure.in',
    passwordHash,
    role: 'worker',
    phone: '+91-9900112202',
    isVerified: true,
    isOnline: true,
    lastSeen: new Date(),
    location: { lat: 13.2473, lng: 77.7131, address: 'Devanahalli PHC Sub-Centre' }
  });

  const drMeera = await upsertUser({
    name: 'Meera Nair',
    email: 'dr.meera@telecure.in',
    passwordHash,
    role: 'doctor',
    phone: '+91-9845102001',
    specialization: 'Emergency & Internal Medicine',
    registrationNo: 'KMC-84521',
    isVerified: true,
    isOnline: true,
    lastSeen: new Date(),
    location: { lat: 13.108, lng: 77.602, address: 'Yelahanka Taluk General Hospital' }
  });

  const drArjun = await upsertUser({
    name: 'Arjun Gowda',
    email: 'dr.arjun@telecure.in',
    passwordHash,
    role: 'doctor',
    phone: '+91-9845102002',
    specialization: 'Community & Trauma Care',
    registrationNo: 'KMC-91204',
    isVerified: true,
    isOnline: true,
    lastSeen: new Date(),
    location: { lat: 13.249, lng: 77.715, address: 'Devanahalli Rural Medical Centre' }
  });

  await upsertUser({
    name: 'Kavya Rao',
    email: 'dr.kavya@telecure.in',
    passwordHash,
    role: 'doctor',
    phone: '+91-9845102003',
    specialization: 'Obstetrics & Gynecology',
    registrationNo: 'KMC-99812',
    isVerified: false,
    isOnline: false,
    lastSeen: null,
    location: { lat: 13.2927, lng: 77.5389, address: 'Doddaballapura CHC' }
  });

  // Clear previous demo sample emergencies/prescriptions/ambulances only if tagged or reset cleanly for idempotency
  const sampleMarker = 'SEED-SAMPLE-';
  const existingSamples = await Emergency.find({
    triageReason: { $regex: `^${sampleMarker}` }
  });

  if (existingSamples.length === 0) {
    const now = Date.now();
    const em1Created = new Date(now - 3 * 3600 * 1000);
    const em1Accepted = new Date(em1Created.getTime() + 11 * 1000);
    const em1Resolved = new Date(em1Created.getTime() + 14 * 60 * 1000);

    const em1 = await Emergency.create({
      patientId: patient._id,
      createdById: patient._id,
      createdByRole: 'patient',
      assistedPatientInfo: {
        name: patient.name,
        phone: patient.phone,
        village: 'Yelahanka'
      },
      symptoms: 'Severe chest pain and sweating since 20 minutes',
      symptomTags: ['chest pain'],
      urgency: 'critical',
      triageReason: `${sampleMarker}Red-flag auto-triage triggered: chest pain`,
      source: 'web',
      location: { lat: 13.1055, lng: 77.5992, address: 'Yelahanka Old Town, Karnataka' },
      status: 'resolved',
      assignedDoctorId: drMeera._id,
      currentAlertedDoctorId: drMeera._id,
      alertedDoctorIds: [drMeera._id],
      createdAt: em1Created,
      acceptedAt: em1Accepted,
      resolvedAt: em1Resolved,
      auditTimeline: [
        {
          event: 'CREATED',
          actorRole: 'patient',
          actorName: patient.name,
          note: 'SOS submitted via WEB (CRITICAL).',
          timestamp: em1Created
        },
        {
          event: 'ALERTED',
          actorRole: 'system',
          actorName: 'TeleCure Triage & Matcher',
          note: 'Alerted Dr. Meera Nair (0.41 km away).',
          timestamp: new Date(em1Created.getTime() + 1000)
        },
        {
          event: 'ACCEPTED',
          actorRole: 'doctor',
          actorName: 'Dr. Meera Nair',
          note: 'Dr. Meera Nair accepted the case in 11s.',
          timestamp: em1Accepted
        },
        {
          event: 'PRESCRIPTION_ISSUED',
          actorRole: 'doctor',
          actorName: 'Dr. Meera Nair',
          note: 'Issued stabilization prescription TC-RX-DEMO01.',
          timestamp: new Date(em1Accepted.getTime() + 4 * 60 * 1000)
        },
        {
          event: 'RESOLVED',
          actorRole: 'doctor',
          actorName: 'Dr. Meera Nair',
          note: 'Patient stabilized and referred for ECG follow-up.',
          timestamp: em1Resolved
        }
      ]
    });

    const em2Created = new Date(now - 2 * 3600 * 1000);
    const em2Accepted = new Date(em2Created.getTime() + 16 * 1000);
    const em2Resolved = new Date(em2Created.getTime() + 18 * 60 * 1000);

    const em2 = await Emergency.create({
      createdById: worker._id,
      createdByRole: 'worker',
      assistedPatientInfo: {
        name: 'Basavarajappa K.',
        phone: '+91-9740112233',
        village: 'Devanahalli'
      },
      symptoms: 'Snakebite on right ankle while working in farm',
      symptomTags: ['snakebite'],
      urgency: 'critical',
      triageReason: `${sampleMarker}Red-flag auto-triage triggered: snakebite`,
      source: 'sms',
      location: { lat: 13.2473, lng: 77.7131, address: 'Devanahalli Farm Hamlet, Karnataka' },
      status: 'resolved',
      assignedDoctorId: drArjun._id,
      currentAlertedDoctorId: drArjun._id,
      alertedDoctorIds: [drArjun._id],
      createdAt: em2Created,
      acceptedAt: em2Accepted,
      resolvedAt: em2Resolved,
      auditTimeline: [
        {
          event: 'CREATED',
          actorRole: 'worker',
          actorName: `${worker.name} (SMS Gateway)`,
          note: 'SOS submitted via SMS (CRITICAL).',
          timestamp: em2Created
        },
        {
          event: 'ALERTED',
          actorRole: 'system',
          actorName: 'TeleCure Triage & Matcher',
          note: 'Alerted Dr. Arjun Gowda (0.28 km away).',
          timestamp: new Date(em2Created.getTime() + 1000)
        },
        {
          event: 'ACCEPTED',
          actorRole: 'doctor',
          actorName: 'Dr. Arjun Gowda',
          note: 'Dr. Arjun Gowda accepted the case in 16s.',
          timestamp: em2Accepted
        },
        {
          event: 'RESOLVED',
          actorRole: 'doctor',
          actorName: 'Dr. Arjun Gowda',
          note: 'Immobilization guided and anti-venom PHC transfer completed.',
          timestamp: em2Resolved
        }
      ]
    });

    const em3Created = new Date(now - 60 * 60 * 1000);
    const em3Accepted = new Date(em3Created.getTime() + 9 * 1000);
    const em3Resolved = new Date(em3Created.getTime() + 10 * 60 * 1000);

    await Emergency.create({
      createdById: worker._id,
      createdByRole: 'worker',
      assistedPatientInfo: {
        name: 'Shanthamma R.',
        phone: '+91-9611223344',
        village: 'Doddaballapura'
      },
      symptoms: 'High fever 103F with dizziness and dehydration',
      symptomTags: ['fever'],
      urgency: 'high',
      triageReason: `${sampleMarker}Elevated urgency symptom triage`,
      source: 'missed_call',
      location: { lat: 13.2927, lng: 77.5389, address: 'Doddaballapura, Karnataka' },
      status: 'resolved',
      assignedDoctorId: drMeera._id,
      currentAlertedDoctorId: drMeera._id,
      alertedDoctorIds: [drMeera._id],
      createdAt: em3Created,
      acceptedAt: em3Accepted,
      resolvedAt: em3Resolved,
      auditTimeline: [
        {
          event: 'CREATED',
          actorRole: 'worker',
          actorName: `${worker.name} (Missed-Call IVR)`,
          note: 'SOS submitted via MISSED_CALL (HIGH).',
          timestamp: em3Created
        },
        {
          event: 'ACCEPTED',
          actorRole: 'doctor',
          actorName: 'Dr. Meera Nair',
          note: 'Accepted in 9s and provided ORS + antipyretic guidance.',
          timestamp: em3Accepted
        },
        {
          event: 'RESOLVED',
          actorRole: 'doctor',
          actorName: 'Dr. Meera Nair',
          note: 'Fever subsiding after oral rehydration.',
          timestamp: em3Resolved
        }
      ]
    });

    await Message.create({
      emergencyId: em1._id,
      senderId: drMeera._id,
      senderName: 'Dr. Meera Nair',
      senderRole: 'doctor',
      text: 'Please sit upright, loosen tight clothing, and stay calm while ambulance approaches.',
      timestamp: new Date(em1Accepted.getTime() + 15000)
    });

    await Prescription.findOneAndUpdate(
      { verificationCode: 'TC-RX-DEMO01' },
      {
        emergencyId: em1._id,
        doctorId: drMeera._id,
        patientId: patient._id,
        patientDisplayName: patient.name,
        diagnosis: 'Acute Anginal Chest Discomfort — Urgent Cardiology Referral',
        medicines: [
          {
            name: 'Aspirin (Disprin)',
            dosage: '300 mg (chewable)',
            frequency: 'Stat single dose',
            duration: '1 day'
          },
          {
            name: 'Atorvastatin',
            dosage: '40 mg',
            frequency: 'Once at night',
            duration: '7 days'
          }
        ],
        advice: 'Avoid exertion. Proceed immediately to Taluk Hospital for 12-lead ECG and Troponin-I.',
        verificationCode: 'TC-RX-DEMO01'
      },
      { upsert: true, new: true }
    );

    await Prescription.findOneAndUpdate(
      { verificationCode: 'TC-RX-DEMO02' },
      {
        emergencyId: em2._id,
        doctorId: drArjun._id,
        patientId: null,
        patientDisplayName: 'Basavarajappa K.',
        diagnosis: 'Suspected Viperid Snakebite — Immobilization & Anti-Venom Referral',
        medicines: [
          {
            name: 'Paracetamol',
            dosage: '500 mg',
            frequency: 'Every 8 hours if pain',
            duration: '3 days'
          },
          {
            name: 'Tetanus Toxoid (TT) Injection',
            dosage: '0.5 ml IM',
            frequency: 'Single dose at PHC',
            duration: '1 day'
          }
        ],
        advice: 'Keep bitten limb immobilized below heart level. Do NOT apply tourniquet or incise wound.',
        verificationCode: 'TC-RX-DEMO02'
      },
      { upsert: true, new: true }
    );
  }

  // Upsert 2 simulated ambulances cleanly
  await AmbulanceDispatch.findOneAndUpdate(
    { vehicleNumber: 'KA-50-G-1081' },
    {
      vehicleNumber: 'KA-50-G-1081',
      driverName: 'Manjunath Reddy',
      driverPhone: '+91-9845001081',
      baseLocationName: 'Yelahanka 108 Base',
      status: 'available',
      emergencyId: null,
      currentLocation: { lat: 13.1025, lng: 77.5975 },
      updatedAt: new Date()
    },
    { upsert: true, new: true }
  );

  await AmbulanceDispatch.findOneAndUpdate(
    { vehicleNumber: 'KA-43-G-1082' },
    {
      vehicleNumber: 'KA-43-G-1082',
      driverName: 'Suresh Gowda',
      driverPhone: '+91-9845001082',
      baseLocationName: 'Devanahalli 108 Base',
      status: 'available',
      emergencyId: null,
      currentLocation: { lat: 13.2485, lng: 77.7142 },
      updatedAt: new Date()
    },
    { upsert: true, new: true }
  );

  console.log('TeleCure seed completed successfully!');
  console.log('Demo password for all accounts:', DEMO_PASSWORD);
  console.log('Accounts:', {
    admin: admin.email,
    patient: patient.email,
    worker: worker.email,
    verifiedDoctor1: drMeera.email,
    verifiedDoctor2: drArjun.email,
    unverifiedDoctor3: 'dr.kavya@telecure.in'
  });
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  if (process.env.NODE_ENV === 'production') {
    console.error('Demo seed data is disabled in production.');
    process.exit(1);
  }
  mongoose
    .connect(MONGODB_URI)
    .then(() => seedDatabase())
    .then(() => mongoose.disconnect())
    .catch((err) => {
      console.error('Seed error:', err);
      process.exit(1);
    });
}
