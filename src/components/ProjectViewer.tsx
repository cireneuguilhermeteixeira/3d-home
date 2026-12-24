'use client'
import { SurveyControls, MiniMap, CoordinateCard, type Mark } from './CorrectionMap'
import { useSurface } from './legacy/Atmosphere'
import { Suspense, useMemo, useState, useRef } from 'react'
import { Canvas } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { Box3, PerspectiveCamera, Shape, Vector3, type Camera, type WebGLRenderer } from 'three'
import { HouseScene } from './legacy/HouseScene'
import type { Scene } from './types'
import type { ProjectDocument } from '@/lib/model'
import { useEditor } from '@/stores/editor-store'
import { catalog } from '@/lib/operations'
import { worldYawFromPlanSegment, worldZFromPlanY } from '@/lib/plan-orientation'
let currentRenderer:WebGLRenderer|null=null
let currentCamera:Camera|null=null
export function captureView(){if(!currentRenderer||!currentCamera)throw new Error('Visualização indisponível');const d=new Vector3();currentCamera.getWorldDirection(d);return {screenshot:currentRenderer.domElement.toDataURL('image/png'),camera:{position:{x:currentCamera.position.x,y:currentCamera.position.y,z:currentCamera.position.z},direction:{x:d.x,y:d.y,z:d.z},fov:currentCamera instanceof PerspectiveCamera?currentCamera.fov:45}}}

function oldScene(doc:ProjectDocument):Scene{
  const structural=[...doc.walls.flatMap(w=>[w.start,w.end]),...doc.rooms.flatMap(r=>r.polygon)]
  const contours=doc.sourceCad.rawEntities.filter(e=>e.points.length>=3&&(e.original.closed===true||e.original.shape===true)).flatMap(e=>e.points)
  const points=structural.length?structural:contours.length?contours:doc.sourceCad.rawEntities.filter(e=>e.points.length>1).flatMap(e=>e.points)
  const minX=points.length?Math.min(...points.map(p=>p.x)):0,maxX=points.length?Math.max(...points.map(p=>p.x)):10
  const minY=points.length?Math.min(...points.map(p=>p.y)):0,maxY=points.length?Math.max(...points.map(p=>p.y)):10
  const boundary=doc.site.boundary.length?doc.site.boundary:[{x:minX,y:minY},{x:maxX,y:minY},{x:maxX,y:maxY},{x:minX,y:maxY}]
  const entry=doc.openings.find(o=>o.properties.association==='DWG_GATE'&&o.id.endsWith('/entrada'))
  return {entry:entry?.properties.entry as Scene['entry'],site:{width:Math.max(maxX-minX,1),depth:Math.max(maxY-minY,1),boundary,layoutMode:'ORIGINAL_LAYOUT'},walls:doc.walls.map(w=>({id:w.id,start:w.start,end:w.end,length:Math.hypot(w.end.x-w.start.x,w.end.y-w.start.y),height:w.height,thickness:w.thickness,color:w.color,status:'DERIVED',heightEstimated:w.height===null||doc.metadata.dwgWallHeightMethod==='nearest-PDL-within-4m',thicknessEstimated:false,sourcePathIds:w.sourceEntityIds,heightSourceId:w.measureSource})),openings:doc.openings.map(o=>({id:o.id,type:o.type==='UNKNOWN'?'UNKNOWN_OPENING':o.type,status:'DERIVED',wallId:o.wallId,center:o.center,positionAlongWall:o.positionAlongWall,width:o.width,height:o.height,sillHeight:o.sillHeight,sourcePathIds:o.sourceEntityIds,sourceTextIds:[],measurementIds:[],annotationId:o.annotation,subtype:o.properties.subtype==='SLIDING_GATE'?'SLIDING_GATE':null,transomHeight:null,spanStart:(o.properties.spanStart as {x:number;y:number}|undefined)??null,spanEnd:(o.properties.spanEnd as {x:number;y:number}|undefined)??null})),lines:doc.sourceCad.rawEntities.filter(e=>e.points.length>1).map(e=>({id:e.id,sourcePathId:e.id,layer:e.layer??'',candidateClass:'wall_candidate',representedByWall:doc.walls.some(w=>w.sourceEntityIds.includes(e.id)),points:e.points})),rooms:doc.rooms.map((r,i)=>({id:r.id,number:String(i+1),name:r.name,center:r.center,status:'REFERENCE_MARKER',sourceTextId:r.sourceEntityIds[0]??'',roomType:r.type})),measurements:[],elements:doc.assets.map(a=>{const item=catalog.find(c=>c.id===a.catalogId);return {id:a.id,type:a.catalogId,status:'DESIGN',center:{x:a.position.x,y:a.position.z},footprint:item&&a.position.y<.7&&a.catalogId!=='shrub'?{width:item.width*a.scale,depth:item.depth*a.scale,rotation:a.rotation}:undefined,radius:item?Math.max(item.width,item.depth)*a.scale/2:0.5,height:null,heightSourceId:null,sourceTextIds:[]}})}
}
function Grass(){
  const texture=useSurface('grass')
  return <meshStandardMaterial color="#799658" polygonOffset polygonOffsetFactor={-1} roughness={1} map={texture} bumpMap={texture} bumpScale={.016} side={2}/>
}
function Selections({doc}:{doc:ProjectDocument}){
  const select=useEditor(s=>s.select),selected=useEditor(s=>s.selected),mode=useEditor(s=>s.mode),apply=useEditor(s=>s.apply)
  return <>{doc.rooms.filter(r=>r.polygon.length>=3).map(r=>{const shape=new Shape();r.polygon.forEach((p,i)=>i?shape.lineTo(p.x,p.y):shape.moveTo(p.x,p.y));shape.closePath();const mat=r.floorMaterialId?doc.materials[r.floorMaterialId]:null;return <mesh key={`floor-${r.id}`} rotation={[-Math.PI/2,0,0]} position={[0,mat?.id==='casa-grama'?.016:-.005,0]} receiveShadow onClick={e=>{e.stopPropagation();select({kind:'ROOM',id:r.id})}}><shapeGeometry args={[shape]}/>{mat?.id==='casa-grama'?<Grass/>:<meshStandardMaterial visible={!!mat||!r.id.startsWith('casa-')} color={mat?.color??'#e6e9df'} side={2}/>}</mesh>})}
    {mode==='cad'&&doc.sourceCad.rawEntities.filter(e=>e.type.includes('POLYLINE')&&e.points.length>=3&&(e.original.closed||e.original.shape)&&!doc.rooms.some(r=>r.sourceEntityIds.includes(e.id))).map(e=>{const shape=new Shape();e.points.forEach((p,i)=>i?shape.lineTo(p.x,p.y):shape.moveTo(p.x,p.y));shape.closePath();return <mesh key={e.id} position={[0,0.03,0]} rotation={[-Math.PI/2,0,0]} onClick={event=>{event.stopPropagation();apply({type:'ADD_ROOM_FROM_ENTITY',entityId:e.id})}}><shapeGeometry args={[shape]}/><meshBasicMaterial color="#91b49a" transparent opacity={0.1} depthWrite={false} side={2}/></mesh>})}
    {mode!=='cad'&&doc.walls.map(w=>{const length=Math.hypot(w.end.x-w.start.x,w.end.y-w.start.y);return <mesh userData={{selectionOnly:true}} key={w.id} position={[(w.start.x+w.end.x)/2,(w.height??2.8)/2,worldZFromPlanY((w.start.y+w.end.y)/2)]} rotation={[0,worldYawFromPlanSegment(w.start,w.end),0]} onClick={e=>{e.stopPropagation();select({kind:'WALL',id:w.id})}}><boxGeometry args={[length,w.height??2.8,w.thickness+0.006]}/><meshStandardMaterial color={w.color} transparent visible={selected?.id===w.id} opacity={0.95} depthWrite={false}/></mesh>})}
    {mode!=='cad'&&doc.assets.map(a=><Suspense key={a.id} fallback={null}><GltfAsset asset={a} onClick={()=>select({kind:'ASSET',id:a.id})}/></Suspense>)}
  </>
}
function GltfAsset({asset,onClick}:{asset:ProjectDocument['assets'][number];onClick:()=>void}){
  const item=catalog.find(c=>c.id===asset.catalogId)
  if(!item)return null
  return <GltfModel asset={asset} url={item.modelUrl} width={item.width} depth={item.depth} onClick={onClick}/>
}
function GltfModel({asset,url,width,depth,onClick}:{asset:ProjectDocument['assets'][number];url:string;width:number;depth:number;onClick:()=>void}){
  const gltf=useGLTF(url)
  const {object,scale,offset}=useMemo(()=>{const object=gltf.scene.clone(true);const bounds=new Box3().setFromObject(object);const size=bounds.getSize(new Vector3());const center=bounds.getCenter(new Vector3());const scale=Math.min(width/Math.max(size.x,.01),depth/Math.max(size.z,.01));object.traverse(node=>{if('castShadow' in node) (node as unknown as {castShadow:boolean}).castShadow=true});return {object,scale,offset:{x:-center.x,y:-bounds.min.y,z:-center.z}}},[gltf.scene,width,depth])
  return <group position={[asset.position.x,asset.position.y,worldZFromPlanY(asset.position.z)]} rotation={[0,-asset.rotation,0]} scale={asset.scale} onClick={e=>{e.stopPropagation();onClick()}}><group scale={scale}><primitive object={object} position={[offset.x,offset.y,offset.z]}/></group></group>
}
export default function ProjectViewer({document}:{document:ProjectDocument}){
  const mode=useEditor(s=>s.mode),select=useEditor(s=>s.select),[reset,setReset]=useState(0),[walkActive,setWalkActive]=useState(false)
  const [real,setReal]=useState(true)
  const arrow=useRef<SVGGElement>(null)
  const [point,mark]=useState<Mark|null>(null)
  const [picking,setPicking]=useState(false)
  const scene=useMemo(()=>oldScene(document),[document])
  return <div className="viewer"><Canvas dpr={[1,1.5]} key={mode==='cad'?'ortho':'perspective'} orthographic={mode==='cad'} shadows gl={{preserveDrawingBuffer:true}} camera={{position:[0,30,0],near:0.05,far:500}} onCreated={({gl,camera})=>{currentRenderer=gl;currentCamera=camera}}><HouseScene real={real&&mode!=='cad'} scene={scene} mode={mode} reset={reset} attentionPoints={[]} placing={false} onPick={()=>{}} onSelectPoint={()=>{}} walkActive={walkActive} onWalkActiveChange={setWalkActive}/><Selections doc={document}/>
    <SurveyControls arrow={arrow} enabled={mode==='3d'?picking:!walkActive} mark={mark}/>
    {point&&<mesh userData={{selectionOnly:true}} position={[point.x,point.height??0.1,-point.y]} renderOrder={100}>
      <sphereGeometry args={[0.055,16,12]}/><meshBasicMaterial color="#ff6530" depthTest={false}/>
    </mesh>}
    </Canvas>
    {mode!=='cad'&&!walkActive&&<button className="viewer-reset lighting-toggle" aria-pressed={real} onClick={()=>setReal(v=>!v)}>{real?'Ver maquete técnica':'Ver cena realista'}</button>}
    {mode==='walk'&&<MiniMap scene={scene} arrow={arrow} point={point} mark={mark}/>}
    {mode==='walk'&&walkActive&&<div className="survey-aim">+</div>}
    {mode==='3d'&&<button className="viewer-reset survey-toggle" aria-pressed={picking} onClick={()=>setPicking(!picking)}>{picking?'Parar marcação':'Marcar correção'}</button>}
    {point&&<CoordinateCard key={JSON.stringify(point)} point={point} clear={()=>mark(null)}/>}
    {mode==='3d'&&<button className="viewer-reset" onClick={()=>setReset(value=>value+1)}>Enquadrar maquete</button>}{mode==='walk'&&!walkActive&&<button className="walk-entry-button" onClick={()=>{setWalkActive(true);currentRenderer?.domElement.requestPointerLock?.()?.catch(()=>{})}}>Explorar · WASD para mover · Clique para marcar</button>}<div className="view-tabs">{(['cad','3d','walk'] as const).map(m=><button key={m} className={mode===m?'active':''} disabled={m!=='cad'&&document.coordinateSystem.calibrationStatus!=='CONFIRMED'} onClick={()=>{setWalkActive(false);useEditor.getState().setMode(m);select(null)}}>{m==='cad'?'Planta CAD':m==='3d'?'Maquete 3D':'Primeira pessoa'}</button>)}</div></div>
}
