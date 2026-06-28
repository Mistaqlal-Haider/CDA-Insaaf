/**
 * seed.js — CDA-Insaaf Database Seeder
 *
 * Creates one Super Admin user in cda_insaf_dev for local development.
 *
 * Usage:
 *   node seed.js
 *
 * Credentials seeded:
 *   Email:    admin@cda.gov.pk
 *   Password: Admin@CDA2026
 *   Role:     Super Admin
 */

require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

// ─── Inline User Schema (avoids circular require issues) ────────────────────
// Must mirror User.model.js exactly for the seed to be valid.
const userSchema = new mongoose.Schema(
  {
    fullName:      { type: String, required: true },
    employeeId:    { type: String, required: true, unique: true, uppercase: true },
    email:         { type: String, required: true, unique: true, lowercase: true },
    password:      { type: String, required: true },
    bpsGrade:      { type: Number, required: true },
    department:    { type: String, required: true },
    role:          { type: String, enum: ['Employee', 'Department Admin', 'Super Admin'], default: 'Employee' },
    accountStatus: { type: String, enum: ['Pending Approval', 'Active', 'Inactive', 'Blocked', 'Disapproved'], default: 'Pending Approval' },
    contactNumber: { type: String, default: null },
    profilePicture:{ type: String, default: null },
  },
  { timestamps: true }
);

const User = mongoose.model('User', userSchema);

// ─── Seed Data ───────────────────────────────────────────────────────────────
const SEED_USERS = [
  {
    fullName:      'CDA Super Administrator',
    employeeId:    'CDA-ADMIN-001',
    email:         'admin@cda.gov.pk',
    password:      'Admin@CDA2026',      // Plain-text; will be hashed below
    bpsGrade:      22,
    department:    'Administration',
    role:          'Super Admin',
    accountStatus: 'Active',
  },
  {
    fullName:      'HR Department Head',
    employeeId:    'CDA-HR-001',
    email:         'hr.admin@cda.gov.pk',
    password:      'HrAdmin@2026',
    bpsGrade:      19,
    department:    'HR',
    role:          'Department Admin',
    accountStatus: 'Active',
  },
  {
    fullName:      'Finance Department Head',
    employeeId:    'CDA-FIN-001',
    email:         'finance.admin@cda.gov.pk',
    password:      'Finance@2026',
    bpsGrade:      19,
    department:    'Finance',
    role:          'Department Admin',
    accountStatus: 'Active',
  },
  {
    fullName:      'Test Employee',
    employeeId:    'CDA-EMP-001',
    email:         'employee@cda.gov.pk',
    password:      'Employee@2026',
    bpsGrade:      7,
    department:    'HR',
    role:          'Employee',
    accountStatus: 'Active',
  },
];

// ─── Main ────────────────────────────────────────────────────────────────────
async function seed() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/cda_insaf_dev';

  console.log('\n🌱  CDA-Insaaf Seeder');
  console.log('━'.repeat(48));
  console.log(`📡  Connecting to: ${uri}`);

  await mongoose.connect(uri);
  console.log('✅  MongoDB connected.\n');

  let created = 0;
  let skipped = 0;

  for (const userData of SEED_USERS) {
    // Check if user already exists (idempotent seeding)
    const existing = await User.findOne({
      $or: [{ email: userData.email }, { employeeId: userData.employeeId.toUpperCase() }],
    });

    if (existing) {
      console.log(`⚠️   Skipped  → ${userData.email} (already exists)`);
      skipped++;
      continue;
    }

    // Hash password (12 salt rounds — matches User.model.js pre-save hook)
    const hashedPassword = await bcrypt.hash(userData.password, 12);

    await User.create({ ...userData, password: hashedPassword });

    console.log(`✅  Created  → ${userData.email}`);
    console.log(`    Role    : ${userData.role}`);
    console.log(`    Dept    : ${userData.department}`);
    console.log(`    Password: ${userData.password}  (store safely — not shown again)`);
    console.log();
    created++;
  }

  console.log('━'.repeat(48));
  console.log(`📊  Summary: ${created} created, ${skipped} skipped.`);
  console.log('\n🔐  Login Credentials for Testing:');
  console.log('    Super Admin  → admin@cda.gov.pk          / Admin@CDA2026');
  console.log('    HR Admin     → hr.admin@cda.gov.pk       / HrAdmin@2026');
  console.log('    Finance Admin→ finance.admin@cda.gov.pk  / Finance@2026');
  console.log('    Employee     → employee@cda.gov.pk       / Employee@2026');
  console.log('\n✨  Seed complete. You can now log in.\n');

  await mongoose.disconnect();
  process.exit(0);
}

seed().catch((err) => {
  console.error('\n❌  Seed failed:', err.message);
  process.exit(1);
});
