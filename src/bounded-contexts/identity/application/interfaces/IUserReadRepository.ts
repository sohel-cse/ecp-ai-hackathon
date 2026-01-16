export interface UserReadModel {
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  role: string;
  status: string;
  createdAt: Date;
}

export interface IUserReadRepository {
  initialize?(): Promise<void>;
  findById(id: string): Promise<UserReadModel | null>;
  findByEmail(email: string): Promise<UserReadModel | null>;
  save(user: UserReadModel): Promise<void>;
  update(id: string, updates: Partial<UserReadModel>): Promise<void>;
}
