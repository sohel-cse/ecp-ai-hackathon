import { Command } from '../../../../building-blocks/application/Command';
import { UserRole } from '../../domain/User';

export class RegisterUserCommand implements Command {
  public readonly commandId: string;
  public readonly timestamp: Date;

  constructor(
    public readonly email: string,
    public readonly password: string,
    public readonly name: string,
    public readonly role: UserRole = UserRole.CUSTOMER
  ) {
    this.commandId = `register-${Date.now()}`;
    this.timestamp = new Date();
  }
}
