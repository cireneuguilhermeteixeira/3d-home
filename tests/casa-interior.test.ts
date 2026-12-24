import {readFileSync} from 'node:fs'
import {describe,expect,it} from 'vitest'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {Box3} from 'three'
import {documentSchema,emptyDocument} from '../src/lib/model'
import {repairSurveyedFloor} from '../src/lib/dwg-repairs'
import {applyOperations} from '../src/lib/operations'
import {furnishCasa} from '../src/lib/casa-interior'
import furniture from '../src/lib/furniture.json'

const blank=()=>emptyDocument('00000000-0000-0000-0000-000000000000')
describe('mobiliário da casa',()=>{
  it('só equipa a planta reconhecida e substitui a porta espelhada',()=>{
    const doc=blank()
    repairSurveyedFloor(doc)
    expect(doc.assets).toHaveLength(0)
    doc.sourceCad.rawEntities=[
      {id:'1E7041/1E8340',type:'LINE',points:[{x:4878.35,y:1645.721}],original:{}},
      {id:'1E7041/1E8396',type:'LINE',points:[{x:4882.64,y:1640.541}],original:{}}
    ]
    doc.openings.push({id:'opening-1E7041/1E83B7',type:'DOOR',wallId:null,center:{x:4881.58,y:1649.8},
      width:.79,height:2.1,sillHeight:0,positionAlongWall:null,sourceEntityIds:[],annotation:null,properties:{}})
    repairSurveyedFloor(doc)
    const valid=documentSchema.parse(doc)
    expect(valid.openings.filter(o=>o.type==='GATE')).toHaveLength(2)
    expect(valid.openings.some(o=>o.id.endsWith('/1E83B7'))).toBe(false)
    expect(valid.rooms).toHaveLength(9)
    expect(valid.assets.filter(a=>a.roomId==='casa-sala'&&a.catalogId==='seat')).toHaveLength(6)
    expect(valid.assets.filter(a=>a.catalogId==='upper')).toHaveLength(1)
  })
  it('aceita as posições no editor e preserva edições ao recuperar esquadrias',()=>{
    const doc=blank()
    furnishCasa(doc)
    const updated=applyOperations(doc,doc.assets.map(a=>({type:'MOVE_ASSET',assetId:a.id,position:a.position})))
    const removed=applyOperations(updated,[{type:'REMOVE_ASSET',assetId:doc.assets[0].id}])
    furnishCasa(removed)
    expect(removed.assets.length).toBe(doc.assets.length-1)
    expect(new Set(removed.assets.map(a=>a.id)).size).toBe(removed.assets.length)
    for(const a of removed.assets)expect(removed.rooms.find(r=>r.id===a.roomId)?.assetIds).toContain(a.id)
  })
  it('carrega os GLBs e confere as dimensões usadas nas colisões',async()=>{
    const loader=new GLTFLoader()
    for(const item of furniture){
      const bytes=readFileSync(new URL('../public'+item.modelUrl,import.meta.url))
      const gltf=await loader.parseAsync(Uint8Array.from(bytes).buffer,'')
      const box=new Box3().setFromObject(gltf.scene)
      expect(box.max.x-box.min.x).toBeCloseTo(item.width,3)
      expect(box.max.z-box.min.z).toBeCloseTo(item.depth,3)
    }
  })
})
