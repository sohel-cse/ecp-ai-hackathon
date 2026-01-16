import { CommandHandler } from '../../../../building-blocks/application/Command';
import { Result } from '../../../../building-blocks/domain/Result';
import { LoginCommand } from '../commands/LoginCommand';
import { IUserReadRepository } from '../interfaces/IUserReadRepository';
import { IEventStore } from '../../../../building-blocks/infrastructure/IEventStore';
import { IOutbox } from '../../../../building-blocks/infrastructure/IOutbox';
import { User, UserRole, UserStatus } from '../../domain/User';
import jwt from 'jsonwebtoken';

export interface LoginResult {
  token: string;
  userId: string;
  email: string;
  name: string;
  role: string;
}

export class LoginCommandHandler implements CommandHandler<LoginCommand, Result<LoginResult>> {
  constructor(
    private readonly userReadRepository: IUserReadRepository,
    private readonly jwtSecret: string,
    private readonly eventStore: IEventStore,
    private readonly outbox: IOutbox
  ) { }

  async handle(command: LoginCommand): Promise<Result<LoginResult>> {
    // Query read model for user
    const userReadModel = await this.userReadRepository.findByEmail(command.email);
    if (!userReadModel) {
      return Result.fail('Invalid credentials');
    }

    if (userReadModel.status !== 'active') {
      return Result.fail('Account is not active');
    }

    const bcrypt = require('bcrypt');
    const isValid = await bcrypt.compare(command.password, userReadModel.passwordHash);

    if (!isValid) {
      return Result.fail('Invalid credentials');
    }

    // Reconstruct User aggregate from read model and event store
    const events = await this.eventStore.getEvents(userReadModel.id, 'User');
    const userAggregate = User.reconstruct(
      userReadModel.id,
      userReadModel.email,
      userReadModel.passwordHash,
      userReadModel.name,
      userReadModel.role as UserRole,
      userReadModel.status as UserStatus,
      userReadModel.createdAt,
      events.length
    );

    // Record login through the aggregate (domain event created here)
    userAggregate.recordLogin();

    // Save events to event store
    await this.eventStore.appendEvents(
      userAggregate.id,
      userAggregate.aggregateType,
      [...userAggregate.uncommittedEvents],
      userAggregate.version - userAggregate.uncommittedEvents.length
    );

    // Add events to outbox for publishing
    await this.outbox.addBatch([...userAggregate.uncommittedEvents]);

    // Clear uncommitted events
    userAggregate.clearUncommittedEvents();

    // Generate JWT token
    const token = jwt.sign(
      {
        userId: userReadModel.id,
        email: userReadModel.email,
        role: userReadModel.role
      },
      this.jwtSecret,
      { expiresIn: '7d' }
    );

    return Result.ok({
      token,
      userId: userReadModel.id,
      email: userReadModel.email,
      name: userReadModel.name,
      role: userReadModel.role
    });
  }
}
