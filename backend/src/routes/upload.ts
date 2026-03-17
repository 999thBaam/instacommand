import { Router, Response } from 'express';
import multer from 'multer';
import { AuthRequest, requireAuth } from '../middleware/auth';
import cloudinary from '../lib/cloudinary';

const router = Router();

// ─── Multer setup ─────────────────────────────────────────────────────────────

const ALLOWED_MIMETYPES = ['image/jpeg', 'image/png', 'video/mp4'];
const MAX_FILE_SIZE = 100 * 1024 * 1024; // 100 MB
const IMAGE_MAX_SIZE = 8 * 1024 * 1024;  // 8 MB (Instagram constraint)

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIMETYPES.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPEG, PNG, and MP4 files are allowed'));
    }
  },
});

// ─── Routes ───────────────────────────────────────────────────────────────────

/**
 * POST /api/upload
 * Upload a single image or video to Cloudinary.
 * Returns { url: <secure_url> }.
 */
router.post('/', requireAuth, upload.single('file'), async (req: AuthRequest, res: Response) => {
  const file = req.file;

  if (!file) {
    res.status(400).json({ error: 'No file provided' });
    return;
  }

  // Enforce Instagram 8 MB image limit
  if (file.mimetype !== 'video/mp4' && file.size > IMAGE_MAX_SIZE) {
    res.status(400).json({ error: 'Images must be 8 MB or less' });
    return;
  }

  const resourceType = file.mimetype === 'video/mp4' ? 'video' : 'image';

  try {
    const result = await new Promise<{ secure_url: string }>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { resource_type: resourceType },
        (error, result) => {
          if (error || !result) {
            reject(error ?? new Error('Upload failed'));
          } else {
            resolve(result as { secure_url: string });
          }
        }
      );
      stream.end(file.buffer);
    });

    res.json({ url: result.secure_url });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Upload failed';
    res.status(500).json({ error: message });
  }
});

export default router;
