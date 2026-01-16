import { Command } from '../../../../building-blocks/application/Command';

export class LoginCommand implements Command {
  public readonly commandId: string;
  public readonly timestamp: Date;

  constructor(
    public readonly email: string,
    public readonly password: string
  ) {
    this.commandId = `login-${Date.now()}`;
    this.timestamp = new Date();
  }
}
