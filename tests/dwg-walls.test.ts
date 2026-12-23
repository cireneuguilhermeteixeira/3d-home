import { pairCasements } from '../src/lib/dwg'
import { describe,expect,it } from 'vitest'
import { emptyDocument } from '../src/lib/model'
import { integrateDwgOpeningsIntoWalls } from '../src/lib/dwg-walls'
import { openingIntervalOnWall } from '../src/components/legacy/openingGeometry'
import { blocksFor } from '../src/components/legacy/HouseScene'
import type { Opening,Wall } from '../src/components/types'

describe('paredes com aberturas DWG',()=>{
  it('combina folhas estreitas opostas e preserva portas duplas maiores',()=>{
    const leaf=(x:number,mid:number)=>({id:String(x),type:'DOOR' as const,start:{x,y:0},end:{x:mid,y:0},
      alternateEnd:{x,y:Math.abs(x-mid)},sourceEntityIds:[String(x)]})
    const items=pairCasements([leaf(0,.5),leaf(1,.5),leaf(2,2.75),leaf(3.5,2.75)],1)
    expect(items.map(o=>o.type)).toEqual(['WINDOW','DOOR','DOOR'])
    expect(items[0]).toMatchObject({start:{x:0,y:0},end:{x:1,y:0},sourceEntityIds:['0','1']})
  })
  it('preenche a sobra de alvenaria sem alargar a janela',()=>{
    const doc=emptyDocument('00000000-0000-0000-0000-000000000000')
    doc.walls=[[0,1.34],[3,5]].map(([a,b])=>({id:String(a),start:{x:a,y:0},end:{x:b,y:0},height:2.8,
      thickness:.15,materialId:null,color:'#eee',roomIds:[],openingIds:[],sourceEntityIds:[],measureSource:null}))
    doc.openings=[{id:'w',type:'WINDOW',wallId:null,center:{x:2.5,y:0},width:1,height:1,sillHeight:1,
      positionAlongWall:null,annotation:null,sourceEntityIds:[],properties:{association:'DWG_BLOCK',spanStart:{x:2,y:0},spanEnd:{x:3,y:0}}}]
    integrateDwgOpeningsIntoWalls(doc)
    expect(doc.walls[2].start.x).toBeLessThanOrEqual(1.34)
    expect(doc.openings[0].width).toBe(1)
    expect(doc.openings[0].center.x).toBeCloseTo(2.5)
  })
  it('fecha a lacuna da parede apenas acima e abaixo de uma janela',()=>{
    const doc=emptyDocument('00000000-0000-0000-0000-000000000000')
    const wall=(id:string,start:number,end:number)=>({id,start:{x:start,y:0},end:{x:end,y:0},height:2.8,thickness:0.15,
      materialId:null,color:'#e8e7df',roomIds:[],openingIds:[],sourceEntityIds:[id],measureSource:'PDL-1'})
    doc.walls=[wall('left',0,2),wall('right',3,5)]
    doc.openings=[{id:'window-1',type:'WINDOW',wallId:null,center:{x:2.5,y:0},width:1,height:1,sillHeight:1,
      positionAlongWall:null,annotation:null,sourceEntityIds:['insert-1'],properties:{association:'DWG_BLOCK',spanStart:{x:2,y:0},spanEnd:{x:3,y:0}}}]
    integrateDwgOpeningsIntoWalls(doc)
    const bridge=doc.walls.find(item=>item.id.startsWith('wall-opening-'))!
    expect(bridge.start).toEqual({x:2,y:0})
    expect(bridge.end).toEqual({x:3,y:0})
    expect(bridge.height).toBe(2.8)
    expect(doc.openings[0].wallId).toBe(bridge.id)
    expect(openingIntervalOnWall({...bridge,length:1,heightEstimated:false,thicknessEstimated:false,status:'DERIVED',sourcePathIds:[],heightSourceId:null} as Wall,
      {...doc.openings[0],status:'DERIVED',sourcePathIds:[],sourceTextIds:[],measurementIds:[],annotationId:null,subtype:null,transomHeight:null,
        spanStart:{x:2,y:0},spanEnd:{x:3,y:0}} as Opening)).toEqual({start:0,end:1})
  })
  it('mantém janelas fora do vão da porta e exibe portas sem parede associada',()=>{
    const doc=emptyDocument('00000000-0000-0000-0000-000000000000')
    const wall=(id:string,start:number,end:number)=>({id,start:{x:start,y:0},end:{x:end,y:0},height:2.8,thickness:0.15,
      materialId:null,color:'#e8e7df',roomIds:[],openingIds:[],sourceEntityIds:[id],measureSource:null})
    doc.walls=[wall('left',0,2),wall('right',3,7)]
    const opening=(id:string,type:'DOOR'|'WINDOW',start:{x:number;y:number},end:{x:number;y:number})=>({
      id,type,wallId:null,center:{x:(start.x+end.x)/2,y:(start.y+end.y)/2},width:Math.hypot(end.x-start.x,end.y-start.y),
      height:type==='DOOR'?2.1:1,sillHeight:type==='DOOR'?0:1,positionAlongWall:null,annotation:null,sourceEntityIds:[id],
      properties:{association:'DWG_BLOCK',spanStart:start,spanEnd:end,sourceSpanStart:start,sourceSpanEnd:end},
    })
    doc.openings=[opening('door','DOOR',{x:2,y:0},{x:3,y:0}),
      opening('window','WINDOW',{x:4,y:0},{x:5,y:0}),
      opening('orphan','DOOR',{x:8,y:2},{x:9,y:2})]
    integrateDwgOpeningsIntoWalls(doc)
    expect(doc.openings.map(item=>item.type)).toEqual(['DOOR','WINDOW','DOOR'])
    expect(doc.openings.map(item=>item.center)).toEqual([{x:2.5,y:0},{x:4.5,y:0},{x:8.5,y:2}])
    expect(doc.openings.map(item=>item.properties.association)).toEqual(['DWG_WALL_GAP','DWG_WALL_SPAN','DWG_SOURCE_SPAN'])
    expect(doc.openings.every(item=>doc.walls.some(wall=>wall.id===item.wallId))).toBe(true)
  })
  it('corta também um segmento original que atravessa o vão de uma porta',()=>{
    const wall={id:'original',start:{x:0,y:0},end:{x:4,y:0},length:4,height:2.8,thickness:0.15,color:'#e8e7df'} as Wall
    const opening={type:'DOOR',wallId:'infill',positionAlongWall:0.5,width:1,height:2.1,sillHeight:0,spanStart:{x:1,y:0},spanEnd:{x:2,y:0}} as Opening
    expect(openingIntervalOnWall(wall,opening)).toEqual({start:1,end:2})
    expect(openingIntervalOnWall({...wall,start:{x:0,y:.18},end:{x:4,y:.18}},opening)).toBeNull()
    expect(blocksFor([wall],[opening]).blocks.map(block=>[block.startX,block.endX,block.bottom])).toEqual([[0,1,0],[1,2,2.1],[2,4,0]])
  })
  it('gera peitoril e verga para janela e só verga para porta',()=>{
    const wall={id:'infill',start:{x:0,y:0},end:{x:1,y:0},length:1,height:2.8,thickness:0.15,
      color:'#e8e7df',status:'DERIVED',heightEstimated:false,thicknessEstimated:false,sourcePathIds:[],heightSourceId:null} as Wall
    const opening={id:'opening',wallId:'infill',center:{x:0.5,y:0},positionAlongWall:0.5,width:1,height:1,
      sillHeight:1,spanStart:{x:0,y:0},spanEnd:{x:1,y:0},type:'WINDOW',status:'DERIVED',sourcePathIds:[],sourceTextIds:[],
      measurementIds:[],annotationId:null,subtype:null,transomHeight:null} as Opening
    const windowBlocks=blocksFor([wall],[opening]).blocks
    expect(windowBlocks.map(block=>[block.bottom,Number(block.height.toFixed(2))])).toEqual([[0,1],[2,0.8]])
    const doorBlocks=blocksFor([wall],[{...opening,type:'DOOR',height:2.1,sillHeight:0}]).blocks
    expect(doorBlocks.map(block=>[block.bottom,Number(block.height.toFixed(2))])).toEqual([[2.1,0.7]])
  })
})
