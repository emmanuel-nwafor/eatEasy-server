"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.uploadController = exports.UploadController = exports.uploadMiddleware = void 0;
const multer_1 = __importDefault(require("multer"));
const base_controller_1 = require("../core/base.controller");
const upload_service_1 = require("../services/upload.service");
const api_error_1 = require("../utils/api-error");
// Memory storage for secure stream upload to Cloudinary
const storage = multer_1.default.memoryStorage();
exports.uploadMiddleware = (0, multer_1.default)({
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
        }
        else {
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
class UploadController extends base_controller_1.BaseController {
    uploadSvc;
    constructor(uploadSvc = upload_service_1.uploadService) {
        super();
        this.uploadSvc = uploadSvc;
        this.uploadImage = this.uploadImage.bind(this);
        this.uploadDocument = this.uploadDocument.bind(this);
        this.getSignature = this.getSignature.bind(this);
    }
    async uploadImage(req, res, next) {
        try {
            if (!req.file) {
                throw api_error_1.ApiError.badRequest('Please attach an image file to upload');
            }
            const requestedFolder = req.query.folder?.trim();
            const folder = ALLOWED_IMAGE_FOLDERS.includes(requestedFolder)
                ? requestedFolder
                : 'eat_easy/images';
            const result = await this.uploadSvc.uploadBuffer(req.file.buffer, folder, 'image', req.file.originalname);
            this.sendCreated(res, result, 'Image uploaded to Cloudinary successfully');
        }
        catch (error) {
            next(error);
        }
    }
    async uploadDocument(req, res, next) {
        try {
            if (!req.file) {
                throw api_error_1.ApiError.badRequest('Please attach a document file to upload');
            }
            const folder = 'eat_easy/kyc_documents';
            const isPdf = req.file.mimetype === 'application/pdf';
            const resourceType = isPdf ? 'raw' : 'image';
            const result = await this.uploadSvc.uploadBuffer(req.file.buffer, folder, resourceType, req.file.originalname);
            this.sendCreated(res, result, 'KYC document uploaded to Cloudinary successfully');
        }
        catch (error) {
            next(error);
        }
    }
    async getSignature(req, res, next) {
        try {
            const requestedFolder = req.query.folder?.trim();
            const folder = ALLOWED_UPLOAD_FOLDERS.includes(requestedFolder)
                ? requestedFolder
                : 'eat_easy/uploads';
            const signatureData = this.uploadSvc.generateSignature(folder);
            this.sendSuccess(res, signatureData, 'Cloudinary upload signature generated');
        }
        catch (error) {
            next(error);
        }
    }
}
exports.UploadController = UploadController;
exports.uploadController = new UploadController();
//# sourceMappingURL=upload.controller.js.map