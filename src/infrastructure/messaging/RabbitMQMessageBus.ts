import amqp from 'amqplib';
import { DomainEvent } from '../../building-blocks/domain/DomainEvent';
import { IMessageBus } from '../../building-blocks/infrastructure/IMessageBus';

export class RabbitMQMessageBus implements IMessageBus {
  private connection: any = null;
  private channel: any = null;
  private readonly exchangeName = 'domain_events';

  constructor(private readonly connectionUrl: string) { }

  async connect(): Promise<void> {
    if (this.connection) {
      return;
    }

    this.connection = await amqp.connect(this.connectionUrl);
    this.channel = await this.connection.createChannel();

    // Create fanout exchange for broadcasting events
    await this.channel.assertExchange(this.exchangeName, 'fanout', {
      durable: true
    });

    console.log('Connected to RabbitMQ');
  }

  async publish(event: DomainEvent): Promise<void> {
    if (!this.channel) {
      throw new Error('RabbitMQ channel not initialized');
    }

    const message = Buffer.from(JSON.stringify(event));
    this.channel.publish(this.exchangeName, '', message, {
      persistent: true,
      contentType: 'application/json',
      headers: {
        eventType: event.eventType,
        aggregateType: event.aggregateType,
      }
    });
  }

  async publishBatch(events: DomainEvent[]): Promise<void> {
    for (const event of events) {
      await this.publish(event);
    }
  }

  // One-to-one queue methods (direct queue without exchange)

  async sendToQueue(queueName: string, message: DomainEvent): Promise<void> {
    if (!this.channel) {
      throw new Error('RabbitMQ channel not initialized');
    }

    await this.channel.assertQueue(queueName, { durable: true });

    const messageBuffer = Buffer.from(JSON.stringify(message));
    this.channel.sendToQueue(queueName, messageBuffer, {
      persistent: true,
      contentType: 'application/json',
      headers: {
        eventType: message.eventType,
        aggregateType: message.aggregateType,
      }
    });
  }

  async consumeFromQueue(
    queueName: string,
    handler: (event: DomainEvent) => Promise<void>
  ): Promise<void> {
    if (!this.channel) {
      throw new Error('RabbitMQ channel not initialized');
    }

    await this.channel.assertQueue(queueName, { durable: true });

    await this.channel.consume(
      queueName,
      async (msg: any) => {
        if (!msg) return;

        try {
          const event = JSON.parse(msg.content.toString()) as DomainEvent;
          await handler(event);
          this.channel!.ack(msg);
        } catch (error) {
          console.error(`Error consuming from queue ${queueName}:`, error);
          this.channel!.nack(msg, false, true);
        }
      },
      { noAck: false }
    );

    console.log(`Consuming from queue: ${queueName}`);
  }

  async subscribe(
    eventType: string,
    handler: (event: DomainEvent) => Promise<void>
  ): Promise<void> {
    if (!this.channel) {
      throw new Error('RabbitMQ channel not initialized');
    }

    // Create a queue for this event type
    const queueName = `${eventType}_queue`;
    await this.channel.assertQueue(queueName, { durable: true });
    await this.channel.bindQueue(queueName, this.exchangeName, '');

    // Consume messages
    await this.channel.consume(
      queueName,
      async (msg: any) => {
        if (!msg) return;

        try {
          const event = JSON.parse(msg.content.toString()) as DomainEvent;

          // Only handle events of the specified type
          if (event.eventType === eventType) {
            await handler(event);
            this.channel!.ack(msg);
          } else {
            // Not for us, ack anyway
            this.channel!.ack(msg);
          }
        } catch (error) {
          console.error(`Error handling event ${eventType}:`, error);
          // Reject and requeue the message
          this.channel!.nack(msg, false, true);
        }
      },
      { noAck: false }
    );

    console.log(`Subscribed to event type: ${eventType}`);
  }

  async disconnect(): Promise<void> {
    if (this.channel) {
      await this.channel.close();
    }
    if (this.connection) {
      await this.connection.close();
    }
    console.log('Disconnected from RabbitMQ');
  }
}
