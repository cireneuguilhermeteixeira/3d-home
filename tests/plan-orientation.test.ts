import { describe, expect, it } from 'vitest'
import { OrthographicCamera, Vector3 } from 'three'
import { canvasYFromPlanY, planYFromWorldZ, worldYawFromPlanSegment, worldZFromPlanY } from '../src/lib/plan-orientation'

describe('orientação da planta',()=>{
  it('mantém leste à direita e norte acima no CAD e na maquete',()=>{
    expect(canvasYFromPlanY(1,2,100,0)).toBeLessThan(canvasYFromPlanY(0,2,100,0))
    const camera=new OrthographicCamera(-2,2,2,-2,0.1,100)
    camera.position.set(0,10,0)
    camera.up.set(0,0,-1)
    camera.lookAt(0,0,0)
    camera.updateMatrixWorld()
    const north=new Vector3(0,0,worldZFromPlanY(1)).project(camera)
    const south=new Vector3(0,0,worldZFromPlanY(-1)).project(camera)
    const east=new Vector3(1,0,0).project(camera)
    const west=new Vector3(-1,0,0).project(camera)
    expect(north.y).toBeGreaterThan(south.y)
    expect(east.x).toBeGreaterThan(west.x)
  })
  it('mantém o eixo de paredes e a posição da câmera reversíveis',()=>{
    const start={x:2,y:3},end={x:3,y:4}
    const yaw=worldYawFromPlanSegment(start,end)
    const rotated=new Vector3(1,0,0).applyAxisAngle(new Vector3(0,1,0),yaw)
    expect(rotated.x).toBeCloseTo(Math.SQRT1_2)
    expect(rotated.z).toBeCloseTo(-Math.SQRT1_2)
    expect(planYFromWorldZ(worldZFromPlanY(start.y))).toBe(start.y)
  })
})
