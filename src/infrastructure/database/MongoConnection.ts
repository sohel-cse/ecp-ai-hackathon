import { MongoClient, Db, ClientSession } from 'mongodb';

export class MongoDBConnection {
  private static instance: MongoDBConnection;
  private client: any;
  private db: any;

  private constructor() {}

  static getInstance(): MongoDBConnection {
    if (!MongoDBConnection.instance) {
      MongoDBConnection.instance = new MongoDBConnection();
    }
    return MongoDBConnection.instance;
  }

  async connect(uri: string, dbName: string): Promise<void> {
    if (this.client) {
      return;
    }

    this.client = new MongoClient(uri);
    await this.client.connect();
    this.db = this.client.db(dbName);
    console.log('Connected to MongoDB');
  }

  async disconnect(): Promise<void> {
    if (this.client) {
      await this.client.close();
    }
  }

  getDb(): Db {
    if (!this.db) {
      throw new Error('Database not connected');
    }
    return this.db;
  }

  getClient(): MongoClient {
    if (!this.client) {
      throw new Error('MongoDB client not connected');
    }
    return this.client;
  }

  async startSession(): Promise<ClientSession> {
    if (!this.client) {
      throw new Error('MongoDB client not connected');
    }
    return this.client.startSession();
  }
}
