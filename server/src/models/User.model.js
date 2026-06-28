const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

/**
 * User Model — CDA-Insaaf
 *
 * Covers Module 1: Professional Profile Management (SRS-1 to SRS-27)
 *
 * Roles:
 *  - 'Employee'          → Standard CDA staff (BPS 1-22). Files grievances. (SRS-1)
 *  - 'Department Admin'  → Department Head. Manages/resolves tickets. (SRS-6)
 *  - 'Super Admin'       → Director. Full system oversight. (SRS-6, SRS-24)
 *
 * Account Status lifecycle (SRS-4, SRS-8, SRS-9, SRS-25):
 *  Pending Approval → Active | Disapproved
 *  Active → Inactive | Blocked
 */
const userSchema = new mongoose.Schema(
  {
    // ── Core Identity (SRS-1) ──────────────────────────────────────────────
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
    },

    // SRS-3: Employee ID must be unique
    employeeId: {
      type: String,
      required: [true, 'Employee ID is required'],
      unique: true,
      trim: true,
      uppercase: true,
    },

    // SRS-3: Official CDA email must be unique
    email: {
      type: String,
      required: [true, 'Official CDA email is required'],
      unique: true,
      trim: true,
      lowercase: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },

    // SRS-23: Passwords are stored as bcrypt hashes
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [8, 'Password must be at least 8 characters'],
      select: false, // Never returned in queries by default
    },

    // SRS-1: BPS Grade 1–22
    bpsGrade: {
      type: Number,
      required: [true, 'BPS Grade is required'],
      min: [1, 'BPS Grade must be between 1 and 22'],
      max: [22, 'BPS Grade must be between 1 and 22'],
    },

    // SRS-1, SRS-10: Department selection
    department: {
      type: String,
      required: [true, 'Department is required'],
      enum: {
        values: ['HR', 'Finance', 'IT', 'Engineering', 'Administration', 'Legal', 'Procurement'],
        message: '{VALUE} is not a recognized CDA department',
      },
    },

    // ── Role & Access Control (SRS-7, SRS-11) ─────────────────────────────
    role: {
      type: String,
      enum: {
        values: ['Employee', 'Department Admin', 'Super Admin'],
        message: '{VALUE} is not a valid role',
      },
      default: 'Employee',
    },

    // ── Account Status (SRS-4, SRS-8, SRS-9, SRS-25, SRS-26) ─────────────
    accountStatus: {
      type: String,
      enum: {
        values: ['Pending Approval', 'Active', 'Inactive', 'Blocked', 'Disapproved'],
        message: '{VALUE} is not a valid account status',
      },
      default: 'Pending Approval',
    },

    // ── Profile (SRS-15) ──────────────────────────────────────────────────
    contactNumber: {
      type: String,
      trim: true,
      default: null,
    },

    profilePicture: {
      type: String, // URL/path to uploaded image
      default: null,
    },

    // ── Password Reset (SRS-18, SRS-19, SRS-20) ───────────────────────────
    passwordResetToken: {
      type: String,
      select: false,
    },

    passwordResetExpires: {
      type: Date,
      select: false,
    },

    // ── Session Management (Non-Functional: Security) ─────────────────────
    // Tracks when password was last changed to invalidate old JWTs
    passwordChangedAt: {
      type: Date,
      select: false,
    },
  },
  {
    timestamps: true, // createdAt, updatedAt
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// ─── Indexes ──────────────────────────────────────────────────────────────────
userSchema.index({ email: 1 });
userSchema.index({ employeeId: 1 });
userSchema.index({ department: 1, role: 1 });
userSchema.index({ accountStatus: 1 });

// ─── Pre-Save Middleware ──────────────────────────────────────────────────────
// SRS-23: Hash password before saving
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  if (!this.isNew) this.passwordChangedAt = Date.now() - 1000;
  next();
});

// ─── Instance Methods ─────────────────────────────────────────────────────────
/**
 * SRS-21: Compare provided password with the stored bcrypt hash.
 */
userSchema.methods.comparePassword = async function (candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

/**
 * Check whether a JWT was issued before the last password change.
 * Used to invalidate tokens after password changes.
 */
userSchema.methods.changedPasswordAfter = function (jwtTimestamp) {
  if (this.passwordChangedAt) {
    const changedAt = parseInt(this.passwordChangedAt.getTime() / 1000, 10);
    return jwtTimestamp < changedAt;
  }
  return false;
};

// ─── Virtual ─────────────────────────────────────────────────────────────────
userSchema.virtual('isActive').get(function () {
  return this.accountStatus === 'Active';
});

const User = mongoose.model('User', userSchema);

module.exports = User;
