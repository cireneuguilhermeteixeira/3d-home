import { useEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import { MeshReflectorMaterial, SpotLight } from '@react-three/drei'
import { DataTexture, LinearFilter, LinearMipMapLinearFilter, Object3D, PMREMGenerator, RepeatWrapping, SRGBColorSpace, type Shape } from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import type { Scene } from '../types'
import { buildBarriers, walkSpawn } from './walkCollision'

function surface(kind:'grass'|'stone'|'oak'|'light'|'plaster'){
  const size=kind==='light'?64:512
  const data=new Uint8Array(size*size*4)
  let seed=271
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const x=i/size,y=j/size,k=4*(j*size+i)
    seed=(1664525*seed+1013904223)>>>0
    const noise=seed/4294967296-.5
    const vein=Math.sin(30*x+10*y+2*Math.sin(17*y+8*x))
    const grout=i%128===0||j%128===0
    const grain=Math.sin(340*x+4*vein+3*Math.sin(y*8))
    const value=kind==='grass'?185+118*noise+5*Math.sin(87*x+123*y)+5*Math.sin(130*y+14*vein):kind==='light'?255*Math.sin(Math.PI*x)**.35*Math.sin(Math.PI*y)**.7:
      kind==='oak'?176+20*grain+14*vein+noise*22-(i%128<2?45:0):
      kind==='plaster'?235+noise*29:grout?114:187+noise*19+vein*4+5*Math.sin(40*x+32*y)
    data[k]=data[k+1]=data[k+2]=value
    data[k+3]=255
  }
  const texture=new DataTexture(data,size,size)
  texture.wrapS=texture.wrapT=RepeatWrapping
  texture.colorSpace=SRGBColorSpace
  texture.magFilter=LinearFilter
  texture.minFilter=LinearMipMapLinearFilter
  texture.generateMipmaps=true
  texture.anisotropy=4
  if(kind==='stone'||kind==='grass')texture.repeat.set(1/3.2,1/3.2)
  texture.needsUpdate=true
  return texture
}

export function useSurface(kind:Parameters<typeof surface>[0]){
  const texture=useMemo(()=>surface(kind),[kind])
  useEffect(()=>()=>texture.dispose(),[texture])
  return texture
}

export function WetStone({shape}:{shape:Shape}){
  const map=useSurface('stone')
  return <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.01,0]} receiveShadow>
    <shapeGeometry args={[shape]}/>
    <MeshReflectorMaterial resolution={256} blur={[64,32]} mixBlur={1.5} mixStrength={1.35} mirror={.25}
      map={map} bumpMap={map} bumpScale={.007} color="#949da1" roughness={.32} metalness={.16}/>
  </mesh>
}

export function Atmosphere({scene,walking}:{scene:Scene;walking:boolean}){
  const {gl,scene:world}=useThree()
  useEffect(()=>{
    const room=new RoomEnvironment()
    const generator=new PMREMGenerator(gl)
    const target=generator.fromScene(room,.04,.1,100,{size:64})
    const previous=world.environment,level=world.environmentIntensity
    world.environment=target.texture
    world.environmentIntensity=.36
    generator.dispose()
    room.dispose()
    return ()=>{world.environment=previous;world.environmentIntensity=level;target.dispose()}
  },[gl,world])
  const lights=useMemo(()=>{
    const spawn=walkSpawn(scene,buildBarriers(scene))
    return scene.openings.filter(o=>o.type==='DOOR').sort((a,b)=>
      Math.hypot(a.center.x-spawn.x,a.center.y-spawn.y)-Math.hypot(b.center.x-spawn.x,b.center.y-spawn.y))
      .slice(0,2).flatMap(o=>{
        const w=scene.walls.find(w=>w.id===o.wallId)
        if(!w||!w.length)return []
        const dx=(w.end.x-w.start.x)/w.length,dy=(w.end.y-w.start.y)/w.length
        const side=(spawn.x-o.center.x)*dy-(spawn.y-o.center.y)*dx>0?1:-1
        const x=o.center.x+side*dy*(w.thickness/2+.09),z=-o.center.y+side*dx*(w.thickness/2+.09)
        const target=new Object3D()
        target.position.set(x+side*dy*.48,0,z+side*dx*.48)
        return [{id:o.id,x,z,y:(o.height??2.1)+.14,rotation:Math.atan2(dy,dx),target}]
      })
  },[scene])
  const glow=useSurface('light')
  return <>
    <fogExp2 attach="fog" args={['#aab7c3',walking?.032:.005]}/>
    {lights.map(({id,x,y,z,rotation,target})=><group key={id}>
      <primitive object={target}/>
      <group position={[x,y,z]} rotation={[0,rotation,0]}>
        <mesh castShadow><boxGeometry args={[.52,.065,.20]}/><meshStandardMaterial color="#403732" roughness={.32} metalness={.75}/></mesh>
        <mesh position={[0,-.019,0]}><boxGeometry args={[.48,.052,.205]}/><meshStandardMaterial emissive="#ffba62" emissiveIntensity={4} emissiveMap={glow}/></mesh>
      </group>
      <SpotLight castShadow={false} position={[x,y-.06,z]} target={target} angle={.67} distance={3.6} penumbra={.8}
        color="#ffbf79" intensity={13} volumetric opacity={.12} attenuation={3} radiusTop={.09} radiusBottom={1.25}/>
    </group>)}
  </>
}
