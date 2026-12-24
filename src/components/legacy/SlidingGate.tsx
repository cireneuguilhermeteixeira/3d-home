import { useMemo, useRef } from 'react'
import { useGLTF } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { Group, MathUtils } from 'three'
import type { Opening } from '../types'

export function SlidingGate({gate,walking}:{gate:Opening;walking:boolean}){
  const root=useRef<Group>(null)
  const {scene}=useGLTF('/assets/casa/slider.glb')
  const panel=useMemo(()=>{
    const copy=scene.clone()
    copy.traverse(part=>{part.castShadow=true;part.receiveShadow=true})
    return copy
  },[scene])
  const width=gate.width??2.7
  useFrame(({camera},dt)=>{
    const track=root.current
    if(!track)return
    const dx=Math.max(0,Math.abs(camera.position.x-gate.center.x)-width/2)
    const near=walking&&Math.hypot(dx,camera.position.z+gate.center.y)<2.8
    const target=near?-width-.06:0
    track.position.x=MathUtils.damp(track.position.x,target,4,dt)
  })
  return <group position={[gate.center.x,0,-gate.center.y]}>
    <mesh receiveShadow position={[-width/2,.009,0]}>
      <boxGeometry args={[width*2,.018,.115]}/><meshStandardMaterial color="#8d9599" metalness={.65}/>
    </mesh>
    <group ref={root}><primitive object={panel} scale={[width/2.7,1,1]}/></group>
  </group>
}
