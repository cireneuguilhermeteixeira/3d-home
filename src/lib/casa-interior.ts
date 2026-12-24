import furniture from './furniture.json'
import type { ProjectDocument } from './model'

type Room=ProjectDocument['rooms'][number]
// Survey grid in metres relative to the CAD point (4880,1640).
export function furnishCasa(doc:ProjectDocument){
  if(doc.metadata.casaInteriorVersion)return
  const east=-Math.PI/2,west=Math.PI/2,north=Math.PI
  function room(key:string,name:string,type:Room['type'],x:number,y:number,u:number,v:number){
    const id='casa-'+key
    const polygon=[{x,y},{x:u,y},{x:u,y:v},{x,y:v}].map(p=>({x:p.x+4880,y:p.y+1640}))
    const r:Room={id,name,type,polygon,center:{x:4880+(x+u)/2,y:1640+(y+v)/2},area:(u-x)*(v-y),
      ceilingHeight:null,wallMaterialId:null,floorMaterialId:null,assetIds:[],preferences:{},sourceEntityIds:[]}
    doc.rooms.push(r)
    return (model:string,a:number,b:number,rotation=0,height=0)=>{
      const item=furniture.find(f=>f.id===model)
      if(!item)throw new Error('Modelo ausente: '+model)
      const assetId=id+'-'+model+'-'+r.assetIds.length
      doc.assets.push({id:assetId,roomId:id,name:item.name,catalogId:model,rotation,scale:1,
        position:{x:4880+a,y:height,z:1640+b},materialId:null,price:null,metadata:{modelUrl:item.modelUrl}})
      r.assetIds.push(assetId)
    }
  }
  const living=room('sala','Sala de estar e jantar','LIVING_ROOM',1.67,.54,4.68,7.76)
  living('rack',1.88,5.92,east)
  living('tv',1.72,5.92,east,.93)
  living('loveseat',4.21,5.91,west)
  living('dinner',3.40,3.19,west)
  for(const y of [2.60,3.19,3.78]){
    living('seat',2.74,y,east)
    living('seat',4.06,y,west)
  }
  const bath=room('banho','Banheiro social','BATHROOM',-2.62,7.22,-1.59,9.87)
  bath('basin',-2.295,8.48,east)
  bath('mirror',-2.51,8.48,east,1.18)
  bath('toilet',-2.28,7.67,east)
  bath('screen',-1.94,9.03)
  bath('shower',-2.29,9.55,east,.94)
  const bed=room('quarto','Quarto de casal','BEDROOM',-1.44,3.72,1.49,6.67)
  bed('double-bed',-.03,5.37)
  bed('nightstand',-1.01,6.19)
  bed('wardrobe',1.215,5.91,west)
  const office=room('escritorio','Escritório','OFFICE',-1.45,.52,1.49,3.51)
  office('desk',-1.10,2.14,east)
  office('monitor',-1.27,2.51,east,.778)
  office('monitor',-1.27,1.96,east,.778)
  office('keys',-.91,2.22,east,.778)
  office('tower',-1.10,1.52,east,.778)
  office('seat',-.36,2.22,west)
  office('books',1.05,.69)
  const kitchen=room('cozinha','Cozinha','KITCHEN',-1.41,-3.15,3.53,.36)
  kitchen('sink',.075,-2.835,north)
  kitchen('dishwasher',-.83,-2.835,north)
  kitchen('oven',-1.09,-1.59,east)
  kitchen('hob',-1.09,-1.59,east,.88)
  kitchen('base',-1.09,-.755,east)
  kitchen('base',-.39,.03)
  kitchen('upper',-.48,.145,0,1.51)
  kitchen('island',1.155,-1.31,west)
  for(const y of [-1.72,-.90])kitchen('stool',.42,y,east)
  const laundry=room('servico','Lavanderia','LAUNDRY',-1.49,-6.36,2.59,-3.39)
  laundry('washer',.575,-4.658,west)
  laundry('tank',.575,-5.275,west)
  const ensuite=room('banho2','Segundo banheiro','BATHROOM',3.71,-2.12,4.66,.31)
  ensuite('toilet',4.328,-1.203,west)
  ensuite('shower',4.40,.038,west,.94)
  const shop=room('oficina','Oficina de eletrônica e mecânica','OTHER',2.69,-6.42,4.76,-3.36)
  shop('bench',3.025,-5.07,east)
  shop('scope',3.06,-4.60,east,.90)
  shop('vise',3.12,-5.52,east,.90)
  shop('stool',3.74,-5.05,west)
  const garden=room('deck','Gramado do deck','DECK',-3.53,-17.39,7.74,-6.58)
  doc.materials['casa-grama']={id:'casa-grama',name:'Grama',color:'#618049',unitPrice:null,supplierUrl:null}
  doc.rooms.at(-1)!.floorMaterialId='casa-grama'
  for(let i=0;i<11;i++)garden('shrub',-3.19,-7.1-i*.94)
  for(let i=0;i<8;i++)garden('shrub',-2.3+i*1.02,-17.03)
  for(let i=0;i<5;i++)garden('shrub',5.05,-12.9-i*.81)
  doc.metadata.casaInteriorVersion=1
}
