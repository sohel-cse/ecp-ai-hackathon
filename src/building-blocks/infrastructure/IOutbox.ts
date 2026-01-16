import { DomainEvent } from '../domain/DomainEvent';

export interface OutboxMessage {
  id: string;
  eventId: string;
  aggregateId: string;
  aggregateType: string;
  eventType: string;
  payload: any;
  occurredOn: Date;
  processedOn?: Date;
  status: 'pending' | 'processed' | 'failed';
  retryCount: number;
  error?: string;
}

export interface IOutbox {
  add(event: DomainEvent): Promise<void>;
  addBatch(events: DomainEvent[]): Promise<void>;
  getPendingMessages(limit: number): Promise<OutboxMessage[]>;
  markAsProcessed(messageId: string): Promise<void>;
  markAsFailed(messageId: string, error: string): Promise<void>;
}
