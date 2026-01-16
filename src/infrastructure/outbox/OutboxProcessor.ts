import { IOutbox } from '../../building-blocks/infrastructure/IOutbox';
import { IMessageBus } from '../../building-blocks/infrastructure/IMessageBus';
import { DomainEvent } from '../../building-blocks/domain/DomainEvent';

export class OutboxProcessor {
  private isRunning = false;
  private intervalId: NodeJS.Timeout | null = null;

  constructor(
    private readonly outbox: IOutbox,
    private readonly messageBus: IMessageBus,
    private readonly pollingIntervalMs: number = 1000,
    private readonly batchSize: number = 50
  ) { }

  async start(): Promise<void> {
    if (this.isRunning) {
      console.log('Outbox processor is already running');
      return;
    }

    this.isRunning = true;
    console.log('Starting outbox processor...');

    this.intervalId = setInterval(async () => {
      await this.processMessages();
    }, this.pollingIntervalMs);
  }

  async stop(): Promise<void> {
    this.isRunning = false;
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    console.log('Outbox processor stopped');
  }

  private async processMessages(): Promise<void> {
    try {
      const messages = await this.outbox.getPendingMessages(this.batchSize);

      for (const message of messages) {
        try {
          // Reconstruct domain event from outbox message
          const event: DomainEvent = {
            eventId: message.eventId,
            aggregateId: message.aggregateId,
            aggregateType: message.aggregateType,
            eventType: message.eventType,
            occurredOn: message.occurredOn,
            version: 1,
            payload: message.payload,
          };

          // Publish to message bus
          await this.messageBus.publish(event);


          // Mark as processed
          await this.outbox.markAsProcessed(message.id);

          console.log(`Published event ${message.eventId} to message bus`);
        } catch (error) {
          console.error(`Failed to process message ${message.id}:`, error);
          await this.outbox.markAsFailed(
            message.id,
            error instanceof Error ? error.message : 'Unknown error'
          );
        }
      }
    } catch (error) {
      console.error('Error in outbox processor:', error);
    }
  }
}
