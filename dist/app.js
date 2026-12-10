"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.application = exports.App = void 0;
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const helmet_1 = __importDefault(require("helmet"));
const morgan_1 = __importDefault(require("morgan"));
const mongoose_1 = __importDefault(require("mongoose"));
const env_1 = require("./config/env");
const redis_1 = require("./config/redis");
const error_middleware_1 = require("./middlewares/error.middleware");
const rate_limit_middleware_1 = require("./middlewares/rate-limit.middleware");
const api_error_1 = require("./utils/api-error");
// Modular routes
const auth_routes_1 = __importDefault(require("./routes/auth.routes"));
const restaurant_routes_1 = __importDefault(require("./routes/restaurant.routes"));
const order_routes_1 = __importDefault(require("./routes/order.routes"));
const wallet_routes_1 = __importDefault(require("./routes/wallet.routes"));
const chat_routes_1 = __importDefault(require("./routes/chat.routes"));
const call_routes_1 = __importDefault(require("./routes/call.routes"));
const rider_routes_1 = __importDefault(require("./routes/rider.routes"));
const upload_routes_1 = __importDefault(require("./routes/upload.routes"));
const verification_routes_1 = __importDefault(require("./routes/verification.routes"));
const admin_routes_1 = __importDefault(require("./routes/admin.routes"));
const payment_routes_1 = __importDefault(require("./routes/payment.routes"));
const review_routes_1 = __importDefault(require("./routes/review.routes"));
const promo_routes_1 = __importDefault(require("./routes/promo.routes"));
const referral_routes_1 = __importDefault(require("./routes/referral.routes"));
const role_routes_1 = __importDefault(require("./routes/role.routes"));
class App {
    app;
    constructor() {
        this.app = (0, express_1.default)();
        this.configureMiddleware();
        this.configureRoutes();
        this.configureErrorHandling();
    }
    getExpressApp() {
        return this.app;
    }
    configureMiddleware() {
        this.app.use((0, helmet_1.default)());
        // In production, restrict CORS to configured origins; in development, allow flexible origin reflection
        const corsOrigin = env_1.config.isProduction
            ? (env_1.config.cors.origin === '*' ? false : env_1.config.cors.origin)
            : true;
        this.app.use((0, cors_1.default)({ origin: corsOrigin, credentials: true }));
        this.app.use(express_1.default.json());
        this.app.use(express_1.default.urlencoded({ extended: true }));
        // Global rate limiting across all API endpoints
        this.app.use('/api', rate_limit_middleware_1.apiLimiter);
        if (!env_1.config.isProduction) {
            this.app.use((0, morgan_1.default)('dev'));
        }
    }
    configureRoutes() {
        // Production-Grade Deep Health Check
        this.app.get('/health', async (req, res) => {
            const mongoStatus = mongoose_1.default.connection.readyState === 1 ? 'healthy' : 'degraded';
            let redisStatus = 'degraded';
            let redisLatencyMs = -1;
            try {
                const start = Date.now();
                await redis_1.redisClient.ping();
                redisLatencyMs = Date.now() - start;
                redisStatus = 'healthy';
            }
            catch {
                redisStatus = 'unavailable';
            }
            const isOverallHealthy = mongoStatus === 'healthy';
            res.status(isOverallHealthy ? 200 : 503).json({
                status: isOverallHealthy ? 'healthy' : 'degraded',
                uptimeSeconds: Math.floor(process.uptime()),
                timestamp: new Date().toISOString(),
                service: 'Eat-Easy Core API',
                components: {
                    mongodb: { status: mongoStatus, database: mongoose_1.default.connection.name },
                    redis: { status: redisStatus, latencyMs: redisLatencyMs },
                },
            });
        });
        // Root Welcome Endpoint
        this.app.get('/', (req, res) => {
            res.status(200).json({
                name: 'Eat-Easy API',
                version: '1.2.0',
                architecture: 'Object-Oriented Architecture (OOP)',
                features: [
                    'Google Authentication (Sign in & Sign up)',
                    'Dedicated Administrator Management & Fleet Oversight',
                    'Food Delivery (Immediate & Scheduled)',
                    'Gift a Delivery with Custom Greeting',
                    'In-App Calling (ZegoCloud RTC)',
                    'In-App Chat (Socket.io + Redis)',
                    'User Wallet Ledger with Double-Spend Protection',
                    'Cloudinary Image & KYC Document Uploads',
                    'Vendor/Rider Manual Document Verification & MetaMap Integration',
                ],
                endpoints: {
                    auth: '/api/auth',
                    admin: '/api/admin',
                    restaurants: '/api/restaurants',
                    orders: '/api/orders',
                    wallet: '/api/wallet',
                    chat: '/api/chat',
                    calls: '/api/calls',
                    riders: '/api/riders',
                    uploads: '/api/uploads',
                    verification: '/api/verification',
                    health: '/health',
                },
            });
        });
        // Mount API modules
        this.app.use('/api/auth', auth_routes_1.default);
        this.app.use('/api/admin', admin_routes_1.default);
        this.app.use('/api/restaurants', restaurant_routes_1.default);
        this.app.use('/api/orders', order_routes_1.default);
        this.app.use('/api/wallet', wallet_routes_1.default);
        this.app.use('/api/chat', chat_routes_1.default);
        this.app.use('/api/calls', call_routes_1.default);
        this.app.use('/api/riders', rider_routes_1.default);
        this.app.use('/api/uploads', upload_routes_1.default);
        this.app.use('/api/verification', verification_routes_1.default);
        this.app.use('/api/payment', payment_routes_1.default);
        this.app.use('/api/reviews', review_routes_1.default);
        this.app.use('/api/promos', promo_routes_1.default);
        this.app.use('/api/referrals', referral_routes_1.default);
        this.app.use('/api/admin/roles', role_routes_1.default);
    }
    configureErrorHandling() {
        // 404 handler
        this.app.use((req, res, next) => {
            next(api_error_1.ApiError.notFound(`Cannot ${req.method} ${req.originalUrl}`));
        });
        // Central Exception Handler
        this.app.use(error_middleware_1.errorHandler);
    }
}
exports.App = App;
exports.application = new App();
exports.default = exports.application.getExpressApp();
//# sourceMappingURL=app.js.map