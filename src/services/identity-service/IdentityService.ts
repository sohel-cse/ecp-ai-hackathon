import express, { Express } from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { MongoDBConnection } from "../../infrastructure/database/MongoConnection";
import { OutboxProcessor } from "../../infrastructure/outbox/OutboxProcessor";
import { IdentityServiceContainer } from "./container";
import { createIdentityRoutes } from "./routes";
import { RegisterUserCommandHandler } from "../../bounded-contexts/identity/application/handlers/RegisterUserCommandHandler";
import { LoginCommandHandler } from "../../bounded-contexts/identity/application/handlers/LoginCommandHandler";
import { IMessageBus } from "../../building-blocks/infrastructure/IMessageBus";
import { UserEventHandler } from "../../bounded-contexts/identity/application/handlers/UserEventHandler";
import { RedisCacheConfig } from "../../infrastructure/cache/RedisCache";
import { ICache } from "../../building-blocks/infrastructure/ICache";

export class IdentityService {
  private app: Express;
  private mongoConnection: MongoDBConnection;
  private container: IdentityServiceContainer;

  constructor(private readonly port: number) {
    this.app = express();
    this.mongoConnection = MongoDBConnection.getInstance();
    this.container = new IdentityServiceContainer();
  }

  async initialize(): Promise<void> {
    console.log("[Identity Service] Initializing...");

    // Connect to databases
    await this.mongoConnection.connect(
      process.env.MONGODB_URI || "mongodb://localhost:27017/identity-service",
      "identity-service"
    );

    const db = this.mongoConnection.getDb();
    const rabbitMQUrl = process.env.RABBITMQ_URL || "amqp://localhost:5672";
    const jwtSecret = process.env.JWT_SECRET || "your-secret-key";

    const cacheConfig: RedisCacheConfig = {
      host: process.env.REDIS_HOST || 'localhost',
      port: Number(process.env.REDIS_PORT) || 6379,
      username: process.env.REDIS_USERNAME || 'default',
      password: process.env.REDIS_PASSWORD || '',
      keyPrefix: 'identity-service',
      defaultTtl: 3600, // 1 hour
    };

    // Initialize container with all dependencies
    await this.container.initialize(db, rabbitMQUrl, jwtSecret, cacheConfig);

    // Resolve dependencies from container
    const messageBus = this.container.resolve<IMessageBus>("MessageBus");
    await messageBus.connect();

    // Resolve dependencies from container
    const cache = this.container.resolve<ICache>("Cache");
    await cache.connect();

    const registerHandler = this.container.resolve<RegisterUserCommandHandler>(
      "RegisterUserCommandHandler"
    );
    const loginHandler = this.container.resolve<LoginCommandHandler>(
      "LoginCommandHandler"
    );
    const userEventHandler =
      this.container.resolve<UserEventHandler>("UserEventHandler");

    messageBus.subscribe("UserRegistered", async (event) => {
      if (userEventHandler.canHandle(event.eventType)) {
        await userEventHandler.handle(event);
        // cache.set(`user:${event.payload.userId}`, event.payload);
      }

    });

    messageBus.subscribe("UserRoleChanged", async (event) => {
      if (userEventHandler.canHandle(event.eventType)) {
        await userEventHandler.handle(event);
      }
    });

    // Configure middleware
    this.app.use(helmet());
    this.app.use(cors());
    this.app.use(express.json());
    this.app.use(morgan("dev"));

    // Register routes
    this.app.use(
      "/api/auth",
      createIdentityRoutes(registerHandler, loginHandler)
    );

    // Health check
    this.app.get("/health", (_req, res) => {
      res.status(200).json({
        service: "identity-service",
        status: "healthy",
        timestamp: new Date(),
      });
    });

    console.log("[Identity Service] Initialized successfully");
  }

  async start(): Promise<void> {
    await this.initialize();

    this.app.listen(this.port, () => {
      console.log(`[Identity Service] Running on port ${this.port}`);
    });
  }

  async shutdown(): Promise<void> {
    console.log("[Identity Service] Shutting down...");

    const outboxProcessor =
      this.container.resolve<OutboxProcessor>("OutboxProcessor");
    await outboxProcessor.stop();

    const messageBus = this.container.resolve<IMessageBus>("MessageBus");
    await messageBus.disconnect();

    const cache = this.container.resolve<ICache>("Cache");
    await cache.disconnect();

    await this.mongoConnection.disconnect();
    console.log("[Identity Service] Shut down successfully");
  }
}
