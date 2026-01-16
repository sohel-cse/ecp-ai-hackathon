import { CommandHandler } from '../../../../building-blocks/application/Command';
import { Result } from '../../../../building-blocks/domain/Result';
import { RegisterUserCommand } from '../commands/RegisterUserCommand';
import { User } from '../../domain/User';
import { IEventStore } from '../../../../building-blocks/infrastructure/IEventStore';
import { IOutbox } from '../../../../building-blocks/infrastructure/IOutbox';
import { IUserReadRepository } from '../interfaces/IUserReadRepository';
import { v4 as uuidv4 } from 'uuid';

export class RegisterUserCommandHandler implements CommandHandler<RegisterUserCommand, Result<string>> {
  constructor(
    private readonly eventStore: IEventStore,
    private readonly outbox: IOutbox,
    private readonly userReadRepository: IUserReadRepository
  ) {}

  async handle(command: RegisterUserCommand): Promise<Result<string>> {
    // Check if user already exists (query read model)
    const existingUser = await this.userReadRepository.findByEmail(command.email);
    if (existingUser) {
      return Result.fail('User with this email already exists');
    }

    // Create new user aggregate
    const userId = uuidv4();
    const userResult = await User.register(
      userId,
      command.email,
      command.password,
      command.name,
      command.role
    );

    if (userResult.isFailure) {
      return Result.fail(userResult.error);
    }

    const user = userResult.value;

    // Save events to event store
    await this.eventStore.appendEvents(
      user.id,
      user.aggregateType,
      [...user.uncommittedEvents],
      0
    );

    // Add events to outbox for publishing
    await this.outbox.addBatch([...user.uncommittedEvents]);

    // Clear uncommitted events
    user.clearUncommittedEvents();

    return Result.ok(userId);
  }
}
