import { DomainEvent } from '../../building-blocks/domain/DomainEvent';
import { IEventStore } from '../../building-blocks/infrastructure/IEventStore';

export class MongoEventStore implements IEventStore {
  private collection: any;

  constructor(private readonly db: any) {
    this.collection = this.db.collection('event_store');
  }

  async initialize(): Promise<void> {
    await this.collection.createIndex({ aggregateId: 1, version: 1 }, { unique: true });
    await this.collection.createIndex({ aggregateType: 1, occurredOn: 1 });
  }

  async appendEvents(
    aggregateId: string,
    aggregateType: string,
    events: DomainEvent[],
    expectedVersion: number
  ): Promise<void> {
    if (events.length === 0) return;

    // Check version for concurrency control
    const existingEvents = await this.getEvents(aggregateId, aggregateType);
    const currentVersion = existingEvents.length;

    if (currentVersion !== expectedVersion) {
      throw new Error(
        `Concurrency conflict: expected version ${expectedVersion}, but aggregate is at version ${currentVersion}`
      );
    }

    const eventDocuments = events.map((event, index) => ({
      eventId: event.eventId,
      aggregateId,
      aggregateType,
      eventType: event.eventType,
      payload: event.payload,
      occurredOn: event.occurredOn,
      version: expectedVersion + index + 1,
    }));

    await this.collection.insertMany(eventDocuments);
  }

  async getEvents(
    aggregateId: string,
    aggregateType: string,
    fromVersion: number = 0
  ): Promise<DomainEvent[]> {
    const events = await this.collection
      .find({
        aggregateId,
        aggregateType,
        version: { $gt: fromVersion }
      })
      .sort({ version: 1 })
      .toArray();

    return events.map(this.toDomainEvent);
  }

  async getAllEvents(
    aggregateType: string,
    fromPosition: number = 0,
    limit: number = 100
  ): Promise<DomainEvent[]> {
    const events = await this.collection
      .find({ aggregateType })
      .sort({ occurredOn: 1 })
      .skip(fromPosition)
      .limit(limit)
      .toArray();

    return events.map(this.toDomainEvent);
  }

  private toDomainEvent(doc: any): DomainEvent {
    return {
      eventId: doc.eventId,
      aggregateId: doc.aggregateId,
      aggregateType: doc.aggregateType,
      eventType: doc.eventType,
      occurredOn: doc.occurredOn,
      version: doc.version,
      payload: doc.payload,
    };
  }
}
