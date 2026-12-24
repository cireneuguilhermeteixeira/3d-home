import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { Bone, Color, Float32BufferAttribute, MeshStandardMaterial, Skeleton, SkinnedMesh, SphereGeometry, Uint16BufferAttribute } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Scene } from '../types'
import { buildBarriers, canStand, walkHeading, walkSpawn } from './walkCollision'

// Rigid skin weights keep the joints of the wooden scale model articulated.
function mannequin(){
  const bones:Bone[]=[],parts:SphereGeometry[]=[]
  function joint(parent:Bone|null,name:string,x:number,y:number,z=0){
    const bone=new Bone()
    bone.name=name
    bone.position.set(x,y,z)
    parent?.add(bone)
    bones.push(bone)
    return bone
  }
  function part(bone:Bone,y:number,rx:number,ry:number,rz:number,tint:string,z=0){
    const p=bone.getWorldPosition(bone.position.clone())
    const geo=new SphereGeometry(1,20,14).scale(rx,ry,rz).translate(p.x,p.y+y,p.z+z)
    const n=geo.attributes.position.count,index=bones.indexOf(bone),color=new Color(tint)
    const indices=new Uint16BufferAttribute(new Uint16Array(n*4),4)
    const weights=new Float32BufferAttribute(new Float32Array(n*4),4)
    const colors=new Float32BufferAttribute(new Float32Array(n*3),3)
    for(let i=0;i<n;i++){
      indices.setX(i,index);weights.setX(i,1);colors.setXYZ(i,color.r,color.g,color.b)
    }
    geo.setAttribute('skinIndex',indices).setAttribute('skinWeight',weights).setAttribute('color',colors)
    parts.push(geo)
  }
  const wood='#c68b58',shirt='#326366',denim='#344254',leather='#432e25'
  const hips=joint(null,'hips',0,.91)
  const spine=joint(hips,'spine',0,.06)
  const head=joint(spine,'neck',0,.53)
  part(hips,0,.17,.135,.115,denim)
  part(spine,.12,.155,.21,.105,shirt)
  part(spine,.31,.205,.235,.125,shirt)
  part(head,0,.063,.10,.065,wood)
  part(head,.135,.096,.135,.108,wood,.01)
  part(head,.192,.101,.094,.111,leather,-.008)
  part(head,.13,.019,.03,.026,wood,.105)
  part(head,.087,.023,.003,.004,'#7a4536',.11)
  const arms:Bone[]=[]
  for(const side of [-1,1]){
    part(head,.15,.008,.009,.006,leather,.105)
    parts.at(-1)!.translate(side*.033,0,0)
    part(head,.13,.018,.029,.015,wood)
    parts.at(-1)!.translate(side*.092,0,0)
    const thigh=joint(hips,'hip'+side,side*.092,0)
    const knee=joint(thigh,'knee'+side,0,-.415)
    part(thigh,-.19,.085,.26,.092,denim)
    part(knee,-.18,.059,.244,.068,denim)
    part(knee,-.43,.069,.065,.145,leather,.055)
    const arm=joint(spine,'shoulder'+side,side*.192,.415)
    const elbow=joint(arm,'elbow'+side,0,-.315)
    part(arm,-.10,.073,.166,.074,shirt)
    part(arm,-.25,.049,.108,.05,wood)
    part(elbow,-.116,.045,.158,.046,wood)
    part(elbow,-.30,.034,.092,.05,wood)
    arms.push(arm)
  }
  const geometry=mergeGeometries(parts)
  parts.forEach(p=>p.dispose())
  const figure=new SkinnedMesh(geometry,new MeshStandardMaterial({vertexColors:true,roughness:.65}))
  figure.add(hips)
  figure.bind(new Skeleton(bones))
  figure.castShadow=true
  arms.forEach((arm,i)=>{
    arm.rotation.z=i?.12:-.12
    arm.children[0].rotation.x=-.28
  })
  return {figure,head,spine,arms}
}

export function ScaleFigure({scene}:{scene:Scene}){
  const rig=useMemo(mannequin,[])
  const location=useMemo(()=>{
    const obstacles=buildBarriers(scene),start=walkSpawn(scene,obstacles)
    const yaw=scene.entry?Math.PI:walkHeading(start,obstacles)
    for(const range of [3.3,2.65,2])for(const offset of [-.85,.85,-.52,.52,0]){
      const x=start.x-range*Math.sin(yaw)+offset*Math.cos(yaw)
      const y=start.y+range*Math.cos(yaw)+offset*Math.sin(yaw)
      const visible=Array.from({length:16},(_,i)=>(i+1)/16).every(t=>
        canStand({x:start.x+(x-start.x)*t,y:start.y+(y-start.y)*t},obstacles,.11))
      if(visible&&canStand({x,y},obstacles,.34)&&scene.elements.every(e=>!e.center||Math.hypot(x-e.center.x,y-e.center.y)>(e.radius??.4)+.35))
        return {x,y,yaw}
    }
  },[scene])
  useEffect(()=>()=>{rig.figure.geometry.dispose();rig.figure.material.dispose();rig.figure.skeleton.dispose()},[rig])
  useFrame(({clock,camera})=>{
    const t=clock.elapsedTime
    rig.figure.visible=Math.hypot(camera.position.x-rig.figure.position.x,camera.position.z-rig.figure.position.z)>.75
    rig.head.rotation.y=.28*Math.sin(t*.68)
    rig.spine.rotation.z=.022*Math.sin(t*1.4)
    rig.arms[0].rotation.x=.06*Math.sin(t*1.4)
  })
  return location?<primitive object={rig.figure} position={[location.x,0,-location.y]} rotation={[0,location.yaw,0]} userData={{selectionOnly:true}}/>:null
}
