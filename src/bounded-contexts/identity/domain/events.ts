import { BaseDomainEvent } from '../../../building-blocks/domain/DomainEvent';
import { UserRole } from './User';

export class UserRegisteredEvent extends BaseDomainEvent {
  constructor(
    userId: string,
    public readonly email: string,
    public readonly name: string,
    public readonly role: UserRole,
    public readonly passwordHash: string
  ) {
    super(userId, 'User', 'UserRegistered', { email, name, role, passwordHash });
  }
}

export class UserLoggedInEvent extends BaseDomainEvent {
  constructor(
    userId: string,
    public readonly email: string
  ) {
    super(userId, 'User', 'UserLoggedIn', { email, timestamp: new Date() });
  }
}

export class UserRoleChangedEvent extends BaseDomainEvent {
  constructor(
    userId: string,
    public readonly oldRole: UserRole,
    public readonly newRole: UserRole
  ) {
    super(userId, 'User', 'UserRoleChanged', { oldRole, newRole });
  }
}
