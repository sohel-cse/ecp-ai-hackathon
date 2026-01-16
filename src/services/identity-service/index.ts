import dotenv from 'dotenv';
import { IdentityService } from './IdentityService';

dotenv.config();

const port = Number(process.env.IDENTITY_SERVICE_PORT) || 3001;
const service = new IdentityService(port);

service.start().catch((error) => {
  console.error('[Identity Service] Failed to start:', error);
  process.exit(1);
});

// Graceful shutdown
const shutdown = async () => {
  await service.shutdown();
  process.exit(0);
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
