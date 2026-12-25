export function createRegistry<T extends { id: string }>() {
  const items = new Map<string, T>();
  return {
    register(item: T): void {
      if (items.has(item.id)) throw new Error(`duplicate id: ${item.id}`);
      items.set(item.id, item);
    },
    get(id: string): T {
      const item = items.get(id);
      if (!item) throw new Error(`unknown id: ${id}`);
      return item;
    },
    all: (): T[] => [...items.values()],
  };
}
