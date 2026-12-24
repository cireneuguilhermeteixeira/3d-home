import type { Point, ProjectDocument } from './model'

const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y)
export function masonryEnds(doc:ProjectDocument){
  return doc.sourceCad.rawEntities.flatMap(({id,layer,points})=>{
    if(!/ARQ-ALV|PAREDE|WALL/i.test(layer??'')||points.length!==2)return []
    const [a,b]=points, thickness=distance(a,b)
    if(thickness<.075||thickness>.35)return []
    return [{id,thickness,center:{x:(a.x+b.x)/2,y:(a.y+b.y)/2},dx:(b.x-a.x)/thickness,dy:(b.y-a.y)/thickness}]
  })
}

// A closed leaf runs perpendicular to both masonry end faces. A dynamic
// window block can extend well beyond its second jamb in the DWG.
export function matchJambs(ends:ReturnType<typeof masonryEnds>,start:Point,options:Point[],window:boolean){
  for(const end of options){
    const length=distance(start,end)
    if(length<.35)continue
    const ux=(end.x-start.x)/length,uy=(end.y-start.y)/length
    const candidates=ends.filter(e=>Math.abs(e.dx*ux+e.dy*uy)<.035).map(e=>{
      const x=e.center.x-start.x,y=e.center.y-start.y
      return {...e,along:x*ux+y*uy,offset:x*uy-y*ux}
    }).filter(e=>Math.abs(e.offset)<=e.thickness/2+.035)
    for(const first of candidates.filter(e=>Math.abs(e.along)<.075)){
      const last=candidates.filter(e=>e.along>.35&&Math.abs(e.offset-first.offset)<.035&&
        Math.abs(e.thickness-first.thickness)<.055&&e.along<length+.08&&
        (window?e.along>=length*.4:Math.abs(e.along-length)<.08))
        .sort((a,b)=>a.along-b.along)[0]
      if(last)return {start:first.center,end:last.center,thickness:(first.thickness+last.thickness)/2,ids:[first.id,last.id]}
    }
  }
}
