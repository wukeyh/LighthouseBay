import * as T from 'three'
export const noiseGLSL = /* glsl */ `
float valueHash(vec2 p) {
  vec3 v = fract(vec3(p.xyx) * vec3(.1031,.1030,.0973));
  v += dot(v, v.yzx + 33.33);
  return fract((v.x+v.y)*v.z);
}
float paintedNoise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(valueHash(i),valueHash(i+vec2(1,0)),f.x),mix(valueHash(i+vec2(0,1)),valueHash(i+vec2(1,1)),f.x),f.y);
}
float paper(vec2 p){return valueHash(floor(p))-0.5;}
`
export function lightCycle(){
 return {mirrored:{value:0},reveal:{value:1},clockSec:{value:0},sunset:{value:0},night:{value:0},sunVec:{value:new T.Vector3(-.57,.84,.34).normalize()},occlusionMap:{value:null},clouds:{value:1}}
}
export function groundField(shape){
 // Per-shoreline distance and soft contact pigments. A tiny world-space atlas,
 // calculated from real coast vertices, is shared by land and water.
 let w=1024,bytes=new Uint8Array(w*w*4)
 for(let i=0;i<bytes.length;i+=4){bytes[i]=bytes[i+1]=255;bytes[i+3]=255}
 function dab(x,z,r,fn){
    const scale=w/192,cx=(x+96)*scale,cz=(z+96)*scale,d=r*scale
    for(let j=Math.max(0,Math.floor(cz-d));j<=Math.min(w-1,cz+d);j++){
     for(let i=Math.max(0,Math.floor(cx-d));i<=Math.min(w-1,cx+d);i++){
       let len=Math.hypot(i+.5-cx,j+.5-cz)/scale
       if(len<=r)fn(4*(i+j*w),len)
     }
    }
 }
 for(let [x,z,r,sand] of shape.reefs){
    dab(x,z,12,(i,dist)=>{
      let v=Math.max(0,dist-(sand>0?.23:r*.44)),v8=Math.min(255,Math.round(v*21.25))
      if(v8<bytes[i]){bytes[i]=v8;bytes[i+2]=Math.round(sand*255)}
    })
 }
 for(let obj of shape.items)if(['Boat','Pier','PierCap'].includes(obj.name)){
    let isBoat=obj.name==='Boat',len=isBoat?3.45:2,radius=isBoat?1.62:1.85
    for(let offset=-len;offset<=len;offset+=.31){
      let v=offset*obj.scale,sx=obj.x+v*Math.sin(obj.yaw)+.37,sz=obj.z+v*Math.cos(obj.yaw)-.21
      let r=(isBoat?(.97-.44*(offset/len)**2):1)*radius*obj.scale
      dab(sx,sz,r*1.34,(i,d)=>{bytes[i+3]=Math.min(bytes[i+3],Math.round(255*(.44+.56*Math.min(1,(d/r)**3.1))))})
    }
 }
 for(let [x,z,y,r] of shape.shade){
    dab(x,z,r*1.56,(i,d)=>{bytes[i+1]=Math.min(bytes[i+1],Math.floor(255*(.64+.36*Math.min(1,(d/(r*1.56))**1.08))))})
 }
 const t=new T.DataTexture(bytes,w,w,T.RGBAFormat)
 t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true;return t
}
const decl='uniform float clockSec,sunset,night,clouds,mirrored;uniform vec3 sunVec;uniform sampler2D occlusionMap;varying vec3 vPaintV;'
const painter = /* glsl */ `
vec3 N=inverseTransformDirection(normal,viewMatrix);
vec3 baseCol=diffuseColor.rgb;
vec3 world=vPaintV;
if(mirrored>.5 && world.y<.015)discard;
float leafMask=step(baseCol.r*1.07,baseCol.g)*step(baseCol.b*1.2,baseCol.g);
vec2 brush=world.xz+vec2(world.y*.63,world.y*.77);
float n1=paintedNoise(brush*1.75);
float dab=paintedNoise(brush*vec2(5.,8.));
float speckle=paintedNoise(brush*16.);
float fresnel=1.0-abs(normal.z);
float lam=dot(N,sunVec)+.139*(n1-.42)+leafMask*.13*(dab-.5);
float cloud=paintedNoise(world.xz*.045+vec2(clockSec*.017,clockSec*.007));
float lightSide=smoothstep(-.09,.24,lam)*.38+.62*max(lam,0.);
float sh=getShadowMask();
float key=clamp(lightSide*(.1+.9*sh),0.,1.);
float ambient=clamp(.74+.26*N.y,0.,1.);
vec3 shadeCol=mix(vec3(.325,.421,.693),vec3(.485,.418,.625),sunset);
vec3 sunCol=mix(vec3(1.226,1.14,.908),vec3(1.41,.757,.353),sunset);
vec3 col=baseCol*mix(shadeCol*(.82+.23*ambient),sunCol,clamp(key*1.105,0.,1.));
col+=vec3(.024,.038,.079)*(1.-key)*(.56+.44*ambient);
col+=baseCol*vec3(.082,.083,.037)*smoothstep(.55,.72,lam)*sh;
col*=1.-.119*clouds*smoothstep(.22,.64,cloud);
float textureBrush=.069*(dab-.51)+.076*(n1-.5)+.035*(speckle-.5);
col*=1.+textureBrush+leafMask*(.081*step(.633,dab)+.117*step(.76,speckle));
float oc=texture2D(occlusionMap,world.xz/192.+.5).g;
col*=mix(1.,oc,clamp(.38+N.y*.87,0.,1.));
float edge=smoothstep(.65,.98,fresnel)*smoothstep(.05,.7,lam)*sh;
col+=vec3(.123,.098,.064)*edge;
float glass=1.-step(.003,min(distance(baseCol,vec3(1.,.7835,.2874)),distance(baseCol,vec3(1.,.7605,.3278))));
float windowMask=1.-step(.002,distance(baseCol,vec3(.0086,.0513,.1195)));
vec3 nightcol=col*vec3(.107,.193,.441)+vec3(.025,.042,.097)*ambient*.47;
col=mix(col,nightcol,night);
col=mix(col,vec3(1.58,.813,.196),glass*(.22+.78*night+.56*sunset));
col=mix(col,vec3(1.57,.64,.114),windowMask*(.93*night+.43*sunset));
vec3 outgoingLight=max(vec3(.002),col+paper(gl_FragCoord.xy)*.009);
`
export function material(U){
 let mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true})
 mat.shadowSide=T.DoubleSide
 mat.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,U)
  shader.vertexShader=decl+'\n'+shader.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\n vPaintV=vec3(dot(mvPosition.xyz,viewMatrix[0].xyz),dot(mvPosition.xyz,viewMatrix[1].xyz),dot(mvPosition.xyz,viewMatrix[2].xyz))+cameraPosition;')
  shader.fragmentShader=decl+'\n'+noiseGLSL+'\n'+shader.fragmentShader.replace('#include <shadowmap_pars_fragment>','#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>').replace(/vec3 outgoingLight = reflectedLight\.directDiffuse[^;]*;/,painter)
 }
 return mat
}
export const seaVS=/* glsl */ `
varying vec3 wp;
void main(){wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}
`
const seaFS=/* glsl */ `
varying vec3 wp;
uniform sampler2D occlusionMap;
uniform float clockSec,sunset,night,clouds,reveal;
vec2 cellLine(vec2 p,float t){
  vec2 ip=floor(p),fp=fract(p);vec2 d=vec2(9.);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
      vec2 id=vec2(float(x),float(y));
      vec2 cell=.5+.339*sin(t+6.283*vec2(valueHash(ip+id),valueHash(ip+id+19.66)));
      float r=length(id+cell-fp);
      d=r<d.x?vec2(r,d.x):vec2(d.x,min(r,d.y));
  }
  return d;
}
void main(){
 vec2 world=wp.xz;
 float t=clockSec;
 vec2 fieldUV=world/192.+.5;
 vec3 field=texture2D(occlusionMap,fieldUV).rgb;
 float outEdge=smoothstep(.43,.492,max(abs(fieldUV.x-.5),abs(fieldUV.y-.5)));
 float d=mix(12.*field.r,12.,max(outEdge,1.-smoothstep(.04,.361,reveal)));
 float br=field.b;
 float wide=paintedNoise(world*.111+vec2(t*.025,-.028*t));
 float wave=paintedNoise(world*vec2(.27,1.13)+vec2(.13*t,.32*t+wide));
 float grain=paintedNoise(world*vec2(.84,2.3)+vec2(-.24*t,.41*t)+wide*2.32);
 float foamDist=max(.0,d+.34*(wide-.5)+.36*(wave-.48)+.14*(grain-.5));
 float lagoon=exp(-pow(length((world-vec2(-7,18))*vec2(.067,.085)),2.3));
 float shallow=max(1.-smoothstep(0.,8.6+2.6*(wide-.5),foamDist),.88*lagoon);
 vec3 deep=mix(vec3(.008,.112,.274),vec3(.015,.272,.499),smoothstep(.05,.95,wide));
 vec3 col=mix(deep,vec3(.018,.527,.681),shallow);
 col=mix(col,vec3(.03,.631,.609),clamp(shallow*shallow+.48*lagoon,.0,1.));
 col=mix(col,vec3(.394,.837,.694),clamp((.35+.65*br+.45*lagoon)*(1.-smoothstep(0.,2.75,foamDist)),0.,1.));
 float sunpath=exp(-pow((abs(world.x+.235*world.y+21.))/10.7,2.0));
 vec2 vr=cellLine(world*.553+vec2(.28*wave,wide*.49),t*.64);
 float caustics=1.-smoothstep(.014,.073,vr.y-vr.x);
 col+=vec3(.066,.101,.072)*caustics*shallow*(.32+.68*grain);
 col+=(.071*(wave-.5)+.047*(grain-.54))*vec3(.367,.794,.975);
 col+=vec3(.019,.041,.049)*step(.721,grain)*smoothstep(.34,.862,wave);
 float crest=1.-smoothstep(.025,.116,abs(foamDist-(.25+.206*sin(t*1.28+2.2*wide))));
 float second=(1.-smoothstep(.03,.103,abs(foamDist-.915-.65*grain-.154*sin(t*.94+wide*5.2))))*smoothstep(.53,.713,wave);
 float foam=max(crest,second)+.54*(1.-smoothstep(.01,.386,foamDist))*smoothstep(.23,.63,grain);
 float sparkle=paintedNoise(world*vec2(1.22,4.75)+vec2(.164*t,.774*t+wide*1.9));
 float sparkleA=smoothstep(.78,.857,sparkle+wave*.14+sunpath*.147-.217);
 float glint=smoothstep(.889,.963,sparkle+.074*grain+.105*sunpath)*smoothstep(.47,.88,wave);
 col=mix(col,col*vec3(.71,.495,.705)+vec3(.036,.041,.067)+sunpath*vec3(.32,.096,.037),sunset);
 col=mix(col,col*vec3(.111,.143,.249)+vec3(.001,.011,.031),night);
 col=mix(col,vec3(.823,1.,.978)*mix(1.,.242,night),clamp(foam,0.,1.));
 col+=(.196*sparkleA+glint)*mix(vec3(.94,1.,1.),vec3(1.3,.684,.33),sunset)*mix(1.,.25,night);
 col*=mix(1.,texture2D(occlusionMap,fieldUV).a,smoothstep(.887,.964,reveal));
 gl_FragColor=vec4(max(vec3(0.),col+paper(gl_FragCoord.xy)*.009),1.);
 #include <colorspace_fragment>
}
`
export function sea(U){
 const water=new T.Mesh(new T.PlaneGeometry(850,850),new T.ShaderMaterial({uniforms:U,vertexShader:seaVS,fragmentShader:noiseGLSL+seaFS}))
 water.rotation.x=-Math.PI/2;water.name='海面';return water
}
