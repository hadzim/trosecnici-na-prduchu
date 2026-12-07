/** Lower numbers win when the number of requested pieces is equal. */
export const ITEM_PRIORITY:Record<string,number>={wood:1,stone:2,axe:3,pickaxe:3,hammer:3,rope:3,sword:4,shield:4,bow:4,armor:4,iron:5,coal:5,gold:5,steel:5};
export function compareDemand(a:string,b:string,demand:Record<string,number>) {
  return (demand[b]??0)-(demand[a]??0)||(ITEM_PRIORITY[a]??6)-(ITEM_PRIORITY[b]??6);
}
