import express, { Application, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import swaggerUi from 'swagger-ui-express';
import { openapiSpec } from './docs/openapi';
import mongoose from 'mongoose';
import { config } from './config/env';
import { redisClient } from './config/redis';
import { errorHandler } from './middlewares/error.middleware';
import { apiLimiter } from './middlewares/rate-limit.middleware';
import { ApiError } from './utils/api-error';

// Modular routes
import authRoutes from './routes/auth.routes';
import restaurantRoutes from './routes/restaurant.routes';
import orderRoutes from './routes/order.routes';
import walletRoutes from './routes/wallet.routes';
import chatRoutes from './routes/chat.routes';
import callRoutes from './routes/call.routes';
import riderRoutes from './routes/rider.routes';
import uploadRoutes from './routes/upload.routes';
import verificationRoutes from './routes/verification.routes';
import adminRoutes from './routes/admin.routes';
import paymentRoutes from './routes/payment.routes';
import reviewRoutes from './routes/review.routes';
import promoRoutes from './routes/promo.routes';
import referralRoutes from './routes/referral.routes';
import roleRoutes from './routes/role.routes';
import vendorRoutes from './routes/vendor.routes';

export class App {
  private readonly app: Application;

  constructor() {
    this.app = express();
    this.configureMiddleware();
    this.configureRoutes();
    this.configureErrorHandling();
  }

  public getExpressApp(): Application {
    return this.app;
  }

  private configureMiddleware(): void {
    // Swagger UI uses inline scripts and styles, so the strict CSP is disabled
    // for the docs page to render correctly.
    this.app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }));
    // In production, restrict CORS to configured origins; in development, allow flexible origin reflection
    const corsOrigin = config.isProduction
      ? (config.cors.origin === '*' ? false : config.cors.origin)
      : true;
    this.app.use(cors({ origin: corsOrigin, credentials: true }));
    this.app.use(express.json());
    this.app.use(express.urlencoded({ extended: true }));

    // Global rate limiting across all API endpoints
    this.app.use('/api', apiLimiter);

    if (!config.isProduction) {
      this.app.use(morgan('dev'));
    }
  }

  private configureRoutes(): void {
    // Production-Grade Deep Health Check
    this.app.get('/health', async (req: Request, res: Response) => {
      const mongoStatus = mongoose.connection.readyState === 1 ? 'healthy' : 'degraded';
      let redisStatus = 'degraded';
      let redisLatencyMs = -1;

      try {
        const start = Date.now();
        await redisClient.ping();
        redisLatencyMs = Date.now() - start;
        redisStatus = 'healthy';
      } catch {
        redisStatus = 'unavailable';
      }

      const isOverallHealthy = mongoStatus === 'healthy';

      res.status(isOverallHealthy ? 200 : 503).json({
        status: isOverallHealthy ? 'healthy' : 'degraded',
        uptimeSeconds: Math.floor(process.uptime()),
        timestamp: new Date().toISOString(),
        service: 'Eat-Easy Core API',
        components: {
          mongodb: { status: mongoStatus, database: mongoose.connection.name },
          redis: { status: redisStatus, latencyMs: redisLatencyMs },
        },
      });
    });

    // Root Welcome Endpoint
    this.app.get('/', (req: Request, res: Response) => {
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

    // Interactive API docs
    this.app.get('/docs.json', (req: Request, res: Response) => {
      res.status(200).json(openapiSpec);
    });
    this.app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapiSpec));

    // Mount API modules
    this.app.use('/api/auth', authRoutes);
    this.app.use('/api/admin', adminRoutes);
    this.app.use('/api/restaurants', restaurantRoutes);
    this.app.use('/api/orders', orderRoutes);
    this.app.use('/api/wallet', walletRoutes);
    this.app.use('/api/chat', chatRoutes);
    this.app.use('/api/calls', callRoutes);
    this.app.use('/api/riders', riderRoutes);
    this.app.use('/api/uploads', uploadRoutes);
    this.app.use('/api/verification', verificationRoutes);
    this.app.use('/api/payment', paymentRoutes);
    this.app.use('/api/reviews', reviewRoutes);
    this.app.use('/api/promos', promoRoutes);
    this.app.use('/api/referrals', referralRoutes);
    this.app.use('/api/admin/roles', roleRoutes);
    this.app.use('/api/vendor', vendorRoutes);
  }

  private configureErrorHandling(): void {
    // 404 handler
    this.app.use((req: Request, res: Response, next: NextFunction) => {
      next(ApiError.notFound(`Cannot ${req.method} ${req.originalUrl}`));
    });

    // Central Exception Handler
    this.app.use(errorHandler);
  }
}

export const application = new App();
export default application.getExpressApp();
