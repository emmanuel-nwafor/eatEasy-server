import { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { BaseController } from '../core/base.controller';
import { UploadService, uploadService } from '../services/upload.service';
import { ApiError } from '../utils/api-error';

// Memory storage for secure stream upload to Cloudinary
const storage = multer.memoryStorage();

export const uploadMiddleware = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    // Allow images and documents (PDF, JPG, PNG, WEBP)
    const allowedMimes = [
      'image/jpeg',
      'image/png',
      'image/webp',
      'application/pdf',
    ];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file format. Allowed types: JPEG, PNG, WEBP, and PDF.'));
    }
  },
});

const ALLOWED_IMAGE_FOLDERS = [
  'eat_easy/images',
  'eat_easy/avatars',
  'eat_easy/restaurants',
  'eat_easy/menu_items',
];

const ALLOWED_UPLOAD_FOLDERS = [
  'eat_easy/uploads',
  'eat_easy/images',
  'eat_easy/avatars',
  'eat_easy/restaurants',
  'eat_easy/menu_items',
  'eat_easy/kyc_documents',
];

export class UploadController extends BaseController {
  constructor(private readonly uploadSvc: UploadService = uploadService) {
    super();
    this.uploadImage = this.uploadImage.bind(this);
    this.uploadDocument = this.uploadDocument.bind(this);
    this.getSignature = this.getSignature.bind(this);
  }

  public async uploadImage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.file) {
        throw ApiError.badRequest('Please attach an image file to upload');
      }

      const requestedFolder = (req.query.folder as string)?.trim();
      const folder = ALLOWED_IMAGE_FOLDERS.includes(requestedFolder)
        ? requestedFolder
        : 'eat_easy/images';

      const result = await this.uploadSvc.uploadBuffer(
        req.file.buffer,
        folder,
        'image',
        req.file.originalname
      );

      this.sendCreated(res, result, 'Image uploaded to Cloudinary successfully');
    } catch (error) {
      next(error);
    }
  }

  public async uploadDocument(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.file) {
        throw ApiError.badRequest('Please attach a document file to upload');
      }

      const folder = 'eat_easy/kyc_documents';
      const isPdf = req.file.mimetype === 'application/pdf';
      const resourceType = isPdf ? 'raw' : 'image';

      const result = await this.uploadSvc.uploadBuffer(
        req.file.buffer,
        folder,
        resourceType,
        req.file.originalname
      );

      this.sendCreated(res, result, 'KYC document uploaded to Cloudinary successfully');
    } catch (error) {
      next(error);
    }
  }

  public async getSignature(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const requestedFolder = (req.query.folder as string)?.trim();
      const folder = ALLOWED_UPLOAD_FOLDERS.includes(requestedFolder)
        ? requestedFolder
        : 'eat_easy/uploads';

      const signatureData = this.uploadSvc.generateSignature(folder);
      this.sendSuccess(res, signatureData, 'Cloudinary upload signature generated');
    } catch (error) {
      next(error);
    }
  }
}

export const uploadController = new UploadController();
