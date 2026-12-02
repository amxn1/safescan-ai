import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IScanHistory extends Document {
  userId?: Types.ObjectId | null;
  productId: Types.ObjectId;
  analysisId: Types.ObjectId;
  productName: string;
  brand: string;
  category: string;
  barcode?: string;
  trustScore: number;
  analysisStatus: string;
  scannedAt: Date;
}

const scanHistorySchema = new Schema<IScanHistory>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    analysisId: { type: Schema.Types.ObjectId, ref: 'Analysis', required: true },
    productName: { type: String, required: true },
    brand: { type: String, required: true },
    category: { type: String, required: true },
    barcode: { type: String },
    trustScore: { type: Number, required: true },
    analysisStatus: { type: String, required: true },
    scannedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const ScanHistoryModel = mongoose.model<IScanHistory>('ScanHistory', scanHistorySchema);
