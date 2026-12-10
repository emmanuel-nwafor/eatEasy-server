import { Router } from 'express';
import { uploadController, uploadMiddleware } from '../controllers/upload.controller';
import { authenticate } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticate);

router.post('/image', uploadMiddleware.single('file'), uploadController.uploadImage);
router.post('/document', uploadMiddleware.single('file'), uploadController.uploadDocument);
router.get('/signature', uploadController.getSignature);

export default router;
