import mongoose, { Document, Schema } from 'mongoose';

export type MediaAssetType = 'image' | 'video';
export type MediaAssetSource = 'drive' | 'seed' | 'upload';

export interface IMediaAsset extends Document {
  /** Public URL stored on products, e.g. /uploads/products/mentoos/oversize/MTS22010/01.webp */
  url: string;
  /** Folder relative to the mentoos media root, e.g. "t-shirts/printed/MTS22001". "" = root. */
  folder: string;
  filename: string;
  type: MediaAssetType;
  mime?: string;
  size?: number;
  width?: number;
  height?: number;
  altText: string;
  source: MediaAssetSource;
  /** Google Drive file id for imported assets (traceability back to Drive). */
  driveId?: string;
  /** SKU folder segment when the folder looks like a product (e.g. MTS22010). */
  sku?: string;
  /** Soft-deleted / file missing on disk. Hidden from library + picker. */
  hidden: boolean;
  createdBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const MediaAssetSchema = new Schema<IMediaAsset>(
  {
    url: { type: String, required: true, unique: true, trim: true, index: true },
    folder: { type: String, default: '', trim: true, index: true },
    filename: { type: String, required: true, trim: true },
    type: { type: String, enum: ['image', 'video'], required: true, index: true },
    mime: { type: String, trim: true },
    size: { type: Number },
    width: { type: Number },
    height: { type: Number },
    altText: { type: String, default: '', trim: true, maxlength: 500 },
    source: { type: String, enum: ['drive', 'seed', 'upload'], default: 'upload', index: true },
    driveId: { type: String, trim: true, unique: true, sparse: true },
    sku: { type: String, trim: true },
    hidden: { type: Boolean, default: false, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

MediaAssetSchema.index({ folder: 1, filename: 1 });
MediaAssetSchema.index({ filename: 'text', folder: 'text', sku: 'text' });

export const MediaAsset = mongoose.model<IMediaAsset>('MediaAsset', MediaAssetSchema);
