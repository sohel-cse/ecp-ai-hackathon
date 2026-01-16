import { Db } from "mongodb";
import { Container } from "../../shared/dependency-injection/Container";
import { MongoEventStore } from "../../infrastructure/event-store/MongoEventStore";
import { MongoOutbox } from "../../infrastructure/outbox/MongoOutbox";
import { RabbitMQMessageBus } from "../../infrastructure/messaging/RabbitMQMessageBus";
import { OutboxProcessor } from "../../infrastructure/outbox/OutboxProcessor";
import { UserReadRepository } from "../../bounded-contexts/identity/infrastructure/UserReadRepository";
import { IUserReadRepository } from "../../bounded-contexts/identity/application/interfaces/IUserReadRepository";
import { RegisterUserCommandHandler } from "../../bounded-contexts/identity/application/handlers/RegisterUserCommandHandler";
import { LoginCommandHandler } from "../../bounded-contexts/identity/application/handlers/LoginCommandHandler";
import { IEventStore } from "../../building-blocks/infrastructure/IEventStore";
import { IOutbox } from "../../building-blocks/infrastructure/IOutbox";
import { IMessageBus } from "../../building-blocks/infrastructure/IMessageBus";
import { UserEventHandler } from "../../bounded-contexts/identity/application/handlers/UserEventHandler";
import { ICache } from "../../building-blocks/infrastructure/ICache";
import { RedisCache, RedisCacheConfig } from "../../infrastructure/cache/RedisCache";

export class IdentityServiceContainer extends Container {
  async setupInfrastructure(db: Db, rabbitMQUrl: string, cacheConfig?: RedisCacheConfig): Promise<void> {
    // Register Event Store
    this.register<IEventStore>(
      "EventStore",
      () => {
        const eventStore = new MongoEventStore(db);
        return eventStore;
      },
      true // singleton
    );

    // Register Outbox
    this.register<IOutbox>(
      "Outbox",
      () => {
        const outbox = new MongoOutbox(db);
        return outbox;
      },
      true // singleton
    );

    // Register Message Bus
    this.register<IMessageBus>(
      "MessageBus",
      () => {
        const messageBus = new RabbitMQMessageBus(rabbitMQUrl);
        return messageBus;
      },
      true // singleton
    );

    // Initialize Event Store
    const eventStore = this.resolve<IEventStore>("EventStore");
    if (
      "initialize" in eventStore &&
      typeof eventStore.initialize === "function"
    ) {
      await eventStore.initialize();
    }

    // Initialize Outbox
    const outbox = this.resolve<IOutbox>("Outbox");
    if ("initialize" in outbox && typeof outbox.initialize === "function") {
      await outbox.initialize();
    }

    // Register cache storage
    if (cacheConfig) {
      this.register<ICache>(
        "Cache",
        () => {
          const cache = new RedisCache(cacheConfig);
          return cache;
        },
        true // singleton
      );
    }
  }

  async setupRepositories(db: Db): Promise<void> {
    // Register User Read Repository
    this.register<IUserReadRepository>(
      "UserReadRepository",
      () => {
        const repo = new UserReadRepository(db);
        return repo;
      },
      true // singleton
    );

    // Initialize repository
    const userReadRepo =
      this.resolve<IUserReadRepository>("UserReadRepository");
    await userReadRepo.initialize?.();
  }

  setupCommandHandlers(jwtSecret: string): void {
    const eventStore = this.resolve<IEventStore>("EventStore");
    const outbox = this.resolve<IOutbox>("Outbox");
    const userReadRepo =
      this.resolve<IUserReadRepository>("UserReadRepository");

    // Register Register User Command Handler
    this.register<RegisterUserCommandHandler>(
      "RegisterUserCommandHandler",
      () => new RegisterUserCommandHandler(eventStore, outbox, userReadRepo),
      true // singleton
    );

    // Register Login Command Handler
    this.register<LoginCommandHandler>(
      "LoginCommandHandler",
      () => new LoginCommandHandler(userReadRepo, jwtSecret, eventStore, outbox),
      true // singleton
    );
  }

  setupEventHandlers(): void {
    const userReadRepo =
      this.resolve<IUserReadRepository>("UserReadRepository");

    // Register User Event Handler
    this.register<UserEventHandler>(
      "UserEventHandler",
      () => new UserEventHandler(userReadRepo),
      true // singleton
    );
  }

  async setupOutboxProcessor(): Promise<void> {
    const outbox = this.resolve<IOutbox>("Outbox");
    const messageBus = this.resolve<IMessageBus>("MessageBus");

    const pollingInterval =
      Number(process.env.OUTBOX_POLLING_INTERVAL_MS) || 1000;
    const batchSize = Number(process.env.OUTBOX_BATCH_SIZE) || 50;

    // Register Outbox Processor
    this.register<OutboxProcessor>(
      "OutboxProcessor",
      () => new OutboxProcessor(outbox, messageBus, pollingInterval, batchSize),
      true // singleton
    );

    // Start outbox processor
    const outboxProcessor = this.resolve<OutboxProcessor>("OutboxProcessor");
    await outboxProcessor.start();
  }

  async initialize(
    db: Db,
    rabbitMQUrl: string,
    jwtSecret: string,
    cacheConfig?: RedisCacheConfig
  ): Promise<void> {
    await this.setupInfrastructure(db, rabbitMQUrl, cacheConfig);
    await this.setupRepositories(db);
    this.setupCommandHandlers(jwtSecret);
    this.setupEventHandlers();
    await this.setupOutboxProcessor();
  }
}
