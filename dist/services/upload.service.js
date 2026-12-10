"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.uploadService = exports.UploadService = void 0;
const cloudinary_1 = require("cloudinary");
const env_1 = require("../config/env");
const api_error_1 = require("../utils/api-error");
class UploadService {
    constructor() {
        cloudinary_1.v2.config({
            cloud_name: env_1.config.cloudinary.cloudName,
            api_key: env_1.config.cloudinary.apiKey,
            api_secret: env_1.config.cloudinary.apiSecret,
            secure: true,
        });
    }
    /**
     * Upload buffer directly to Cloudinary
     */
    async uploadBuffer(buffer, folder = 'eat_easy', resourceType = 'auto', originalFilename) {
        return new Promise((resolve, reject) => {
            const uploadStream = cloudinary_1.v2.uploader.upload_stream({
                folder,
                resource_type: resourceType,
                use_filename: true,
                unique_filename: true,
            }, (error, result) => {
                if (error || !result) {
                    console.error('[Cloudinary Upload Error]', error);
                    return reject(api_error_1.ApiError.internal(`Cloudinary upload failed: ${error?.message || 'Unknown error'}`));
                }
                resolve({
                    url: result.url,
                    secureUrl: result.secure_url,
                    publicId: result.public_id,
                    format: result.format || 'bin',
                    bytes: result.bytes,
                    resourceType: result.resource_type,
                    originalFilename: originalFilename || result.original_filename,
                });
            });
            uploadStream.end(buffer);
        });
    }
    /**
     * Generate signature for client-side direct uploads (SDKs & React Native)
     */
    generateSignature(folder = 'eat_easy') {
        const timestamp = Math.round(new Date().getTime() / 1000);
        const paramsToSign = {
            folder,
            timestamp,
        };
        const signature = cloudinary_1.v2.utils.api_sign_request(paramsToSign, env_1.config.cloudinary.apiSecret);
        return {
            signature,
            timestamp,
            apiKey: env_1.config.cloudinary.apiKey,
            cloudName: env_1.config.cloudinary.cloudName,
            folder,
        };
    }
    /**
     * Delete asset from Cloudinary
     */
    async deleteAsset(publicId, resourceType = 'image') {
        try {
            await cloudinary_1.v2.uploader.destroy(publicId, { resource_type: resourceType });
        }
        catch (err) {
            console.warn(`[Cloudinary Destroy Warning] ${publicId}:`, err.message);
        }
    }
}
exports.UploadService = UploadService;
exports.uploadService = new UploadService();
//# sourceMappingURL=upload.service.js.map