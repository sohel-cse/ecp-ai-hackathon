import { DomainEventHandler } from "../../../../building-blocks/application/DomainEventHandler";
import { DomainEvent } from "../../../../building-blocks/domain/DomainEvent";
import { IUserReadRepository } from "../interfaces/IUserReadRepository";

export class UserEventHandler implements DomainEventHandler<DomainEvent> {
  constructor(private readonly userReadRepository: IUserReadRepository) { }

  canHandle(eventType: string): boolean {
    return ["UserRegistered", "UserRoleChanged"].includes(eventType);
  }

  async handle(event: DomainEvent): Promise<void> {
    switch (event.eventType) {
      case "UserRegistered":
        await this.handleUserRegistered(event);
        break;
      case "UserRoleChanged":
        await this.handleUserRoleChanged(event);
        break;
    }
  }

  private async handleUserRegistered(event: DomainEvent): Promise<void> {
    const payload = event.payload;
    await this.userReadRepository.save({
      id: event.aggregateId,
      email: payload.email,
      passwordHash: payload.passwordHash,
      name: payload.name,
      role: payload.role,
      status: "active",
      createdAt: event.occurredOn,
    });
  }

  private async handleUserRoleChanged(event: DomainEvent): Promise<void> {
    const payload = event.payload;
    await this.userReadRepository.update(event.aggregateId, {
      role: payload.newRole,
    });
  }
}
