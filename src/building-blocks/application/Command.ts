export interface Command {
  commandId: string;
  timestamp: Date;
}

export interface CommandHandler<TCommand extends Command, TResult> {
  handle(command: TCommand): Promise<TResult>;
}
