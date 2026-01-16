import { AggregateRoot } from '../../../building-blocks/domain/AggregateRoot';
import { Result } from '../../../building-blocks/domain/Result';
import { UserRegisteredEvent, UserLoggedInEvent, UserRoleChangedEvent } from './events';
import bcrypt from 'bcrypt';

export enum UserRole {
  CUSTOMER = 'customer',
  ADMIN = 'admin',
}

export enum UserStatus {
  ACTIVE = 'active',
  SUSPENDED = 'suspended',
}

export class User extends AggregateRoot {
  private constructor(
    private readonly _id: string,
    private _email: string,
    private _passwordHash: string,
    private _name: string,
    private _role: UserRole,
    private _status: UserStatus,
    private _createdAt: Date
  ) {
    super();
  }

  get id(): string {
    return this._id;
  }

  get aggregateType(): string {
    return 'User';
  }

  get email(): string {
    return this._email;
  }

  get name(): string {
    return this._name;
  }

  get role(): UserRole {
    return this._role;
  }

  get status(): UserStatus {
    return this._status;
  }

  static reconstruct(
    id: string,
    email: string,
    passwordHash: string,
    name: string,
    role: UserRole,
    status: UserStatus,
    createdAt: Date,
    version: number
  ): User {
    const user = new User(id, email, passwordHash, name, role, status, createdAt);
    (user as any)._version = version;
    return user;
  }

  static async register(
    id: string,
    email: string,
    password: string,
    name: string,
    role: UserRole = UserRole.CUSTOMER
  ): Promise<Result<User>> {
    if (!email || !email.includes('@')) {
      return Result.fail('Invalid email');
    }

    if (!password || password.length < 6) {
      return Result.fail('Password must be at least 6 characters');
    }

    if (!name || name.trim().length === 0) {
      return Result.fail('Name is required');
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = new User(
      id,
      email,
      passwordHash,
      name,
      role,
      UserStatus.ACTIVE,
      new Date()
    );

    const event = new UserRegisteredEvent(id, email, name, role, passwordHash);
    user.addDomainEvent(event);

    return Result.ok(user);
  }

  async validatePassword(password: string): Promise<boolean> {
    return await bcrypt.compare(password, this._passwordHash);
  }

  recordLogin(): void {
    const event = new UserLoggedInEvent(this._id, this._email);
    this.addDomainEvent(event);
  }

  changeRole(newRole: UserRole): Result<void> {
    if (this._status !== UserStatus.ACTIVE) {
      return Result.fail('Cannot change role of inactive user');
    }

    const oldRole = this._role;
    this._role = newRole;

    const event = new UserRoleChangedEvent(this._id, oldRole, newRole);
    this.addDomainEvent(event);

    return Result.ok();
  }

  suspend(): Result<void> {
    if (this._status === UserStatus.SUSPENDED) {
      return Result.fail('User is already suspended');
    }

    this._status = UserStatus.SUSPENDED;
    return Result.ok();
  }

  activate(): Result<void> {
    if (this._status === UserStatus.ACTIVE) {
      return Result.fail('User is already active');
    }

    this._status = UserStatus.ACTIVE;
    return Result.ok();
  }
}
