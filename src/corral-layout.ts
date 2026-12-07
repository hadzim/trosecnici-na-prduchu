import type {Cell} from './settlers';

export const CORRAL_BLOCK_AREA=4;
export const corralCapacity=(building:{corral?:Cell[]})=>Math.floor((building.corral?.length??0)/CORRAL_BLOCK_AREA);
export function corralCell(x:number,y:number,index:number):Cell {
  return {x:x+3+Math.floor(index/4)*2+Math.floor(index%4/2),y:y+index%2};
}
export const corralBlock=(x:number,y:number,index=0)=>Array.from({length:4},(_,i)=>corralCell(x,y,index+i));
export const wateringCells=(building:Cell)=>[{x:building.x+3,y:building.y},{x:building.x+3,y:building.y+1}];
export {tileBoundary as corralFenceEdges} from './tile-boundary';
