import express from 'express';
import multer from 'multer';
import { authenticate } from '../middleware/auth';
import { requireAdmin } from '../middleware/rbac';
import {
  bulkDeleteMediaAssets, createMediaFolder, deleteMediaAsset, getMediaAssets, getMediaFolders,
  restoreMediaAsset, syncMediaLibrary, updateMediaAsset, uploadMediaAssets,
} from '../controllers/mediaController';
import { IMAGE_EXTS, VIDEO_EXTS } from '../services/mediaService';

const router = express.Router();

// Whole media library is an admin tool (picker lives in admin forms).
router.use(authenticate, requireAdmin);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024, files: 20 },
  fileFilter: (_req, file, cb) => {
    const ext = file.originalname.toLowerCase().match(/\.[^.]+$/)?.[0] || '';
    const okType = (file.mimetype.startsWith('image/') && IMAGE_EXTS.includes(ext))
      || (file.mimetype.startsWith('video/') && VIDEO_EXTS.includes(ext));
    (cb as any)(okType ? null : new Error(`Unsupported file type: ${file.mimetype} (${ext})`), okType);
  },
});

router.get('/folders', getMediaFolders);
router.get('/', getMediaAssets);
router.post('/sync', syncMediaLibrary);
router.post('/folders', createMediaFolder);
router.post('/upload', upload.array('files', 20), uploadMediaAssets);
router.post('/bulk/delete', bulkDeleteMediaAssets);
router.post('/:id/restore', restoreMediaAsset);
router.patch('/:id', updateMediaAsset);
router.delete('/:id', deleteMediaAsset);

export default router;
