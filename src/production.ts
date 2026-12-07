export const FACTORIES={foundry:'Slévárna',toolshop:'Výrobna nástrojů',smithy:'Kovárna'} as const;
export type FactoryKind=keyof typeof FACTORIES;
export interface Recipe {building:FactoryKind;inputs:Record<string,number>;seconds:number}
export const RECIPES:Record<string,Recipe>={
  steel:{building:'foundry',inputs:{iron:1,coal:1},seconds:8},
  axe:{building:'toolshop',inputs:{wood:1,steel:1,rope:1},seconds:8},
  pickaxe:{building:'toolshop',inputs:{wood:1,steel:2,rope:1},seconds:10},
  hammer:{building:'toolshop',inputs:{wood:1,steel:1},seconds:7},
  rope:{building:'toolshop',inputs:{wood:2},seconds:6},
  sword:{building:'smithy',inputs:{steel:2,wood:1},seconds:10},
  shield:{building:'smithy',inputs:{wood:2,steel:1,rope:1},seconds:10},
  bow:{building:'smithy',inputs:{wood:2,rope:1},seconds:8},
  armor:{building:'smithy',inputs:{steel:3,rope:1},seconds:14},
};
export const factoryInputs=(kind:string)=>kind==='foundry'?['iron','coal']:['rope','wood','steel'];
export const isFactory=(kind:string):kind is FactoryKind=>kind in FACTORIES;
