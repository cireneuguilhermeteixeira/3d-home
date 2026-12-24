// Local models in metres. The front of a cabinet faces +Z.
import {mkdirSync,writeFileSync} from 'node:fs'
import {Box3,BoxGeometry,Color,CylinderGeometry,Float32BufferAttribute,Mesh,MeshStandardMaterial,Group,SphereGeometry,Vector3} from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js'

globalThis.FileReader=class {
  async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend()}
}
const oak='#ad7046',walnut='#633e2e',linen='#e5d9be',ivory='#f6f2e9',ink='#222b32',steel='#99a7aa',sage='#557269',brass='#d4984e',blue='#36677c',glass='#afe5e9'
const palette=[oak,blue,linen,sage,'#b54d34',ink]
const catalog=[],parts=new Map()
function piece(shape,color,x,y,z,ax=0,ay=0,az=0){
  const geo=shape.index?shape.toNonIndexed():shape
  geo.rotateX(ax).rotateY(ay).rotateZ(az).translate(x,y,z)
  const c=new Color(color),attr=new Float32BufferAttribute(new Float32Array(geo.attributes.position.count*3),3)
  for(let i=0;i<attr.count;i++)attr.setXYZ(i,c.r,c.g,c.b)
  geo.setAttribute('color',attr)
  const key=color===glass?'glass':color===steel||color===brass?'metal':'body'
  if(!parts.has(key))parts.set(key,[])
  parts.get(key).push(geo)
}
function box(c,x,y,z,w,h,d,r=0){piece(r?new RoundedBoxGeometry(w,h,d,1,r):new BoxGeometry(w,h,d),c,x,y,z)}
function disk(c,x,y,z,r,h,front=false){piece(new CylinderGeometry(r,r,h,24),c,x,y,z,front?Math.PI/2:0)}
function ball(c,x,y,z,w,h,d){piece(new SphereGeometry(1,16,10).scale(w,h,d),c,x,y,z)}
const sides=[-1,1]
function legs(w,h,d,c=ink){for(const i of sides)for(const j of sides)box(c,i*(w/2-.055),h/2,j*(d/2-.055),.046,h,.046)}
function cabinet(w,h,d,n,c=sage){
  box(walnut,0,h/2,0,w-.01,h-.02,d-.035)
  for(let i=0;i<n;i++){
    const x=w*((i+.5)/n-.5)
    box(c,x,h/2,d/2-.006,w/n-.009,h-.025,.024,.004)
    box(brass,x,h-.09,d/2+.017,.13,.013,.022)
  }
  box(linen,0,h-.014,0,w,.035,d)
}
function tap(){
  disk(steel,0,.99,-.19,.018,.24)
  box(steel,0,1.10,-.10,.036,.035,.205,.01)
  disk(steel,0,1.08,0,.019,.056)
}
async function save(id,name,category){
  const group=new Group()
  group.name=id
  for(const [kind,geos] of parts){
    const mesh=new Mesh(mergeGeometries(geos),new MeshStandardMaterial({vertexColors:true,
      metalness:kind==='metal'?.65:0,roughness:kind==='body'?.66:.21,transparent:kind==='glass',opacity:kind==='glass'?.28:1}))
    group.add(mesh)
  }
  const {x,z}=new Box3().setFromObject(group).getSize(new Vector3())
  const modelUrl='/assets/casa/'+id+'.glb'
  const data=await new GLTFExporter().parseAsync(group,{binary:true})
  writeFileSync('public'+modelUrl,new Uint8Array(data))
  catalog.push({id,name,category,width:+x.toFixed(4),depth:+z.toFixed(4),modelUrl,price:null})
  parts.clear()
}
mkdirSync('public/assets/casa',{recursive:true})
cabinet(1.8,.46,.37,4,oak)
await save('rack','Rack de carvalho','Sala')
box(ink,0,.395,0,1.40,.79,.052,.02)
box('#172a39',0,.395,.027,1.37,.76,.006)
box(brass,0,.008,.036,.027,.005,.005)
await save('tv','TV 63″','Sala')
legs(2.12,.15,.88,walnut)
box(sage,0,.26,0,2.12,.25,.88,.065)
for(const i of sides){
  box(sage,i*.98,.49,0,.17,.48,.88,.07)
  box('#839d8d',i*.447,.455,.09,.885,.19,.71,.07)
  box('#748e7e',i*.447,.70,-.32,.89,.59,.225,.085)
  box(i>0?linen:'#d58652',i*.68,.695,-.10,.37,.35,.16,.073)
}
await save('loveseat','Sofá amplo de dois lugares','Sala')
legs(1.78,.725,.84,walnut)
box(oak,0,.75,0,1.8,.055,.86,.025)
for(let i=-1;i<=1;i++)for(const j of sides){disk(ivory,i*.56,.785,j*.265,.113,.012);disk(steel,i*.56+.16,.825,j*.16,.034,.095)}
await save('dinner','Mesa para seis','Sala')
for(const stool of [false,true]){
  const h=stool?.66:.44
  legs(.39,h,.40,walnut)
  box(linen,0,h,0,.405,.078,.418,.032)
  for(const i of sides)box(walnut,i*.155,h+.18,-.18,.033,.4,.036)
  box(oak,0,h+.34,-.18,.40,.16,.05,.022)
  if(stool)box(steel,0,.22,.15,.33,.025,.025)
  await save(stool?'stool':'seat',stool?'Banqueta alta':'Cadeira de jantar','Assentos')
}
box(walnut,0,.19,0,1.42,.35,1.94,.04)
box(linen,0,.46,0,1.42,.24,1.94,.07)
box('#52767c',0,.59,.27,1.45,.13,1.43,.05)
box(oak,0,.57,-.99,1.48,1.14,.082,.03)
for(const i of sides)box(ivory,i*.355,.65,-.72,.64,.17,.38,.08)
box('#c49465',0,.665,.60,1.46,.04,.32,.015)
await save('double-bed','Cama de casal','Quarto')
cabinet(.39,.53,.39,1,oak)
await save('nightstand','Criado-mudo','Quarto')
cabinet(1.16,2.15,.49,3,linen)
await save('wardrobe','Armário organizador','Quarto')
legs(1.54,.73,.64)
box(oak,0,.75,0,1.55,.054,.65,.018)
await save('desk','Mesa de trabalho','Escritório')
disk(ink,0,.02,0,.092,.035)
box(steel,0,.126,0,.038,.22,.041)
box(ink,0,.284,0,.524,.305,.043,.015)
box(blue,0,.284,.024,.497,.275,.009)
await save('monitor','Monitor','Escritório')
box(ink,0,.217,0,.205,.434,.40,.017)
for(const y of [.12,.30]){disk(steel,0,y,.20,.079,.013,true);disk(blue,0,y,.21,.06,.012,true)}
await save('tower','Computador desktop','Escritório')
box(ink,0,.012,0,.43,.024,.145)
for(let i=0;i<14;i++)for(let j=0;j<4;j++)box(steel,i*.029-.19,.028,j*.031-.047,.024,.01,.025)
await save('keys','Teclado','Escritório')
for(const i of sides)box(walnut,i*.39,1,0,.032,2,.28)
for(let j=0;j<6;j++){
  box(oak,0,j*.39+.025,0,.78,.034,.28)
  if(j===5)break
  for(let i=0;i<8;i++){
    const h=.17+.032*((i*7+j)%5)
    box(palette[(i+j)%6],-.33+i*.052,j*.39+.042+h/2,0,.048,h,.17)
  }
  disk(j%2?linen:sage,.24,.147+j*.39,0,.077,.21)
}
await save('books','Estante com livros e objetos','Escritório')
for(const id of ['basin','sink','tank']){
  const w=id==='basin'?.56:id==='tank'?.61:1.18
  cabinet(w,.87,id==='basin'?.45:.56,2,id==='basin'?oak:sage)
  const c=id==='sink'?steel:ivory
  box(c,0,.88,0,w-.065,.05,.37,.024)
  box(id==='sink'?ink:'#c0d1d2',0,.909,0,w-.14,.012,.285,.006)
  disk(steel,0,.917,0,.032,.012)
  tap()
  await save(id,id==='basin'?'Pia e torneira':id==='tank'?'Tanque':'Pia de cozinha',id==='basin'?'Banheiro':'Serviço')
}
disk(brass,0,.26,0,.26,.04,true)
disk('#c7e1ea',0,.26,.021,.241,.01,true)
await save('mirror','Espelho circular','Banheiro')
box(ivory,0,.375,-.22,.35,.75,.175,.046)
ball(ivory,0,.215,.05,.18,.215,.249)
ball(ivory,0,.419,.07,.19,.043,.249)
disk(steel,0,.753,-.22,.025,.012)
await save('toilet','Vaso sanitário','Banheiro')
box(glass,0,1,0,.66,2,.016)
for(const i of sides)box(ink,.325*i,1,0,.014,2,.025)
box(ink,0,1.993,0,.66,.018,.025)
await save('screen','Vidro do box','Banheiro')
disk(steel,0,.55,-.185,.016,1.1)
box(steel,0,1.09,-.025,.033,.034,.36)
disk(steel,0,1.05,.14,.122,.036)
disk(steel,0,.12,-.17,.055,.07,true)
await save('shower','Chuveiro','Banheiro')
cabinet(1.08,.9,.59,2,linen)
await save('base','Balcão planejado','Cozinha')
cabinet(1.36,.73,.34,3,oak)
await save('upper','Armário aéreo','Cozinha')
cabinet(1.38,.93,.72,3,oak)
box(ivory,0,.933,.045,1.45,.046,.91,.015)
await save('island','Ilha de cozinha','Cozinha')
box(ink,0,.017,0,.60,.034,.49,.01)
for(const i of sides)for(const j of sides){disk(steel,i*.15,.036,j*.12,.096,.01);disk(ink,i*.15,.041,j*.12,.085,.008)}
await save('hob','Cooktop','Cozinha')
for(const id of ['washer','oven','dishwasher']){
  box(id==='washer'?ivory:steel,0,.44,0,.58,.88,.54,.02)
  box(ink,0,.78,.27,.55,.107,.025)
  for(const i of sides)disk(steel,i*.19,.78,.29,.033,.024,true)
  if(id==='washer'){disk(steel,0,.389,.27,.224,.05,true);disk('#273d48',0,.389,.30,.184,.04,true)}
  else{
    box(id==='oven'?ink:steel,0,.365,.277,.52,.57,.02)
    box(walnut,0,.61,.31,.46,.025,.04)
  }
  await save(id,({washer:'Lavadora',oven:'Forno',dishwasher:'Lava-louças'})[id],'Eletrodomésticos')
}
legs(1.86,.846,.61)
box(oak,0,.87,0,1.87,.06,.62)
box('#475058',0,1.36,-.29,1.87,.92,.05)
for(let i=0;i<12;i++){
  const x=i*.145-.81
  box(i%2?brass:steel,x,1.45,-.24,.023,.29,.036)
  box(i%2?ink:'#d36837',x,1.29,-.24,.046,.137,.043)
  box(steel,x,1.61,-.24,i%3?.068:.124,.044,.04)
  box(palette[i%6],x,.96,-.14,.127,.12,.14)
}
await save('bench','Bancada com painel de ferramentas','Oficina')
box(linen,0,.115,0,.39,.23,.26,.013)
box('#104348',-.066,.116,.136,.217,.17,.018)
for(let i=0;i<8;i++)box('#83dba5',-.15+i*.024,.117+.04*Math.sin(i),.147,.023,.01,.005)
for(let i=0;i<3;i++)disk(ink,.115,.052+i*.061,.145,.024,.025,true)
await save('scope','Osciloscópio','Oficina')
box(blue,0,.05,0,.23,.1,.25)
for(const i of sides)box(steel,i*.073,.14,0,.05,.13,.23)
disk(steel,0,.084,.16,.033,.18,true)
box(ink,0,.096,.25,.02,.21,.02)
await save('vise','Morsa de bancada','Oficina')
for(let i=0;i<17;i++){
  const t=i*2.4
  piece(new SphereGeometry(1,8,6).scale(.046,.25+.045*Math.sin(i),.025),['#45814a','#669643','#2b6142'][i%3],
    .116*Math.cos(t),.195,.116*Math.sin(t),0,-t,-.64)
}
await save('shrub','Folhagem de jardim','Jardim')
for(let i=0;i<29;i++)box(i%2?'#47545a':'#39484e',i*.091-1.274,1.1,0,.078,2.16,.065)
for(const i of sides){box(ink,i*1.325,1.10,0,.05,2.2,.095);box(ink,0,1.1+i*1.065,0,2.70,.07,.10)}
box(brass,1.18,1.04,.07,.035,.46,.05)
await save('slider','Portão deslizante','Garagem')
writeFileSync('src/lib/furniture.json',JSON.stringify(catalog,null,2)+'\n')
