import { useEffect, useState, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Mesh, Raycaster, Vector2, Vector3 } from 'three'
import type { Point, Scene } from './types'
import { planYFromWorldZ } from '@/lib/plan-orientation'

export type Mark = Point & { height?: number }
type Arrow = RefObject<SVGGElement | null>

export function SurveyControls({arrow, enabled, mark}: {arrow:Arrow; enabled:boolean; mark:(p:Mark)=>void}) {
  const {camera,gl,scene}=useThree()
  useFrame(()=>{
    if(!arrow.current)return
    const direction=camera.getWorldDirection(new Vector3())
    const angle=Math.atan2(direction.x,-direction.z)*180/Math.PI
    arrow.current.setAttribute('transform',`translate(${camera.position.x} ${camera.position.z}) rotate(${angle})`)
  })
  useEffect(()=>{
    const canvas=gl.domElement
    let start:Point|undefined
    const down=(e:PointerEvent)=>{start={x:e.clientX,y:e.clientY}}
    const pick=(e:MouseEvent)=>{
      const locked=document.pointerLockElement===canvas
      if(!enabled&&!locked)return
      e.stopImmediatePropagation()
      if(!locked&&start&&Math.hypot(start.x-e.clientX,start.y-e.clientY)>5)return
      const box=canvas.getBoundingClientRect()
      const pointer=locked?new Vector2():new Vector2(2*(e.clientX-box.left)/box.width-1,1-2*(e.clientY-box.top)/box.height)
      const ray=new Raycaster()
      ray.setFromCamera(pointer,camera)
      const hit=ray.intersectObjects(scene.children,true).find(({object})=>object instanceof Mesh&&!object.userData.selectionOnly)
      if(!hit)return
      mark({x:hit.point.x,y:planYFromWorldZ(hit.point.z),height:Math.max(0,hit.point.y)})
      if(locked)document.exitPointerLock()
    }
    canvas.addEventListener('pointerdown',down)
    canvas.addEventListener('click',pick,true)
    return ()=>{
      canvas.removeEventListener('pointerdown',down)
      canvas.removeEventListener('click',pick,true)
    }
  },[camera,gl,scene,enabled,mark])
  return null
}

export function MiniMap({scene,arrow,point,mark}:{scene:Scene;arrow:Arrow;point:Mark|null;mark:(p:Mark)=>void}){
  const [large,expand]=useState(false)
  const points=[...scene.site.boundary,...scene.walls.flatMap(w=>[w.start,w.end])]
  const xs=points.map(p=>p.x),ys=points.map(p=>-p.y)
  const left=Math.min(...xs),top=Math.min(...ys)
  const width=Math.max(...xs)-left,depth=Math.max(...ys)-top
  const unit=Math.max(width,depth,1)/170
  return <aside className="plan-radar" data-large={large}>
    <button onClick={()=>expand(!large)}>{large?'Reduzir −':'Ampliar +'}</button>
    <svg aria-label="Clique na planta para marcar uma correção" viewBox={`${left-10*unit} ${top-10*unit} ${width+20*unit} ${depth+20*unit}`}
      onClick={e=>{
        const matrix=e.currentTarget.getScreenCTM()
        if(!matrix)return
        const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse())
        mark({x:p.x,y:-p.y})
      }}>
      <polygon points={scene.site.boundary.map(p=>`${p.x},${-p.y}`).join(' ')} fill="#304b57" stroke="#859fa8" strokeWidth={unit}/>
      {scene.walls.map(w=><line key={w.id} x1={w.start.x} y1={-w.start.y} x2={w.end.x} y2={-w.end.y} stroke="#eff6f6" strokeWidth={Math.max(w.thickness,unit*1.5)}/>)}
      {scene.openings.map(o=>o.spanStart&&o.spanEnd&&<line key={o.id} x1={o.spanStart.x} y1={-o.spanStart.y} x2={o.spanEnd.x} y2={-o.spanEnd.y} stroke={o.type==='WINDOW'?'#65cfe7':'#304b57'} strokeWidth={unit*2.2}/>)}
      <g ref={arrow}><path transform={`scale(${unit})`} d="M0 -8 L6 6 0 3 -6 6 Z" fill="#4cf6cf" stroke="#112a35" strokeWidth="1.4"/></g>
      {point&&<circle cx={point.x} cy={-point.y} r={unit*3.5} fill="#ff7946" stroke="white" strokeWidth={unit}/>}
    </svg>
    Clique para marcar
  </aside>
}

export function CoordinateCard({point,clear}:{point:Mark;clear:()=>void}){
  const [label,setLabel]=useState('Copiar')
  const value=`X ${point.x.toFixed(3)} · Y ${point.y.toFixed(3)}`+(point.height===undefined?'':` · Altura ${point.height.toFixed(3)}`)+' m'
  return <div className="coordinate-card">
    <span>{value}</span>
    <button onClick={async()=>{try{await navigator.clipboard.writeText(value);setLabel('Copiado')}catch{setLabel('Selecione o texto')}}}>{label}</button>
    <button aria-label="Limpar ponto" onClick={clear}>×</button>
  </div>
}
