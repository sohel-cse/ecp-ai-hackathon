import { DomainEvent } from './DomainEvent';

export abstract class AggregateRoot {
  protected _version: number = 0;
  private _uncommittedEvents: DomainEvent[] = [];

  get version(): number {
    return this._version;
  }

  get uncommittedEvents(): ReadonlyArray<DomainEvent> {
    return this._uncommittedEvents;
  }

  protected addDomainEvent(event: DomainEvent): void {
    this._uncommittedEvents.push(event);
    this._version++;
  }

  public clearUncommittedEvents(): void {
    this._uncommittedEvents = [];
  }

  public abstract get id(): string;

  public abstract get aggregateType(): string;
}
