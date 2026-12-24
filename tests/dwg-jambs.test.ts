import { expect,it } from 'vitest'
import { emptyDocument } from '../src/lib/model'
import { masonryEnds,matchJambs } from '../src/lib/dwg-jambs'
import { integrateDwgOpeningsIntoWalls } from '../src/lib/dwg-walls'
import { buildBarriers } from '../src/components/legacy/walkCollision'
import type { Scene } from '../src/components/types'

for(const type of ['WINDOW','DOOR'] as const){
  it('mede o vão entre as faces da alvenaria para '+type,()=>{
    const doc=emptyDocument('00000000-0000-0000-0000-000000000000')
    doc.sourceCad.rawEntities=[0,1].map(y=>({id:String(y),layer:'ARQ-ALV-ALT',type:'LINE',
      original:{},points:[{x:0,y},{x:.18,y}]}))
    const options=type==='WINDOW'?[{x:0,y:2.12}]:[{x:1,y:0},{x:0,y:1}]
    const jambs=matchJambs(masonryEnds(doc),{x:0,y:0},options,type==='WINDOW')
    expect(jambs?.end).toEqual({x:.09,y:1})
    doc.openings=[{id:'o',type,center:{x:0,y:0},width:2.12,height:1,sillHeight:1,
      wallId:null,positionAlongWall:null,annotation:null,sourceEntityIds:[],properties:{association:'DWG_BLOCK',jambs}}]
    integrateDwgOpeningsIntoWalls(doc)
    expect(doc.openings[0]).toMatchObject({width:1,center:{x:.09,y:.5},wallId:doc.walls[0].id})
    const scene={site:{boundary:[]},walls:doc.walls.map(w=>({...w,length:1})),openings:doc.openings} as unknown as Scene
    expect(buildBarriers(scene)).toHaveLength(type==='WINDOW'?1:0)
  })
}
