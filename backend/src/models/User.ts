import mongoose, { Schema, Document } from 'mongoose';
import type { UserRole } from '../types/index.js';

export interface IUser extends Document {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  preferredJurisdiction: 'IN' | 'EU' | 'US' | 'GLOBAL';
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['consumer', 'admin'], default: 'consumer' },
    preferredJurisdiction: {
      type: String,
      enum: ['IN', 'EU', 'US', 'GLOBAL'],
      default: 'IN',
    },
  },
  { timestamps: true }
);

export const UserModel = mongoose.model<IUser>('User', userSchema);
