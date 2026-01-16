export class Container {
  private services: Map<string, any> = new Map();
  private singletons: Map<string, any> = new Map();

  register<T>(name: string, factory: () => T, singleton: boolean = false): void {
    if (singleton) {
      this.singletons.set(name, factory);
    } else {
      this.services.set(name, factory);
    }
  }

  resolve<T>(name: string): T {
    if (this.singletons.has(name)) {
      const factory = this.singletons.get(name);
      if (!this.services.has(name)) {
        this.services.set(name, factory());
      }
      return this.services.get(name);
    }

    const factory = this.services.get(name);
    if (!factory) {
      throw new Error(`Service ${name} not found in container`);
    }
    return factory();
  }

  registerInstance<T>(name: string, instance: T): void {
    this.services.set(name, instance);
  }
}

export const container = new Container();
