export type View =
  | { kind: 'none' }
  | { kind: 'inventory' }
  | { kind: 'reserves' }
  | { kind: 'map' }
  | { kind: 'build-menu' }
  | { kind: 'people' }
  | { kind: 'drop'; index: number }
  | { kind: 'person'; id: string }
  | { kind: 'object'; id: string }
  | { kind: 'building'; id: string }
  | { kind: 'tile'; x: number; y: number };
