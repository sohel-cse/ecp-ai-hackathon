export interface Query<TResult> {
  queryId: string;
  timestamp: Date;
}

export interface QueryHandler<TQuery extends Query<TResult>, TResult> {
  handle(query: TQuery): Promise<TResult>;
}
