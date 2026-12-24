import { furnishCasa } from './casa-interior'
import type { Point,ProjectDocument } from './model'

type Wall=ProjectDocument['walls'][number]
type Opening=ProjectDocument['openings'][number]
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y)

function bridge(doc:ProjectDocument,id:string,start:Point,end:Point,thickness:number,ids:string[],opening?:Opening){
  const center={x:(start.x+end.x)/2,y:(start.y+end.y)/2}
  const nearest=doc.walls.filter(w=>!w.id.startsWith('wall-opening-'))
    .map(w=>({w,d:Math.min(distance(w.start,center),distance(w.end,center))})).sort((a,b)=>a.d-b.d)[0]?.w
  const wall:Wall={id:'wall-opening-'+id,start,end,thickness,height:nearest?.height??null,
    color:nearest?.color??'#e8e7df',materialId:null,roomIds:[],openingIds:opening?[opening.id]:[],
    sourceEntityIds:ids,measureSource:nearest?.measureSource??null}
  doc.walls.push(wall)
  if(!opening)return
  opening.wallId=wall.id
  opening.center=center
  opening.width=distance(start,end)
  opening.positionAlongWall=opening.width/2
  opening.properties={...opening.properties,association:'DWG_JAMBS',spanStart:start,spanEnd:end}
}

export function measuredOpenings(doc:ProjectDocument){
  for(const o of doc.openings){
    const jambs=o.properties.jambs as {start:Point;end:Point;thickness:number;ids:string[]}|undefined
    if(o.properties.association==='DWG_BLOCK'&&jambs)
      bridge(doc,o.id,jambs.start,jambs.end,jambs.thickness,jambs.ids,o)
  }
}

// Survey corrections for this particular floor. Check both DWG handles and
// metric control points so other layouts or scales never inherit the edits.
export function repairSurveyedFloor(doc:ProjectDocument){
  const prefix='1E7041/'
  const entities=new Map(doc.sourceCad.rawEntities.map(e=>[e.id,e.points]))
  const origin=entities.get(prefix+'1E8340')?.[0]
  const control=entities.get(prefix+'1E8396')?.[0]
  if(!origin||!control||distance(origin,{x:4878.35,y:1645.721})>.01||
    distance(control,{x:4882.64,y:1640.541})>.01)return
  const point=(x:number,y:number)=>({x:origin.x+1.65+x,y:origin.y-5.72+y})
  const fill=(handle:string,x:number,y:number,u:number,v:number,t:number)=>{
    bridge(doc,'return-'+handle,point(x,y),point(u,v),t,[prefix+handle])
  }
  const window=(handle:string,a:Point,b:Point,t:number)=>{
    const id='opening-'+prefix+handle
    const o:Opening={id,type:'WINDOW',center:a,wallId:null,width:null,positionAlongWall:null,height:1,sillHeight:1,
      sourceEntityIds:[prefix+handle],annotation:null,properties:{heightEstimated:true,widthEstimated:handle==='1E8324'}}
    doc.openings.push(o)
    bridge(doc,id,a,b,t,o.sourceEntityIds,o)
  }
  // The paired inserts here are not a passage. Keep the masonry continuous.
  doc.openings=doc.openings.filter(o=>!['1E85A8','1E85BB','1E83B7'].some(h=>o.id==='opening-'+prefix+h))
  fill('1E8374',1.58,9.87,1.58,10.24,.18)
  fill('1E83CB',1.50,10.16,2.65,10.16,.18)
  window('1E8330',point(2.65,10.16),point(4.41,10.16),.18)
  fill('1E8327',4.41,10.16,5,10.16,.18)
  fill('1E83EA',-2.66,10.13,-2.44,10.13,.20)
  fill('1E831D',-2.51,10.02,-2.51,10.29,.13)
  // Tracks sit inside the long walls so the panels can slide past the masonry.
  for(const [id,left,right,y] of [['entrada',4.83,7.53,12.15],['garagem',5,7.63,10.36]] as const){
    doc.openings.push({id:'opening-'+prefix+id,type:'GATE',wallId:null,center:point((left+right)/2,y),
      width:right-left,height:2.2,sillHeight:0,positionAlongWall:null,sourceEntityIds:[],annotation:null,
      properties:{association:'DWG_GATE',subtype:'SLIDING_GATE',entry:id==='entrada'?point(5.785,11.91):undefined,spanStart:point(left,y),spanEnd:point(right,y)}})
  }
  furnishCasa(doc)
  fill('1E85CE',4.74,-3.225,6.60,-3.225,.21)
  fill('1E83AF',4.735,-2.12,4.735,-3.36,.23)
  fill('1E85A6',4.80,-3.30,4.825,-6.53,.12)
  // The large window is drawn as individual frame lines, without an INSERT.
  window('1E8508',point(-.51,-3.27),point(.96,-3.27),.24)
  // Project the stair-side window onto the sloping wall centerline.
  const stair=doc.walls.find(w=>w.sourceEntityIds.includes(prefix+'1E8324')&&!w.id.startsWith('wall-opening-'))
  if(stair){
    const at=(y:number)=>{
      const ratio=(origin.y-5.72+y-stair.start.y)/(stair.end.y-stair.start.y)
      return {x:stair.start.x+(stair.end.x-stair.start.x)*ratio,y:origin.y-5.72+y}
    }
    window('1E8324',at(.48),at(1.48),stair.thickness)
  }
  // Standalone frame edges on the upper facade also supersede the block bounds.
  for(const o of doc.openings){
    if(o.id==='opening-'+prefix+'1E8629')
      bridge(doc,o.id,point(-.87,10.055),point(.64,10.055),.37,[prefix+'1E837C',prefix+'1E837B'],o)
    if(o.id==='opening-'+prefix+'1E8662')
      bridge(doc,o.id,point(-2.45,7.02),point(-1.85,7.02),.40,[prefix+'1E8674',prefix+'1E8675'],o)
  }
  fill('1E83F2',-1.85,7.02,-1.55,7.02,.40)
  fill('1E8580',-2.77,7.02,-2.45,7.02,.40)
  // Short returns omitted where the two wall faces have unequal lengths.
  fill('1E8377',1.58,6.67,1.58,6.90,.18)
  fill('1E837A',1.58,7.61,1.58,7.99,.18)
  fill('1E8378',1.58,3.45,1.58,3.73,.18)
  fill('1E8355',.82,.45,1.87,.45,.18)
  fill('1E8369',2.64,.45,3.72,.45,.18)
  fill('1E8395',4.765,.30,4.765,.97,.17)
  fill('1E836A',3.53,-2.21,3.85,-2.21,.18)
  fill('1E836B',4.52,-2.21,4.72,-2.21,.18)
  fill('1E8384',-1.545,3.50,-1.545,4.72,.21)
  fill('1E8385',-1.53,-.80,-1.53,.53,.24)
  fill('1E837E',-1.50,6.65,-1.50,7.23,.18)
  fill('1E8589',-1.595,-6.57,-1.595,-6.05,.21)
  fill('1E8587',-1.60,-6.465,-1.19,-6.465,.21)
  fill('1E83E8',-1.59,10.055,-.87,10.055,.37)
  fill('1E83E7',.64,10.055,1.50,10.055,.37)
  // Close interruptions in the continuous outer boundary at the pilasters.
  const boundary=doc.walls.filter(w=>!w.id.startsWith('wall-opening-')&&w.start.x<origin.x-1&&w.end.x<origin.x-1&&
    Math.abs(w.start.x-w.end.x)<.25&&Math.abs(w.start.y-w.end.y)>.4)
    .map(w=>w.start.y<w.end.y?[w.start,w.end]:[w.end,w.start]).sort((a,b)=>a[0].y-b[0].y)
  for(let i=1;i<boundary.length;i++){
    const a=boundary[i-1][1],b=boundary[i][0]
    if(b.y>a.y+.01&&Math.abs(a.x-b.x)<.08&&distance(a,b)<.7)
      bridge(doc,'boundary-'+i,a,b,.14,[prefix+'1E8624'])
  }
}
