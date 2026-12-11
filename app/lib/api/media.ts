import apiClient from './client';

export interface MediaFolder {
  path: string; // '' = root
  name: string;
  depth: number;
  count: number;
}

export interface MediaUsage {
  productId: string;
  name: string;
  sku: string;
  status: string;
}

export interface MediaAsset {
  _id: string;
  url: string; // /uploads/products/mentoos/<folder>/<filename>
  folder: string;
  filename: string;
  type: 'image' | 'video';
  mime?: string;
  size?: number;
  width?: number;
  height?: number;
  altText: string;
  source: 'drive' | 'seed' | 'upload';
  driveId?: string;
  sku?: string;
  hidden?: boolean;
  createdAt?: string;
  updatedAt?: string;
  usedBy?: MediaUsage[];
  usageCount?: number;
}

export interface MediaListResponse {
  success: boolean;
  assets: MediaAsset[];
  pagination: { page: number; limit: number; total: number; pages: number };
}

/** Display URL for a stored media url (via the frontend /api/images proxy). */
export function mediaDisplayUrl(url: string): string {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) return url;
  if (url.startsWith('/api/images')) return url;
  if (url.includes('/uploads/')) {
    const path = url.split('/uploads/')[1];
    return `/api/images/uploads/${path}`;
  }
  return url;
}

export const mediaApi = {
  async getFolders(): Promise<{ folders: MediaFolder[]; totalAssets: number }> {
    const res = await apiClient.get('/media/folders');
    return res.data;
  },

  async getAssets(params: {
    folder?: string;
    type?: 'image' | 'video';
    search?: string;
    page?: number;
    limit?: number;
  } = {}): Promise<MediaListResponse> {
    const res = await apiClient.get('/media', { params });
    return res.data;
  },

  async createFolder(folder: string): Promise<{ folder: string }> {
    const res = await apiClient.post('/media/folders', { folder });
    return res.data;
  },

  async uploadFiles(folder: string, files: File[]): Promise<MediaAsset[]> {
    const formData = new FormData();
    formData.append('folder', folder);
    files.forEach((f) => formData.append('files', f));
    const res = await apiClient.post('/media/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 120000,
    });
    return res.data.assets || [];
  },

  async updateAsset(
    id: string,
    patch: { filename?: string; folder?: string; altText?: string }
  ): Promise<MediaAsset> {
    const res = await apiClient.patch(`/media/${id}`, patch);
    return res.data.asset;
  },

  async deleteAsset(
    id: string,
    force = false
  ): Promise<{ deleted?: boolean; hidden?: boolean; usedBy?: MediaUsage[] }> {
    const res = await apiClient.delete(`/media/${id}`, { params: force ? { force: '1' } : {} });
    return res.data;
  },

  async sync(): Promise<{ scanned: number; created: number; updated: number; missing: number; manifest: number }> {
    const res = await apiClient.post('/media/sync', {});
    return res.data;
  },
};
