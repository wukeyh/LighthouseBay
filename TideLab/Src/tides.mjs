import * as T from 'three'
import {noiseGLSL,seaVS} from './paint.mjs'
// Render the moving, visible geometry across the water plane. The projected
// reflection is independent of camera orbit, aspect ratio and orthographic zoom.
export class Tide {
 constructor(view){
    this.view=view
    this.camera=new T.OrthographicCamera()
    this.rt=new T.WebGLRenderTarget(640,408,{depthBuffer:true,minFilter:T.LinearFilter,magFilter:T.LinearFilter})
    this.proj=new T.Matrix4()
    this.pulses=Array.from({length:5},()=>new T.Vector4(0,0,-100,0))
    this.i=0;this.last=-1;this.changed=true
    this.legacy=view.water.material
    this.paint=new T.ShaderMaterial({vertexShader:seaVS,fragmentShader:noiseGLSL+ocean,
       uniforms:{...view.u,mirror:{value:this.rt.texture},projectMirror:{value:this.proj},pulses:{value:this.pulses}}})
    this.switch(true)
 }
 switch(state){
    this.enabled=!!state
    this.view.water.material=state?this.paint:this.legacy
    this.changed=true
 }
 ripple(x,z,strength=1){
    this.pulses[this.i++%this.pulses.length].set(x,z,this.view.elapsed,strength)
    this.changed=true
 }
 reflect(t){
    if(!this.enabled)return
    const {camera:c,water,renderer:r,scene,u,ribbon,fx}=this.view
    c.updateMatrixWorld()
    const m=this.camera
    const w=Math.min(1152,Math.max(320,Math.round(this.view.w*.69))),h=Math.max(184,Math.round(w*this.view.h/this.view.w))
    if(this.rt.width!==w||this.rt.height!==h){this.rt.setSize(w,h);this.changed=true}
    if(!this.changed && t>=this.last&&t-this.last<.055 && !r.shadowMap.needsUpdate &&
      this.old?.equals(c.matrixWorld)&&m.projectionMatrix.equals(c.projectionMatrix))return
    this.changed=false;this.last=t;this.old=c.matrixWorld.clone()
    m.projectionMatrix.copy(c.projectionMatrix);m.projectionMatrixInverse.copy(c.projectionMatrixInverse)
    m.position.copy(c.position);m.position.y*=-1
    const d=c.getWorldDirection(new T.Vector3());d.y*=-1
    m.up.set(0,1,0).applyQuaternion(c.quaternion);m.up.y*=-1
    m.lookAt(d.add(m.position));m.updateMatrixWorld()
    this.proj.multiplyMatrices(m.projectionMatrix,m.matrixWorldInverse)
    const original=r.getRenderTarget(),alpha=r.getClearAlpha(),rv=ribbon.visible,fv=fx.visible
    water.visible=false;fx.visible=ribbon.visible=false
    u.mirrored.value=1
    try{
       r.setRenderTarget(this.rt);r.setClearAlpha(0);r.render(scene,m)
    }finally{
       r.setRenderTarget(original);r.setClearAlpha(alpha)
       u.mirrored.value=0;water.visible=true;ribbon.visible=rv;fx.visible=fv
    }
 }
}
const ocean=/*glsl*/`
varying vec3 wp;
uniform sampler2D occlusionMap,mirror;
uniform mat4 projectMirror;
uniform float sunset,night,clockSec,reveal;
uniform vec4 pulses[5];
float band(float x,float r,float blur){
 return 1.-smoothstep(r,r+max(fwidth(x)*.94,blur),abs(x));
}
float sat(float x){return clamp(x,0.,1.);}
float cells(vec2 p,float time){
 vec2 base=floor(p),local=fract(p);float a=4.,b=4.;
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
   vec2 m=vec2(float(i),float(j)),k=base+m;
   vec2 off=.5+.363*sin(vec2(valueHash(k),valueHash(k+83.13))*6.283+time);
   vec2 r=m+off-local;float v=dot(r,r);
   b=min(b,max(a,v));a=min(a,v);
 }
 return sqrt(b)-sqrt(a);
}
void main(){
 vec2 x=wp.xz;
 float t=clockSec;
 vec2 uv=x/192.+.5;
 vec4 field=texture2D(occlusionMap,uv);
 float dist=mix(12.,field.r*12.,(1.-smoothstep(.46,.499,max(abs(uv.x-.5),abs(uv.y-.5))))*smoothstep(.025,.34,reveal));
 vec2 rightAxis=normalize(vec2(viewMatrix[0].x,viewMatrix[2].x));
 vec2 downAxis=vec2(-rightAxis.y,rightAxis.x);
 vec2 p=vec2(dot(x,rightAxis),dot(x,downAxis));
 float curl=paintedNoise(.14*x+vec2(.038,-.052)*t);
 float bay=paintedNoise(x*.044+vec2(0.,-.026*t));
 float bend=paintedNoise(.235*x+vec2(.07*t,-.08*t));
 float longwave=sin(dot(x,vec2(.574,1.2))+.817*t+2.3*curl);
 float s=paintedNoise(x*vec2(.32,1.12)+vec2(.144,.589)*t+.8*curl);
 float g=paintedNoise(x*vec2(.73,2.03)+vec2(-.34,.72)*t+vec2(curl,bend)*1.623);
 float w=paintedNoise(p*vec2(.235,.96)+vec2(.11*t,.41*t)+.36*longwave);
 float detail=paintedNoise(p*vec2(.634,2.99)+vec2(-.27*t,.68*t)+1.27*vec2(curl,bend));
 float swell=(s-.5)*.56+(w-.5)*.62+.097*longwave+.24*(g-.5);
 float edge=max(0.,dist+.238*(bend-.5)+.124*(g-.47));
 float surf=0.,circle=0.;
 for(int j=0;j<5;j++){
    vec4 a=pulses[j];float age=t-a.z;
    if(age>=0.&&age<3.7){
      float radius=length(x-a.xy);
      float wake=radius-1.2-6.4*age+age*age*.61;
      float decay=a.w*(1.-smoothstep(.32,3.18,age))*(.56+.66*curl);
      surf+=cos(wake*3.58)*exp(-abs(wake)*.87)*decay;
      circle+=decay*(band(wake,.058,.105)+.53*band(wake+1.37,.029,.085))*(.52+.48*g);
    }
 }
 swell+=surf*.87;
 // A large calm blue field, broken into blue-green shelves near the rocks.
 float shallow=1.-smoothstep(.65,11.8,edge+(bay-.46)*3.33+(curl-.5)*1.53);
 float inner=1.-smoothstep(0.,5.6,edge+.86*(curl-.5));
 float sand=field.b;
 vec3 blue=mix(vec3(.006,.094,.293),vec3(.012,.292,.51),.18+.66*bay+.14*curl);
 vec3 c=mix(blue,vec3(.008,.534,.606),shallow);
 c=mix(c,vec3(.049,.715,.655),inner*.87);
 c=mix(c,vec3(.505,.879,.704),inner*inner*(.29+.69*sand));
 vec2 cr=x*.44+vec2(.031*t,-.042*t)+.35*vec2(curl+.52*g,bend+.46*s);
 float caustic=1.-smoothstep(.011,.075,cells(cr,t*.51));
 c+=vec3(.103,.175,.139)*caustic*(.13+.87*w)*smoothstep(.15,.91,shallow);
 c*=1.+.064*swell+.046*(bend-.5);
 // Bands of refracted sky, deliberately quiet away from the sun path.
 float glaze=smoothstep(.56,.695,w+.086*longwave+.061*g)*smoothstep(.22,.78,bay);
 c+=vec3(.007,.023,.037)*glaze+vec3(.017,.026,.033)*step(.708,detail)*smoothstep(.47,.88,w);
 float path=exp(-pow(abs(p.x+.198*p.y+20.+7.*(bay-.5))/7.4,2.));
 c=mix(c,c*vec3(.853,.466,.6)+vec3(.066,.039,.067)+vec3(.56,.169,.042)*path,sunset);
 c=mix(c,c*vec3(.068,.143,.222)+vec3(.002,.008,.027),night);
 // Warp a real second camera pass. Remove the clear colour at transparent edges.
 vec4 q=projectMirror*vec4(wp,1.);
 vec2 baseUV=q.xy/q.w*.5+.5;
 vec2 distortion=vec2(.0085*swell+.0037*(detail-.5),.014*swell+.005*(detail-.5));
 distortion*=.75+.88*smoothstep(.25,5.,edge);
 vec2 ru=baseUV+distortion;
 vec4 ref=texture2D(mirror,ru);
 float inside=smoothstep(.0,.016,min(min(ru.x,ru.y),min(1.-ru.x,1.-ru.y)));
 float nearReflection=.35+.29*(1.-smoothstep(.21,7.41,dist));
 float fr=1.-abs(viewMatrix[1].z);
 float rc=clamp(nearReflection+.106*fr+.085*night-.063*detail,.1,.78)*inside*ref.a;
 vec3 refl=ref.rgb*vec3(.68,.837,.935)+c*.102;
 c=mix(c,refl,rc);
 // Two broken advancing wave fronts. The inner line hugs the wet rock.
 float d=edge+.082*longwave+.084*(g-.4);
 float run=fract(t*.223+curl*.167+.144*bend);
 float line=2.61*(1.-run)*(1.-run)+.13;
 float white=band(d-line,.018+.042*bend,.043)*smoothstep(0.,.28,run)*(1.-smoothstep(.82,1.,run))*smoothstep(.225,.64,s+.11*curl);
 float lace=band(d-.16-.087*sin(t*1.47+4.2*curl),.022+.07*w,.054);
 float rim=1.-smoothstep(.035,.39+.2*s,d);
 float foam=max(white*.94,max(lace*(.53+.47*g),rim*.69*smoothstep(.19,.56,w+.14*detail)));
 float keel=1.-smoothstep(.035,.132,abs(field.a-.848-.054*sin(t*2.77+3.14*curl)+.061*(g-.5)));
 foam=max(foam,.66*keel*(1.-smoothstep(.921,.99,field.a))*smoothstep(.38,.74,s+.18*detail)*smoothstep(.91,1.,reveal));
 float stain=1.-smoothstep(.14,.78,d);
 c*=mix(1.,.81,stain*(1.-sand));
 c*=mix(1.,field.a,smoothstep(.86,.965,reveal));
 vec3 pearl=mix(vec3(.902,1.,.956),vec3(.99,.754,.51),sunset);
 pearl=mix(pearl,vec3(.111,.367,.527),night);
 c=mix(c,pearl,sat(foam+.85*circle));
 // Sparkles die off at a distance so that the stone and roofs remain legible.
 float lit=paintedNoise(p*vec2(.42,2.17)+vec2(.195*t,.73*t)+vec2(.09*swell,bend+curl));
 float streak=smoothstep(.845,.943,lit+.156*detail+.136*w-.155+.11*path);
 float blink=smoothstep(.893,.994,detail+.145*w+.143*path-.088)*smoothstep(.455,.89,lit);
 float glints=(.57*streak+.84*blink)*(.238+.636*path+.141*shallow);
 c+=glints*mix(vec3(.887,.981,.994),vec3(1.29,.721,.31),sunset)*mix(1.,.21,night);
 c+=vec3(.064,.096,.102)*max(0.,surf);
 gl_FragColor=vec4(max(vec3(.0005),c+paper(gl_FragCoord.xy)*.0038),1.);
 #include <colorspace_fragment>
}
`
