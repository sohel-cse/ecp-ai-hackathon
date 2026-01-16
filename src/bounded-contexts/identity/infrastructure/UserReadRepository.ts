import { Db, Collection } from 'mongodb';
import { IUserReadRepository, UserReadModel } from '../application/interfaces/IUserReadRepository';

export class UserReadRepository implements IUserReadRepository {
  private collection: Collection<UserReadModel>;

  constructor(private readonly db: Db) {
    this.collection = this.db.collection<UserReadModel>('users_read');
  }

  async initialize(): Promise<void> {
    await this.collection.createIndex({ email: 1 }, { unique: true });
    await this.collection.createIndex({ id: 1 }, { unique: true });
  }

  async findById(id: string): Promise<UserReadModel | null> {
    return await this.collection.findOne({ id });
  }

  async findByEmail(email: string): Promise<UserReadModel | null> {
    return await this.collection.findOne({ email });
  }

  async save(user: UserReadModel): Promise<void> {
    await this.collection.replaceOne(
      { id: user.id },
      user,
      { upsert: true }
    );
  }

  async update(id: string, updates: Partial<UserReadModel>): Promise<void> {
    await this.collection.updateOne(
      { id },
      { $set: updates }
    );
  }
}
