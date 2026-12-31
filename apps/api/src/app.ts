import express, { type Express } from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import type { Redis } from 'ioredis';
import type { ServerConfig } from '@utkarsh/config';
import type { PrismaClient } from '@utkarsh/db';
import type {
  DocumentStorageProvider,
  MetaLeadAdsClient,
} from '@utkarsh/integrations';
import { API_CONSTANTS } from './constants/index.js';
import { createApiControllers } from './controllers/index.js';
import { errorHandlerMiddleware, notFoundMiddleware } from './errors/index.js';
import { requestIdMiddleware } from './middleware/index.js';
import { createLogger } from './observability/logger.js';
import { createApiRepositories } from './repositories/index.js';
import { createV1Router } from './routes/v1/index.js';
import { createApiServices } from './services/index.js';

export interface AppDependencies {
  config: ServerConfig;
  prisma: PrismaClient;
  redis: Redis;
  metaClient?: MetaLeadAdsClient;
  storageProvider?: DocumentStorageProvider;
}

export function createApp(deps: AppDependencies): Express {
  const { config, prisma, redis } = deps;
  const app = express();
  const logger = createLogger(config.nodeEnv);

  if (config.trustProxy) {
    app.set('trust proxy', API_CONSTANTS.TRUST_PROXY_HOPS);
  }

  app.disable('x-powered-by');
  app.use(requestIdMiddleware);
  app.use(
    helmet({
      contentSecurityPolicy: config.nodeEnv === 'production' ? undefined : false,
      crossOriginResourcePolicy: { policy: 'same-site' },
    })
  );
  app.use(
    cors({
      origin(origin, cb) {
        if (!origin || config.allowedOrigins.includes(origin)) {
          cb(null, true);
          return;
        }
        cb(new Error('Origin not allowed by CORS'));
      },
      credentials: true,
      methods: [...API_CONSTANTS.ALLOWED_CORS_METHODS],
    })
  );
  app.use(cookieParser());

  app.use(
    `${API_CONSTANTS.API_V1_PREFIX}/customer/applications/:id/documents/upload`,
    express.json({ limit: '10mb' })
  );

  app.use(
    express.json({
      limit: API_CONSTANTS.JSON_BODY_LIMIT,
      verify: (req, _res, buf) => {
        (req as express.Request).rawBody = buf;
      },
    })
  );

  app.use(
    pinoHttp({
      logger,
      customProps: (req) => ({ requestId: (req as express.Request).requestId }),
    })
  );

  const repos = createApiRepositories(prisma, redis);
  const services = createApiServices(config, repos, {
    metaClient: deps.metaClient,
    storageProvider: deps.storageProvider,
  });
  const controllers = createApiControllers(config, repos, services);

  app.use(
    API_CONSTANTS.API_V1_PREFIX,
    createV1Router({ config, redis, repos, controllers })
  );
  app.use(notFoundMiddleware);
  app.use(errorHandlerMiddleware(config.nodeEnv === 'production'));

  return app;
}
