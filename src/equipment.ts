import type { InventoryItem, Settler } from './settlers';
export const EQUIPMENT_KINDS = [
  'sword',
  'shield',
  'bow',
  'arrow',
  'poisonArrow',
  'quiver',
  'crossbow',
  'armor',
] as const;
export const isEquipment = (kind: string) => (EQUIPMENT_KINDS as readonly string[]).includes(kind);
export const isArrow = (kind: string) => kind === 'arrow' || kind === 'poisonArrow';
export const QUIVER_CAPACITY = 5;
export function quiverSpace(person: Settler, kind: string) {
  if (!isArrow(kind) || !equipped(person, 'quiver')) return 0;
  return Math.max(
    0,
    QUIVER_CAPACITY -
      person.equipment!.reduce((sum, i) => sum + (isArrow(i.kind) ? i.quantity : 0), 0),
  );
}
export function stowArrows(person: Settler, kind: string, available: number) {
  const quantity = Math.min(available, quiverSpace(person, kind));
  if (quantity > 0) {
    const item = person.equipment!.find((i) => i.kind === kind);
    if (item) item.quantity += quantity;
    else person.equipment!.push({ kind, quantity });
  }
  return quantity;
}
/** Use ordinary arrows first unless the target is protected by magic. */
export function ammunition(person: Settler, requirePoison = false) {
  const arrows = [...person.inventory, ...(person.equipment ?? [])].filter(
    (i) => isArrow(i.kind) && i.quantity > 0,
  );
  return requirePoison
    ? arrows.find((i) => i.kind === 'poisonArrow')
    : (arrows.find((i) => i.kind === 'arrow') ?? arrows[0]);
}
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
