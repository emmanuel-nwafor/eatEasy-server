import { v2 as cloudinary } from 'cloudinary';
import { config } from '../config/env';
import { IUploadResult, ICloudinarySignature } from '../types';
import { ApiError } from '../utils/api-error';

export interface IUploadService {
  uploadBuffer(
    buffer: Buffer,
    folder: string,
    resourceType?: 'image' | 'raw' | 'auto',
    originalFilename?: string
  ): Promise<IUploadResult>;
  generateSignature(folder: string): ICloudinarySignature;
  deleteAsset(publicId: string, resourceType?: 'image' | 'raw'): Promise<void>;
}

export class UploadService implements IUploadService {
  constructor() {
    cloudinary.config({
      cloud_name: config.cloudinary.cloudName,
      api_key: config.cloudinary.apiKey,
      api_secret: config.cloudinary.apiSecret,
      secure: true,
    });
  }

  /**
   * Upload buffer directly to Cloudinary
   */
  public async uploadBuffer(
    buffer: Buffer,
    folder = 'eat_easy',
    resourceType: 'image' | 'raw' | 'auto' = 'auto',
    originalFilename?: string
  ): Promise<IUploadResult> {
    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder,
          resource_type: resourceType,
          use_filename: true,
          unique_filename: true,
        },
        (error, result) => {
          if (error || !result) {
            console.error('[Cloudinary Upload Error]', error);
            return reject(ApiError.internal(`Cloudinary upload failed: ${error?.message || 'Unknown error'}`));
          }

          resolve({
            url: result.url,
            secureUrl: result.secure_url,
            publicId: result.public_id,
            format: result.format || 'bin',
            bytes: result.bytes,
            resourceType: result.resource_type as any,
            originalFilename: originalFilename || result.original_filename,
          });
        }
      );

      uploadStream.end(buffer);
    });
  }

  /**
   * Generate signature for client-side direct uploads (SDKs & React Native)
   */
  public generateSignature(folder = 'eat_easy'): ICloudinarySignature {
    const timestamp = Math.round(new Date().getTime() / 1000);
    const paramsToSign = {
      folder,
      timestamp,
    };

    const signature = cloudinary.utils.api_sign_request(
      paramsToSign,
      config.cloudinary.apiSecret
    );

    return {
      signature,
      timestamp,
      apiKey: config.cloudinary.apiKey,
      cloudName: config.cloudinary.cloudName,
      folder,
    };
  }

  /**
   * Delete asset from Cloudinary
   */
  public async deleteAsset(publicId: string, resourceType: 'image' | 'raw' = 'image'): Promise<void> {
    try {
      await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
    } catch (err: any) {
      console.warn(`[Cloudinary Destroy Warning] ${publicId}:`, err.message);
    }
  }
}

export const uploadService = new UploadService();
