export abstract class ValueObject<T> {
  protected abstract getEqualityComponents(): T[];

  public equals(other: ValueObject<T> | null): boolean {
    if (other === null || other === undefined) {
      return false;
    }

    if (this.constructor !== other.constructor) {
      return false;
    }

    const thisComponents = this.getEqualityComponents();
    const otherComponents = other.getEqualityComponents();

    if (thisComponents.length !== otherComponents.length) {
      return false;
    }

    return thisComponents.every((component, index) =>
      component === otherComponents[index]
    );
  }
}
