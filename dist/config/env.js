"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.config = void 0;
const dotenv_1 = __importDefault(require("dotenv"));
const path_1 = __importDefault(require("path"));
// Load environment variables from .env file
dotenv_1.default.config({ path: path_1.default.resolve(process.cwd(), '.env') });
exports.config = {
    env: process.env.NODE_ENV || 'development',
    isProduction: process.env.NODE_ENV === 'production',
    port: parseInt(process.env.PORT || '5000', 10),
    // Database
    mongo: {
        uri: process.env.MONGO_URI || 'mongodb://localhost:27017/eat_easy',
    },
    // Redis
    redis: {
        url: process.env.REDIS_URL || undefined,
        host: process.env.REDIS_HOST || '127.0.0.1',
        port: parseInt(process.env.REDIS_PORT || '6379', 10),
        password: process.env.REDIS_PASSWORD || undefined,
        tls: process.env.REDIS_TLS === 'true' ||
            !!(process.env.REDIS_URL && process.env.REDIS_URL.startsWith('rediss://')),
    },
    // JWT
    jwt: {
        secret: process.env.JWT_SECRET || 'eat_easy_super_secret_jwt_key_2026_dev',
        expiresIn: process.env.JWT_EXPIRES_IN || '7d',
        refreshSecret: process.env.JWT_REFRESH_SECRET ||
            process.env.WT_REFRESH_SECRET ||
            'eat_easy_super_secret_refresh_key_2026_dev',
        refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
    },
    // ZegoCloud Real-time Calling
    zego: {
        appId: parseInt(process.env.ZEGO_APP_ID || '123456789', 10),
        serverSecret: process.env.ZEGO_SERVER_SECRET || '0123456789abcdef0123456789abcdef',
        tokenExpirySeconds: parseInt(process.env.ZEGO_TOKEN_EXPIRY_SECONDS || '3600', 10),
    },
    // Cloudinary Image & Document Uploads
    cloudinary: {
        cloudName: process.env.CLOUDINARY_CLOUD_NAME || 'eat_easy_cloud',
        apiKey: process.env.CLOUDINARY_API_KEY || '123456789012345',
        apiSecret: process.env.CLOUDINARY_API_SECRET || 'abcdefghijklmnopqrstuvwxyz12',
    },
    // MetaMap KYC Document Verification
    metamap: {
        clientId: process.env.METAMAP_CLIENT_ID || 'mock_metamap_client_id',
        clientSecret: process.env.METAMAP_CLIENT_SECRET || 'mock_metamap_client_secret',
        webhookSecret: process.env.METAMAP_WEBHOOK_SECRET || 'mock_metamap_webhook_secret',
    },
    // Google OAuth
    google: {
        clientId: process.env.GOOGLE_CLIENT_ID || 'eat_easy_google_client_id.apps.googleusercontent.com',
    },
    // OPay Payment Gateway (Dedicated Wallet Top-up Channel)
    opay: {
        merchantId: process.env.OPAY_MERCHANT_ID || 'mock_opay_merchant_id',
        publicKey: process.env.OPAY_PUBLIC_KEY || 'mock_opay_public_key',
        secretKey: process.env.OPAY_SECRET_KEY || 'mock_opay_secret_key',
        baseUrl: process.env.OPAY_BASE_URL || 'https://testapi.opaycheckout.com/api/v1/international/',
    },
    // Flutterwave Payment Gateway (Primary Payment Provider: Cards, Bank Transfers & Payouts)
    flutterwave: {
        publicKey: process.env.FLW_PUBLIC_KEY || 'FLWPUBK_TEST-mock-key',
        secretKey: process.env.FLW_SECRET_KEY || 'FLWSECK_TEST-mock-key',
        encryptionKey: process.env.FLW_ENCRYPTION_KEY || 'FLWSECK_TEST_ENC-mock-key',
        webhookSecretHash: process.env.FLW_WEBHOOK_HASH || 'eat_easy_flw_webhook_secret_2026',
        baseUrl: process.env.FLW_BASE_URL || 'https://api.flutterwave.com/v3',
    },
    // CORS
    cors: {
        origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : '*',
    },
};
// Production Security Safeguard
if (exports.config.isProduction) {
    if (exports.config.jwt.secret === 'eat_easy_super_secret_jwt_key_2026') {
        throw new Error('[Fatal Security Exception] Insecure default JWT_SECRET detected in production! Provide a unique, strong JWT_SECRET environment variable.');
    }
}
//# sourceMappingURL=env.js.map