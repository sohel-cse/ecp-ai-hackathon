import { DomainEvent } from '../domain/DomainEvent';
import { AggregateRoot } from '../domain/AggregateRoot';

export interface IEventStore {
  appendEvents(
    aggregateId: string,
    aggregateType: string,
    events: DomainEvent[],
    expectedVersion: number
  ): Promise<void>;

  getEvents(
    aggregateId: string,
    aggregateType: string,
    fromVersion?: number
  ): Promise<DomainEvent[]>;

  getAllEvents(aggregateType: string, fromPosition?: number, limit?: number): Promise<DomainEvent[]>;
}

export interface IEventSourcedRepository<T extends AggregateRoot> {
  save(aggregate: T): Promise<void>;
  getById(id: string): Promise<T | null>;
}
