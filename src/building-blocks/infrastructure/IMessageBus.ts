import { DomainEvent } from '../domain/DomainEvent';

export interface IMessageBus {
  // Fanout exchange methods (broadcast to all subscribers)
  publish(event: DomainEvent): Promise<void>;
  publishBatch(events: DomainEvent[]): Promise<void>;
  subscribe(eventType: string, handler: (event: DomainEvent) => Promise<void>): Promise<void>;

  // Direct queue methods (one-to-one messaging)
  sendToQueue(queueName: string, message: DomainEvent): Promise<void>;
  consumeFromQueue(queueName: string, handler: (event: DomainEvent) => Promise<void>): Promise<void>;

  connect(): Promise<void>;
  disconnect(): Promise<void>;
}
