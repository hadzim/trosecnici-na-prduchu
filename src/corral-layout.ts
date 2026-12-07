import type {Cell} from './settlers';

export const CORRAL_BLOCK_AREA=4;
export const corralCapacity=(building:{corral?:Cell[]})=>Math.floor((building.corral?.length??0)/CORRAL_BLOCK_AREA);
export function corralCell(x:number,y:number,index:number):Cell {
  return {x:x+3+Math.floor(index/4)*2+Math.floor(index%4/2),y:y+index%2};
}
export const corralBlock=(x:number,y:number,index=0)=>Array.from({length:4},(_,i)=>corralCell(x,y,index+i));
export const wateringCells=(building:Cell)=>[{x:building.x+3,y:building.y},{x:building.x+3,y:building.y+1}];
/** Grid corners of perimeter edges; neighbouring tiles share no fence. */
export function corralFenceEdges(cells:Cell[]){
  const occupied=new Set(cells.map(c=>`${c.x},${c.y}`));
  const edges:{a:Cell;b:Cell}[]=[];
  for(const {x,y} of cells)for(const [dx,dy,ax,ay,bx,by] of [
    [0,-1,-.5,-.5,.5,-.5],[1,0,.5,-.5,.5,.5],
    [0,1,.5,.5,-.5,.5],[-1,0,-.5,.5,-.5,-.5],
  ])if(!occupied.has(`${x+dx},${y+dy}`))edges.push({a:{x:x+ax,y:y+ay},b:{x:x+bx,y:y+by}});
  return edges;
}
