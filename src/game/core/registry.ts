/**
 * Lightweight, validated content registry keyed by stable namespaced IDs.
 * Enforces unique IDs and explicit lookup errors rather than silent undefineds.
 */

export interface IdentifiableDefinition {
  readonly id: string;
}

export class ContentRegistry<T extends IdentifiableDefinition> {
  private readonly entries = new Map<string, T>();
  private readonly registryName: string;

  constructor(registryName: string, definitions: readonly T[] = []) {
    this.registryName = registryName;
    for (const def of definitions) {
      this.register(def);
    }
  }

  register(definition: T): void {
    const id = definition.id?.trim();
    if (!id) {
      throw new Error(`[${this.registryName}] Definition is missing a valid stable id.`);
    }
    if (this.entries.has(id)) {
      throw new Error(`[${this.registryName}] Duplicate definition id "${id}".`);
    }
    this.entries.set(id, definition);
  }

  has(id: string): boolean {
    return this.entries.has(id);
  }

  get(id: string): T {
    const entry = this.entries.get(id);
    if (!entry) {
      throw new Error(`[${this.registryName}] Unknown definition id "${id}".`);
    }
    return entry;
  }

  tryGet(id: string): T | undefined {
    return this.entries.get(id);
  }

  getAll(): readonly T[] {
    return Array.from(this.entries.values());
  }

  get size(): number {
    return this.entries.size;
  }
}
