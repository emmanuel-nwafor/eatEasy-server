export interface IUploadResult {
  url: string;
  secureUrl: string;
  publicId: string;
  format: string;
  bytes: number;
  resourceType: 'image' | 'raw' | 'video' | 'auto';
  originalFilename?: string;
}

export interface ICloudinarySignature {
  signature: string;
  timestamp: number;
  apiKey: string;
  cloudName: string;
  folder: string;
}
