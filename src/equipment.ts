import type { InventoryItem, Settler } from './settlers';
export const EQUIPMENT_KINDS = ['sword', 'shield', 'bow', 'arrow', 'crossbow', 'armor'] as const;
export const isEquipment = (kind: string) => (EQUIPMENT_KINDS as readonly string[]).includes(kind);
export function startingEquipment(appearance: string): InventoryItem[] {
  return appearance === 'armor'
    ? [
        { kind: 'armor', quantity: 1 },
        { kind: 'sword', quantity: 1 },
        { kind: 'shield', quantity: 1 },
      ]
    : appearance === 'ninja'
      ? [{ kind: 'sword', quantity: 2 }]
      : [];
}
export const equipped = (person: Pick<Settler, 'equipment'>, kind: string) =>
  (person.equipment ?? []).some((i) => i.kind === kind && i.quantity > 0);
