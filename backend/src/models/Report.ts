import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IReport extends Document {
  analysisId: Types.ObjectId;
  userId?: Types.ObjectId | null;
  title: string;
  content: string;
  structuredData: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const reportSchema = new Schema<IReport>(
  {
    analysisId: { type: Schema.Types.ObjectId, ref: 'Analysis', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    title: { type: String, required: true },
    content: { type: String, required: true },
    structuredData: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

export const ReportModel = mongoose.model<IReport>('Report', reportSchema);
