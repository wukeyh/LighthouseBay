import * as T from 'three'
import {Tide} from './tides.mjs'
import {harbour,appendHarbour} from './harbour.mjs'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
import {gunzipSync} from 'three/examples/jsm/libs/fflate.module.js'
import {stage,position,E} from './stage.mjs'
import {material,sea,groundField,lightCycle} from './paint.mjs'
import {pop,one,homeLabel,label} from './wfc.mjs'
const V=T.Vector3,TAU=2*Math.PI
const clamp=(a,l=0,h=1)=>Math.min(h,Math.max(l,a))
const dummy=new T.Object3D(), matrix=new T.Matrix4()
export async function loadCatalog(){
 const src=Uint8Array.from(atob(__KIT__),c=>c.charCodeAt(0))
 const bytes=gunzipSync(src)
 let gltf=await new GLTFLoader().parseAsync(bytes.buffer,'')
 const kit=new Map()
 gltf.scene.traverse(m=>{if(m.isMesh&&m.geometry.attributes.color){
    m.geometry.computeBoundingSphere();kit.set(m.name,m.geometry)
    m.material.dispose()
 }})
 if(kit.size<50)throw Error('模型库读取不完整')
 return kit
}
function surfaceGeometry(s){
 let geometry=new T.BufferGeometry(),v=[],colors=[],ends=[],ids=[]
 const c=new T.Color()
 for(let geo of s){
   v.push(...geo.p)
   for(let rgb of geo.c){c.setHex(rgb);colors.push(c.r,c.g,c.b)}
   ends.push(v.length/3)
   for(let j=0;j<geo.p.length/9;j++)ids.push(geo.i)
 }
 geometry.setAttribute('position',new T.Float32BufferAttribute(v,3))
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geometry.computeVertexNormals();geometry.computeBoundingSphere()
 return {geometry,ends,ids}
}
function pose(item,amount=1,t=0){
 let {x,y,z,yaw,name,scale:s,stretch:v}=item
 let bounce=Math.sin(amount*Math.PI),pitch=0,roll=0
 if(name==='Boat'){
    let a=t*1.45+x
    y+=Math.sin(a)*.106;pitch=.029*Math.sin(a+.78);roll=.041*Math.cos(a*.716)
    yaw+=.022*Math.sin(a*.648)
 }
 if(name==='Cypress'||name==='Aleppo'||name==='Olive'||name==='Poppies'||name==='Daisies'){
   let w=name==='Daisies'||name==='Poppies'?.086:.014
   roll=w*(Math.sin(t*1.27+x)+.57*Math.sin(t*2.62+z))
   pitch=w*.51*Math.sin(t*.97+z)
 }
 dummy.position.set(x,y-(1-amount)*1.53,z)
 dummy.rotation.set(pitch,yaw,roll,'YXZ')
 const u=Math.max(.00001,amount)
 dummy.scale.set(s*(v?v[0]:1)*Math.sqrt(u),s*(v?v[1]:1)*(u+.119*bounce),s*(v?v[2]:1)*Math.sqrt(u))
 dummy.updateMatrix();return dummy.matrix
}
function dispose(node,mat=false){
 node.traverse(o=>{
    if(o.isInstancedMesh)o.dispose()
    else if(o.geometry)o.geometry.dispose()
    if(mat&&o.material)o.material.dispose()
 })
 node.removeFromParent()
}
const isDynamic=n=>['Cypress','Aleppo','Olive','Daisies','Poppies','Boat'].includes(n)
export class BayView{
 constructor(canvas,overlay,kit){
   this.el=canvas;this.overlay=overlay;this.pen=overlay.getContext('2d');this.kit=kit
   this.renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true,alpha:false})
   this.renderer.setClearColor(0x167fba)
   this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFSoftShadowMap;this.renderer.shadowMap.autoUpdate=false
   this.scene=new T.Scene()
   this.camera=new T.OrthographicCamera(-1,1,1,-1,.1,700)
   this.controls=new OrbitControls(this.camera,this.el);this.controls.enableDamping=true;this.controls.dampingFactor=.105
   this.controls.minPolarAngle=.052;this.controls.maxPolarAngle=Math.PI*.478;this.controls.panSpeed=.66
   this.controls.zoomSpeed=.94;this.controls.maxZoom=5.6;this.controls.minZoom=.57;this.controls.rotateSpeed=.69
   this.controls.screenSpacePanning=false
   this.sun=new T.DirectionalLight(0xffe9c4,2.45)
   this.sun.castShadow=true;this.sun.shadow.mapSize.set(2048,2048)
   this.sun.shadow.normalBias=.032;this.sun.shadow.bias=-.00031
   Object.assign(this.sun.shadow.camera,{near:1,far:245,left:-43,right:43,top:43,bottom:-43})
   this.sun.shadow.camera.updateProjectionMatrix()
   this.scene.add(this.sun,this.sun.target)
   this.u=lightCycle();this.mat=material(this.u);this.flat=new T.MeshLambertMaterial({color:0xe6e3db,side:T.DoubleSide})
   this.scene.add(new T.HemisphereLight(0xe2edff,0xc5b6a5,1.615))
   this.water=sea(this.u);this.scene.add(this.water);this.tide=new Tide(this)
   this.ray=new T.Raycaster();this.rate=1;this.elapsed=0;this.fraction=1;this.mode='scene';this.routeOn=false
   this.locked=new Set();this.selected=-1;this.solverStep=0;this.solverFrame=null;this.autoOrbit=false
   this.data=null;this.setLight(0);this.resize()
 }
 setLight(t){
   this.light=t;this.u.sunset.value=t===1?1:0;this.u.night.value=t===2?1:0
   this.u.sunVec.value.set(...[[-.54,.864,.403],[-.91,.43,.22],[-.32,.84,-.418]][t]).normalize()
   this.sun.position.copy(this.u.sunVec.value).multiplyScalar(116)
   this.renderer.shadowMap.needsUpdate=true
 }
 resize(){
   let w=this.el.clientWidth||1024,h=this.el.clientHeight||770
   this.w=w;this.h=h
   let ratio=Math.min(window.devicePixelRatio||1.0,1.8,Math.sqrt(3600000/(w*h)))
   this.renderer.setPixelRatio(ratio);this.renderer.setSize(w,h,false)
   const span=this.data?.small?32.8:69.4,hSpan=this.data?.small?34.4:54.18
   let v=Math.max(span*h/w,hSpan)
   if(h<840&&w>640)v*=clamp(1+(840-h)*.00032,1,1.15)
   if(h<540)v*=1.065
   let offset=0,horizontal=0
   if(this.mode==='solver'||this.mode==='build'){v*=this.data?.small?1.085:1.155;offset=w<641?-.034:-.057}
   if(this.mode==='grow'){offset=w<641?-.026:-.013}
   if(this.mode==='edit'&&w<=640)offset=-.105
   if(this.mode==='edit'&&w>640){v*=Math.max(1,1.18-(w-820)*.00029);horizontal=.088}
   Object.assign(this.camera,{left:-v*w/h*(.5+horizontal),right:v*w/h*(.5-horizontal),top:v*(.5+offset),bottom:v*(-.5+offset)})
   this.camera.updateProjectionMatrix()
   this.overlay.width=Math.round(w*ratio);this.overlay.height=Math.round(h*ratio);this.pen.setTransform(ratio,0,0,ratio,0,0)
 }
 orbit(angle=.285,alt=.527,zoom=1,target=null){
    const small=this.data.small
    const center=target?new V(...target):new V(small?.33:-.29,small?6.9:7.12,small?.4:.9)
    this.controls.target.copy(center)
    this.camera.position.copy(center).add(new V(Math.sin(angle)*Math.cos(alt),Math.sin(alt),Math.cos(angle)*Math.cos(alt)).multiplyScalar(119))
    this.camera.up.set(0,1,0);this.camera.zoom=zoom
    this.camera.lookAt(center);this.camera.updateProjectionMatrix();this.controls.update()
 }
 home(){this.controls.reset();if(this.mode==='grow')this.orbit(.251,.565,this.data.small?.714:.91,this.data.small?[0,4.08,3.42]:[0,5.35,3.9]);else this.orbit();this.controls.saveState()}
 load(p,reset=true){
   if(this.root){dispose(this.root);dispose(this.ribbon,true);this.u.occlusionMap.value.dispose()}
   this.data=p;this.port=harbour(p,this.moves||[]);this.motion=null;this.shape=stage(p);appendHarbour(this.shape,p,this.port);this.addEffects();this.root=new T.Group();this.root.name='LighthouseBay'
   this.scene.add(this.root);this.u.occlusionMap.value=groundField(this.shape)
   const s=this.shape
   let surfaces=s.surfaces.slice().sort((a,b)=>{
      const rank=i=>{let c=p.cells[i];if(!c)return 12-i*.0001;return (c.y*.52+Math.hypot(c.x-s.n/2,c.z-s.n/2)*.66+c.z*.12+c.x*.043)}
      return rank(a.i)-rank(b.i)
   })
   this.order=new Map(surfaces.map((o,i)=>[o.i,i]))
   this.surfaces=surfaces
   let {geometry,ends,ids}=surfaceGeometry(surfaces)
   this.land=new T.Mesh(geometry,this.mat);this.land.name='Terraces'
   this.land.cellLookup=ids;this.land.ends=ends;this.land.castShadow=this.land.receiveShadow=true
   this.root.add(this.land)
   const group=new Map()
   for(let it of s.items){
      let key=it.name;if(!group.has(key))group.set(key,[])
      const seq=(this.order.get(it.cell)||0)/surfaces.length
      it.start=[.438*seq+.012,.427+seq*.237,.644+seq*.262,.893][it.category]
      group.get(key).push(it)
   }
   this.batches=[]
   for(let [key,items] of group){
     const obj=new T.InstancedMesh(this.kit.get(key),this.mat,items.length)
     obj.name=key;obj.items=items;obj.dynamic=isDynamic(key);obj.frustumCulled=false
     obj.castShadow=!['Daisies','Poppies','Straight','Corner','Tee','Cross','End','Square'].includes(key);obj.receiveShadow=true
     this.root.add(obj);this.batches.push(obj)
   }
   this.makeRoute()
   this.solverFrame=null;this.solverStep=0;this.fraction=1;this.selected=-1
   this.renderer.shadowMap.needsUpdate=true
   this.resize();if(reset)this.home()
   this.applyReveal(1,true);this.setGray(this.gray||false)
 }
 setGray(v){
    this.gray=v;this.root.traverse(o=>{if(o.isMesh)o.material=v?this.flat:this.mat})
 }
 makeRoute(){
    this.ribbon=new T.Group();this.scene.add(this.ribbon)
    let pts=this.shape.route.map(a=>new V(...a))
    const curve=new T.CatmullRomCurve3(pts,false,'catmullrom',.225)
    const path=(r,col,order,depth=false,opacity=1)=>{
       let o=new T.Mesh(new T.TubeGeometry(curve,pts.length*9,r,6,false),new T.MeshBasicMaterial({color:col,transparent:true,depthTest:depth,depthWrite:false,opacity}))
       o.renderOrder=order;this.ribbon.add(o)
    }
    path(.189,0x07435d,6,false,.79);path(.116,0xffdf75,7)
    this.beads=new T.InstancedMesh(new T.SphereGeometry(.184,10,7),new T.MeshBasicMaterial({color:0xffffff,transparent:true,depthTest:false,depthWrite:false}),9)
    this.beads.frustumCulled=false;this.beads.renderOrder=8;this.ribbon.add(this.beads)
    this.curve=curve;this.ribbon.visible=this.routeOn
 }
 setRoute(on){this.routeOn=on;this.ribbon.visible=on}
 applyReveal(f,force=false){
    this.fraction=f;this.u.reveal.value=f
    const count=Math.min(this.surfaces.length,Math.floor(f/.445*this.surfaces.length))
    this.land.geometry.setDrawRange(0,count===0?0:this.land.ends[count-1])
    for(let b of this.batches){
       for(let j=0;j<b.items.length;j++){
          const a=b.items[j],k=clamp((f-a.start)/.082)
          b.setMatrixAt(j,pose(a,k*(2-k),this.elapsed))
       }
       b.instanceMatrix.needsUpdate=true;b.boundingSphere=null
    }
    this.renderer.shadowMap.needsUpdate=true
 }
 setSolver(k){
    const {root,events}=this.data
    let state=root.slice()
    for(let j=0;j<k;j++)for(let [i,,mask] of events[j].changes)state[i]=mask
    this.solverStep=k;this.solverFrame=state
    const facadeEvents=events.filter(e=>e.kind.startsWith('facade'))
    this.housesMask=facadeEvents.length?this.data.architecture.initial.slice():[]
    for(let j=0;j<k;j++)if(events[j].after)this.housesMask=events[j].after.slice()
    for(let b of this.batches)for(let j=0;j<b.items.length;j++){
       let it=b.items[j],cell=this.data.cells[it.cell]
       const i=cell.house-2
       const roof=i>=0&&this.housesMask[i]!==undefined&&!one(this.housesMask[i])&&it.category===1
       let delayed=it.category===2&&!one(state[cell.voxel])
       b.setMatrixAt(j,pose(it,roof||delayed?0:1,this.elapsed))
       b.instanceMatrix.needsUpdate=true
    }
    this.renderer.shadowMap.needsUpdate=true
 }
 pick(clientX,clientY){
    const r=this.el.getBoundingClientRect(),x=((clientX-r.left)/r.width)*2-1,y=1-((clientY-r.top)/r.height)*2
    this.ray.setFromCamera(new T.Vector2(x,y),this.camera)
    const hit=this.ray.intersectObject(this.root,true)[0]
    if(!hit)return -1
    return hit.object.isInstancedMesh?(hit.object.items[hit.instanceId].port??hit.object.items[hit.instanceId].cell):this.land.cellLookup[hit.faceIndex]??-1
 }
 growHit(clientX,clientY){
    const r=this.el.getBoundingClientRect(),x=(clientX-r.left)/r.width,y=(clientY-r.top)/r.height
    this.ray.setFromCamera(new T.Vector2(x*2-1,1-y*2),this.camera)
    const sea=this.ray.ray.intersectPlane(new T.Plane(new V(0,1,0),0),new V())
    const hit=this.ray.intersectObject(this.root,true).find(a=>a.point.y>-.013)
    if(hit){
       const item=hit.object.isInstancedMesh?hit.object.items[hit.instanceId]:null
       const k=item?(item.port??item.cell):this.land.cellLookup[hit.faceIndex]
       if(k<0)return {id:k,x:hit.point.x,z:hit.point.z}
       if(!(item?.name.startsWith('Rock')&&item.y<0)&&!['Pier','PierCap','Boat'].includes(item?.name))return {id:k,x:hit.point.x,z:hit.point.z}
       if(item?.name==='Boat')return {boat:true,x:item.x,z:item.z}
    }
    return sea?{x:sea.x,z:sea.z}:null
 }
 popBuild(stamp,cellIds=[]){
    this.motion={stamp,cellIds:new Set(cellIds),start:this.elapsed}
    this.animateBuild(this.elapsed)
 }
 animateBuild(t,finish=false){
    let m=this.motion;if(!m)return
    const age=finish?2:t-m.start
    for(let b of this.batches){
       let touched=false
       for(let j=0;j<b.items.length;j++){
          const a=b.items[j]
          if(m.stamp>0?a.stamp!==m.stamp:a.port!=null||!m.cellIds.has(a.cell)||a.category===0)continue
          let delay=a.category===2?.166:a.category===1?.07:0
          const f=clamp((age-delay)/.375),r=1-Math.pow(1-f,3)
          b.setMatrixAt(j,pose(a,r,t));touched=true
       }
       if(touched){b.instanceMatrix.needsUpdate=true;b.boundingSphere=null}
    }
    this.renderer.shadowMap.needsUpdate=true
    if(age>.554)this.motion=null
 }
 point(x,y,z){
    const v=new V(x,y,z).project(this.camera)
    return [(v.x*.5+.5)*this.w,(-v.y*.5+.5)*this.h]
 }

 cellPoint(c,extra=.07,y=null){const [x,z]=position(this.data,c.x,c.z);return this.point(x,E(y??c.y)+extra,z)}
 hud(){
    const ctx=this.pen,p=this.data
    ctx.clearRect(0,0,this.w,this.h)
    if(this.clean)return
    const poly=(c,stroke,fill,line,extra=.088,y=null)=>{
       let [x,z]=position(p,c.x,c.z),h=E(y??c.y)+extra
       ctx.lineWidth=line;ctx.strokeStyle=stroke;ctx.fillStyle=fill;ctx.beginPath()
       for(let [dx,dz] of [[-2,-2],[2,-2],[2,2],[-2,2]])ctx.lineTo(...this.point(x+dx,h,z+dz))
       ctx.closePath();ctx.fill();ctx.stroke()
    }
    const tag=(xy,text,col='#fff',bg='#123c54de',size=12)=>{
       const [x,y]=xy;ctx.font='600 '+size+'px "Microsoft YaHei UI",sans-serif';ctx.textBaseline='middle';ctx.textAlign='center'
       const w=ctx.measureText(text).width+size*.95
       ctx.beginPath();ctx.roundRect(x-w/2,y-size*.826,w,size*1.65,6);ctx.fillStyle=bg;ctx.fill()
       ctx.fillStyle=col;ctx.fillText(text,x,y+.19)
    }
    if(this.mode==='solver'&&this.solverFrame){
       const e=p.events[this.solverStep-1],m=this.solverFrame
       let changes=new Set(e?.changes.map(a=>a[0]))
       for(let c of p.cells)if(c.ground){
          let active=null,trigger=false,changed=false
          const hm=c.house-2
          if(hm>=0&&this.housesMask[hm]!==undefined&&!one(this.housesMask[hm])){
             poly(c,'#fbf5d0ad','#224557ac',.89,.127)
             const h=p.houses[c.house]
             if(h.x===c.x&&h.z===c.z)tag(this.cellPoint(c,.25),'房型 × '+pop(this.housesMask[hm]))
             continue
          }
          for(let y=0;y<p.graph.h;y++){
             let i=p.graph.index(c.x,c.z,y)
             if(i===e?.cell)trigger=true
             if(changes.has(i))changed=true
             if(!one(m[i])||i===e?.cell)active={v:m[i],y,i}
          }
          const paint=trigger?'#ffb440af':changed?'#78fff880':active?'#103755b9':'#0960740a'
          const edge=trigger?'#ffdd7e':changed?'#83fff6':'#ffffff62'
          poly(c,edge,paint,trigger?2.7:changed?1.9:.65,.104,active?.y)
          if(active&&!trigger&&this.w>=455)tag(this.cellPoint(c,.17,active.y),pop(active.v),'#e1fbff','#122938ad',10)
       }
       if(e){
          const [x,z,y]=p.graph.coord(e.cell),c=p.get(x,z)
          tag(this.cellPoint(c,.54,y),e.kind==='restore'||e.kind==='facadeRestore'?'回溯':e.kind==='facade'?homeLabel[e.chosen]:label(e.chosen),'#112d3e','#ffda85',12)
       }
    }else if(this.mode==='edit'){
       for(const c of p.cells)if(c.ground){
          if(this.lot?.cells.includes(c.i))poly(c,'#65fdff','#47b2ff80',2.3)
          else if(c.i===this.selected)poly(c,'#fff3a8','#ffd35170',2.5)
          else if(this.locked.has(c.i))poly(c,'#fbad6b','#feac6055',1.79)
          else if(!c.fixed&&!c.walk)poly(c,'#f5fffdb0','#86eacc20',.78)
       }
    }
    if(this.routeOn){
       let pts=this.shape.route
       let p0=this.point(...pts[0]),p1=this.point(...pts.at(-1))
       tag([p0[0],p0[1]+15],p.small?'坡脚':'码头')
       tag([p1[0],p1[1]-19],'灯塔')
    }
 }
 render(t,dt=.016){
    if(!this.root)return
    this.elapsed=t;this.u.clockSec.value=t
    if(this.autoOrbit){this.controls.autoRotate=true;this.controls.autoRotateSpeed=1.269}
    else this.controls.autoRotate=false
    this.controls.update(dt)
    if(this.fraction>=1){
       for(let b of this.batches)if(b.dynamic){
         for(let j=0;j<b.items.length;j++){
            let it=b.items[j]
            let hide=this.mode==='solver'&&this.solverFrame&&it.category===2&&!one(this.solverFrame[this.data.cells[it.cell].voxel])
            b.setMatrixAt(j,pose(it,hide?0:1,t))
         }
         b.instanceMatrix.needsUpdate=true
       }
    }
    if(this.motion)this.animateBuild(t)
    if(this.routeOn)for(let i=0;i<9;i++){
       let a=this.curve.getPointAt((t*.092+i/9)%1)
       this.beads.setMatrixAt(i,matrix.makeTranslation(a.x,a.y,a.z));this.beads.instanceMatrix.needsUpdate=true
    }
    this.effectsFrame(t)
    this.tide.reflect(t)
    this.renderer.render(this.scene,this.camera)
    this.hud()
    if(!this.clean&&this.mode==='grow')this.drawGrow?.(this.pen,t)
 }

 addEffects(){
    if(this.fx)dispose(this.fx,true)
    this.fx=new T.Group();this.scene.add(this.fx)
    const tower=this.shape.items.find(a=>a.name==='Lighthouse')
    this.flares=[]
    const glow=(x,y,z,s,isBeacon=false)=>{
      const shader=new T.ShaderMaterial({
       uniforms:{alphaV:{value:0}},
       vertexShader:'varying vec2 tex; void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
       fragmentShader:'varying vec2 tex;uniform float alphaV;void main(){float d=length(tex-.5)*2.;gl_FragColor=vec4(1.,.643,.227,alphaV*pow(max(0.,1.-d),2.1));}',
       transparent:true,depthWrite:false,blending:T.AdditiveBlending
      })
      const o=new T.Mesh(new T.PlaneGeometry(s,s),shader)
      o.position.set(x,y,z);o.isBeacon=isBeacon;o.userData.radius=s
      this.fx.add(o);this.flares.push(o)
    }
    for(let a of this.shape.items){
      if(a.name==='Lantern')glow(a.x,a.y+2.55*a.scale,a.z,4.58)
      if(['Cottage','Villa','Casa','Market'].includes(a.name)){
         const wy=a.name==='Cottage'?1.45:4.289
         for(let sign of [-1,1]){
           let pt=new V(1.441*sign,wy,2.61).applyAxisAngle(new V(0,1,0),a.yaw)
           glow(a.x+pt.x,a.y+pt.y,a.z+pt.z,3.16)
         }
      }
    }
    const pivot=new V(tower.x,tower.y+10.96,tower.z)
    glow(pivot.x,pivot.y,pivot.z,10,true)
    this.beam=new T.Group()
    this.beam.position.copy(pivot);this.fx.add(this.beam)
    this.beams=[]
    const axis=new V(0,1,0)
    for(let offset of [0,Math.PI]){
       let shaft=new T.Mesh(new T.CylinderGeometry(3.74,.4,36,32,1,true),
        new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,
          uniforms:{alphaV:{value:0}},
          vertexShader:'varying float q; varying vec3 norm,ray;void main(){vec4 v=modelViewMatrix*vec4(position,1.);q=uv.y;norm=normalMatrix*normal;ray=v.xyz;gl_Position=projectionMatrix*v;}',
          fragmentShader:'varying float q;varying vec3 norm,ray;uniform float alphaV;void main(){float r=abs(dot(normalize(ray),normalize(norm)));gl_FragColor=vec4(1.,.827,.45,alphaV*pow(max(0.,1.-q),1.6)*(.29+.71*r));}'
        }))
       const along=new V(Math.sin(offset),-.14,Math.cos(offset)).normalize()
       shaft.position.copy(along).multiplyScalar(19.28);shaft.quaternion.setFromUnitVectors(axis,along)
       this.beams.push(shaft);this.beam.add(shaft)
    }
    this.flock=[]
    const gullMat=new T.MeshBasicMaterial({color:0xfffcec,side:T.DoubleSide})
    for(let j=0;j<4;j++){
       let bird=new T.Group(),wings=[]
       for(let side of [-1,1]){
          let geom=new T.BufferGeometry()
          const x=side
          geom.setAttribute('position',new T.Float32BufferAttribute([0,0,-.16,0,0,.16,.49*x,.186,.078,.49*x,.186,.078,.46*x,.146,-.138,0,0,-.16,.46*x,.146,-.138,.49*x,.186,.078,1.027*x,.053,-.384],3))
          let wing=new T.Mesh(geom,gullMat);wing.sign=side;wings.push(wing);bird.add(wing)
       }
       const body=new T.Mesh(new T.SphereGeometry(.11,7,5),gullMat);body.scale.set(.75,.73,2.23)
       bird.add(body);this.flock.push({bird,wings});this.fx.add(bird)
    }
 }
 effectsFrame(t){
   this.fx.visible=this.fraction>=.96&&!this.gray&&this.mode!=='solver'
   if(!this.fx.visible)return
   let n=this.u.night.value,d=this.u.sunset.value
   this.beam.visible=!!(n||d)
   this.beam.rotation.y=t*.357+.8
   for(let shaft of this.beams)shaft.material.uniforms.alphaV.value=.19*n+.044*d
   for(let g of this.flares){
      g.visible=!!(n||d||g.isBeacon)
      if(!g.visible)continue
      g.quaternion.copy(this.camera.quaternion)
      g.material.uniforms.alphaV.value=g.isBeacon?.22+.62*n+.19*d:.34*n+.119*d

   }
   let size=this.data.small?.52:1
   for(let j=0;j<this.flock.length;j++){
     const {bird,wings}=this.flock[j],a=t*.118+j*.078+1.033,r=(31.5+1.9*Math.cos(j*2.73))*size
     bird.visible=!n;bird.position.set(r*Math.sin(a),size*(7.3+j*.645+Math.cos(a*3.45)),r*.76*Math.cos(a))
     bird.rotation.set(.083*Math.sin(t*2.1+j*.775),a+Math.PI/2,-.16,'YXZ')
     bird.scale.setScalar(.68*size)
     for(let wing of wings)wing.rotation.z=wing.sign*(.219*Math.sin(t*4.56+j*1.84)+.039)
   }
 }

 async exportGLB(){
    const g=new T.Group(),mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.92,side:T.DoubleSide})
    g.name='Lighthouse_Bay_'+this.data.seed
    const land=new T.Mesh(this.land.geometry.clone(),mat)
    land.geometry.setDrawRange(0,Infinity);land.name='Coast';g.add(land)
    for(let b of this.batches)for(let item of b.items){
       const o=new T.Mesh(b.geometry,mat);o.name=item.name+'_'+item.cell
       o.applyMatrix4(pose(item,1,0));g.add(o)
    }
    let ocean=new T.Mesh(new T.PlaneGeometry(180,180),new T.MeshStandardMaterial({color:0x32a4c1,roughness:.31}))
    ocean.name='Ocean_preview';ocean.rotation.x=-Math.PI/2;g.add(ocean)
    g.updateMatrixWorld(true)
    const binary=await new GLTFExporter().parseAsync(g,{binary:true,trs:true,onlyVisible:true})
    land.geometry.dispose();mat.dispose();ocean.geometry.dispose();ocean.material.dispose();return binary
 }
}
