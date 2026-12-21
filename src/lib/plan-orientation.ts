import type { Point } from './model'

// CAD uses Y up. The SVG canvas uses Y down; the 3D floor uses world X/Z.
export const canvasYFromPlanY=(y:number,maxY:number,scale:number,offset:number)=>offset+(maxY-y)*scale
export const worldZFromPlanY=(y:number)=>-y
export const planYFromWorldZ=(z:number)=>-z
export const worldYawFromPlanSegment=(start:Point,end:Point)=>Math.atan2(end.y-start.y,end.x-start.x)
