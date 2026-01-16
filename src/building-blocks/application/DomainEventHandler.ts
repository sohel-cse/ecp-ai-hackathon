import { DomainEvent } from '../domain/DomainEvent';

export interface DomainEventHandler<TEvent extends DomainEvent> {
  handle(event: TEvent): Promise<void>;
  canHandle(eventType: string): boolean;
}
