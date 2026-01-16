import { DomainEvent } from '../../building-blocks/domain/DomainEvent';
import { IOutbox, OutboxMessage } from '../../building-blocks/infrastructure/IOutbox';

export class MongoOutbox implements IOutbox {
  private collection: any;

  constructor(private readonly db: any) {
    this.collection = null;
  }

  async initialize(): Promise<void> {
    this.collection = this.db.collection('outbox');
    await this.collection.createIndex({ status: 1, occurredOn: 1 });
  }

  async add(event: DomainEvent): Promise<void> {
    const message: OutboxMessage = {
      id: `outbox-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      eventId: event.eventId,
      aggregateId: event.aggregateId,
      aggregateType: event.aggregateType,
      eventType: event.eventType,
      payload: event.payload,
      occurredOn: event.occurredOn,
      status: 'pending',
      retryCount: 0,
    };

    await this.collection.insertOne(message);
  }

  async addBatch(events: DomainEvent[]): Promise<void> {
    if (events.length === 0) return;

    const messages: OutboxMessage[] = events.map(event => ({
      id: `outbox-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      eventId: event.eventId,
      aggregateId: event.aggregateId,
      aggregateType: event.aggregateType,
      eventType: event.eventType,
      payload: event.payload,
      occurredOn: event.occurredOn,
      status: 'pending' as const,
      retryCount: 0,
    }));

    await this.collection.insertMany(messages);
  }

  async getPendingMessages(limit: number): Promise<OutboxMessage[]> {
    return await this.collection
      .find({ status: 'pending' })
      .sort({ occurredOn: 1 })
      .limit(limit)
      .toArray();
  }

  async markAsProcessed(messageId: string): Promise<void> {
    await this.collection.updateOne(
      { id: messageId },
      {
        $set: {
          status: 'processed',
          processedOn: new Date()
        }
      }
    );
  }

  async markAsFailed(messageId: string, error: string): Promise<void> {
    await this.collection.updateOne(
      { id: messageId },
      {
        $set: {
          status: 'failed',
          error,
          processedOn: new Date()
        },
        $inc: { retryCount: 1 }
      }
    );
  }
}
