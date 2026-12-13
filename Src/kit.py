"""Blender background script. Axis convention of the builders: X east, Y up, Z south.
All sizes are metres. No add-ons or external textures are required.
blender -b --factory-startup --python Src/kit.py
"""
import bpy, math, os, sys, random, json, time
from pathlib import Path
from math import sin,cos,pi,tau,sqrt
from mathutils import Vector as V
from functools import lru_cache
from contextlib import contextmanager
base=Path(__file__).resolve().parents[1]
out=base/'Models';out.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
rand=random.Random(126);U=rand.uniform;C=rand.choice
def vec(p):return V(p)
def rot(p,a):
    x,y,z=p
    return V((cos(a)*x+sin(a)*z,y,cos(a)*z-sin(a)*x))
def polar(r,y,a):return V((r*sin(a),y,r*cos(a)))
def srgb(h):
    s=h.lstrip('#')
    return tuple(int(s[i:i+2],16)/255 for i in (0,2,4))
@lru_cache(None)
def color(h):
    if type(h)==str:return srgb(h)
    return h
def tint(h,s):
    return tuple(min(1,c*s) for c in color(h))
def blend(a,b,f):return tuple(x*(1-f)+y*f for x,y in zip(color(a),color(b)))
def tobl(v):return (v[0],-v[2],v[1])
OR=(0,0,0);UP=V((0,1,0))
pos=V(OR);angle=0
@contextmanager
def at(x=0,y=0,z=0,a=0):
    global pos,angle
    op,oa=pos,angle
    pos=pos+rot((x,y,z),angle);angle+=a
    yield
    pos,angle=op,oa
assets={};catalog=[]
def start(name,family='Prop',extent='',sockets=''):
    global buf
    buf=[[],[],[],name,family,extent,sockets]
def face(v,col,center=None):
    v=[V(p) for p in v]
    if center is not None and (v[1]-v[0]).cross(v[2]-v[0]).dot(v[0]-V(center))<0:v.reverse()
    i=len(buf[0]);buf[0].extend([rot(p,angle)+pos for p in v])
    buf[1].append(tuple(range(i,i+len(v))));buf[2].append(color(col))
def part(name,x=0,y=0,z=0,a=0,s=1):
    v,f,c,*_=assets[name];idx=len(buf[0]);o=pos+rot((x,y,z),angle)
    buf[0].extend(o+rot(p*s,angle+a) for p in v)
    buf[1].extend([tuple(idx+i for i in t) for t in f]);buf[2].extend(c)
def end():
    assets[buf[3]]=buf
def prism(lo,hi,col,cap=None,jitter=0):
    n=len(lo)
    mid=sum([V(p) for p in lo+hi],V(OR))/(2*n)
    for i in range(n):
        j=(i+1)%n
        face([lo[i],lo[j],hi[j],hi[i]],tint(col,U(1-jitter,1+jitter)) if jitter else col,mid)
    face(lo,col,mid);face(hi,cap or col,mid)
def box(x,y,z,w,h,d,c,a=0,bevel=0,cap=None):
    u=w*.5;v=d*.5;e=min(bevel,u*.85,v*.85)
    pt=[(-u,-v),(u,-v),(u,v),(-u,v)] if not e else [(-u+e,-v),(u-e,-v),(u,-v+e),(u,v-e),(u-e,v),(-u+e,v),(-u,v-e),(-u,-v+e)]
    b=V((x,y,z));pts=[rot((xx,0,zz),a)+b for xx,zz in pt]
    prism([p-UP*h*.5 for p in pts],[p+UP*h*.5 for p in pts],c,cap)
def beam(p,q,w,h,c):
    p=V(p);q=V(q);d=(q-p).normalized();right=d.cross(UP)
    if right.length<.01:right=d.cross(V((0,0,1)))
    right.normalize();rise=right.cross(d).normalized()*(h*.5);right*=w*.5
    v=[right+rise,right-rise,-right-rise,-right+rise];prism([p+s for s in v],[q+s for s in v],c)
def rod(p,q,r,c,n=8,top=None,jitter=0):
    p=V(p);q=V(q);d=(q-p).normalized();x=d.cross(UP)
    if x.length<.01:x=d.cross(V((0,0,1)))
    x.normalize();z=d.cross(x);top=top if top!=None else r
    v=[x*cos(i*tau/n)+z*sin(i*tau/n) for i in range(n)]
    prism([p+s*r for s in v],[q+s*top for s in v],c,None,jitter)
def cyl(x,y,z,r,h,c,n=12,top=None,jitter=0):
    rod((x,y,z),(x,y+h,z),r,c,n,top,jitter)
def hoop(x,y,z,r,t,c,n=16):
    for i in range(n):
        a=tau*i/n;b=tau*(i+1)/n
        rod(V((x,y,z))+polar(r,0,a),V((x,y,z))+polar(r,0,b),t,c,5)
def tube(points,r,c,n=7):
    for a,b in zip(points,points[1:]):rod(a,b,r,c,n)
def blob(x,y,z,w,h,d,c,n=7,j=0.16,leaf=False):
    o=V((x,y,z))
    pts=[]
    for v,sz in [(-.48,.83),(.34,.94)]:
        pts.append([V((x+w*sz*sin((i+(v>0)*.43)*tau/n)*U(1-j,1+j), y+h*(v+U(-j,j)),z+d*sz*cos((i+(v>0)*.43)*tau/n)*U(1-j,1+j))) for i in range(n)])
    a,b=pts;p=o+V((-.08*w,-h,.06*d));q=o+V((w*.14,h,-d*.12))
    for i in range(n):
        k=(i+1)%n
        face([p,a[k],a[i]],tint(c,U(.72,.86) if leaf else U(.9,1.04)),o)
        face([a[i],a[k],b[i]],tint(c,U(.87,1.02)),o)
        face([b[i],a[k],b[k]],tint(c,U(.93,1.08)),o)
        face([b[i],b[k],q],tint(c,U(1.08,1.2) if leaf else U(1,1.08)),o)
def arch(x,y,z,w,h,depth,c,rim=None,trim=.14,n=10):
    r=w*.5;spring=y+h-r
    def pt(i,R=r):return (x+R*cos(pi*i/n),spring+R*sin(pi*i/n))
    outline=[(x+r,y)]+[pt(i) for i in range(n+1)]+[(x-r,y)]
    prism([(u,v,z-depth) for u,v in outline],[(u,v,z) for u,v in outline],c)
    if rim:
        for i in range(n):
            part2=[pt(i),pt(i+1),pt(i+1,r+trim),pt(i,r+trim)]
            prism([(u,v,z-.05) for u,v in part2],[(u,v,z+.06) for u,v in part2],tint(rim,U(.92,1.06)))
        for s in [-1,1]:box(x+s*(r+trim/2),(spring+y)/2,z,trim,spring-y,.13,rim)
cream='fff1d5';white='fff9ef';gold='e9a94b';ink='273e52';dark='174061';blue='1e83b2';sky='48aed3';teal='228898'
tile='e66232';red='ce4325';oak='a1623c';wood='88503b';light='cd9052'
stone=['e5cfad','d9c3aa','ecd6b8','eedabc','e8ceb2'];slate=['b8b1ac','d3c6b1','cdc3bd','b7afaa','b8bbc2']
leaf=['5a993d','72aa3d','81b74c','367c4a','518f42','9abe45'];pink=['fd68a0','db4595','eb63c0','c43a9b','ffa6c5'];blooms=['fffdf2','ffd451','fff7ba']
def tuft(x,y,z,s=.3,pal=pink,ct=7):
    for i in range(ct):
        a=U(0,tau);r=U(.1,.94)*s
        p=V((x,y,z))+polar(r,U(0,.55*s),a)
        blob(*p,s*.5,s*.5,s*.48,C(leaf),5,.25,True)
        for j in range(2):
            p2=p+polar(s*.24,s*U(.32,.6),j*pi+a)
            blob(*p2,s*.19,s*.16,s*.19,C(pal),4,.14)
def makeProps():
    start('Urn')
    cyl(0,0,0,.21,.46,'cb6b40',10,.33,.055);cyl(0,.41,0,.36,.075,'f3a061',10);cyl(0,.485,0,.3,.015,wood,10)
    tuft(0,.53,0,.28,pink,6);end()
    start('Window','Architecture')
    box(0,0,.035,1.05,1.27,.11,'b09a81')
    box(0,0,.118,.92,1.14,.07,dark)
    for x in [-.4,0,.4]:box(x,0,.172,.045,1.16,.043,cream)
    for y in [-.56,.04,.56]:box(0,y,.169,.92,.042,.045,cream)
    for s in (-1,1):
        box(.72*s,0,.11,.42,1.22,.115,blue)
        for j in (-.12,0,.12):box(.72*s+j,0,.178,.098,1.14,.038,C([teal,blue,'258aa5']))
        for h in [-.42,.42]:box(.72*s,h,.204,.43,.056,.03,dark)
    box(0,-.675,.13,1.18,.12,.32,C(stone))
    box(0,.685,.09,1.17,.1,.24,cream);end()
    start('Portal','Architecture')
    arch(0,.055,.13,1.32,2.25,.2,'16405e','f3d7ae',.18,11)
    arch(0,.09,.161,1.18,2.12,.04,'176e98',None,n=11)
    for j in range(-3,4):
        u=j*.16;h=1.48+sqrt(.59**2-u**2)
        box(u,h/2+.1,.18,.142,h,.032,C(['1b7da4','2084a7','207fa1']))
    blob(.37,1.02,.247,.09,.09,.08,gold,7,0)
    box(0,.06,.27,1.83,.12,.61,'f4debc',bevel=.065);end()
    start('Shades','Architecture')
    for i in range(11):
        x=(i-5)*.269;c=white if i%2 else '248cc9'
        beam((x,.04,0),(x,-.5,1.35),.271,.065,c)
        box(x,-.571,1.353,.27,.17,.055,c)
        rod((x,-.635,1.333),(x,-.635,1.391),.134,c,10)
    for x in [-1.36,1.36]:rod((x,-1.08,0),(x,-.58,1.32),.044,wood,6)
    end()
    start('Barrel')
    cyl(0,0,0,.38,.54,'9a5f39',12,.47,.12);cyl(0,.54,0,.47,.54,'ad713e',12,.38,.11)
    for y,r in [(.12,.417),(.48,.482),(.93,.421)]:cyl(0,y,0,r,.058,'475158',12)
    cyl(0,1.07,0,.376,.035,'cf995e');end()
    start('Crate')
    box(0,.42,0,.88,.84,.88,'b87843',bevel=.04)
    for q in range(4):
        with at(a=q*pi/2):
            for x in [-.39,.39]:box(x,.43,.446,.08,.86,.047,'e5a561')
            for y in [.06,.796]:box(0,y,.45,.81,.08,.05,'e1a566')
            beam((-.31,.12,.46),(.31,.72,.46),.04,.092,'eab573')
    for x in [-.35,-.174,0,.174,.35]:box(x,.85,0,.161,.045,.86,light)
    end()
    start('Bench')
    for x in [-.78,.78]:
        box(x,.27,.18,.115,.54,.11,wood);box(x,.515,-.18,.115,1.03,.11,wood)
    for z in [-.16,0,.16]:box(0,.52,z,2.03,.085,.15,light)
    for y in [.78,.99]:box(0,y,-.14,2.04,.174,.075,light)
    end()
    start('Fence')
    for x in [-1.47,0,1.47]:
        box(x,.48,0,.15,.96,.15,wood,bevel=.03);box(x,.945,0,.175,.05,.175,light)
    for y in [.35,.75]:
        box(0,y,0,3,.117,.095,light)
    end()
    start('Lantern')
    cyl(0,0,0,.18,.24,ink,8,.13);cyl(0,.22,0,.073,1.94,ink,8,.045)
    cyl(0,2.12,0,.12,.18,ink,6,.25);cyl(0,2.3,0,.17,.46,'ffe29b',6,.25)
    for a in range(4):rod(polar(.18,2.28,pi*a/2),polar(.25,2.76,pi*a/2),.02,ink,4)
    cyl(0,2.76,0,.35,.32,ink,6,.035);end()
    start('BasketStand')
    box(0,.44,0,2.55,.88,.86,oak);box(0,.9,0,2.7,.146,1.02,light)
    for i in range(3):
        x=(i-1)*.82
        box(x,.99,0,.78,.16,.85,wood)
        for k in range(12):
            blob(x+U(-.28,.28),1.16+U(-.02,.08),U(-.28,.28),.127,.137,.125,C([['eb4945','e86235'],['ffdb51','ffaf24'],['7ca532','c0d439']][i]),5,.11)
        for z in [-.42,.42]:box(x,1.11,z,.8,.26,.055,light)
    end()
makeProps()


def makeRoof(w,d,h):
    # roof ridge is parallel to the depth axis; raised rolls and hand-coloured rows
    over=w*.5+.31;dz=d*.5+.37
    for sign in (-1,1):
        x=over*sign
        beam((0,h,0),(x,0,0),2*dz,.205,'bf4826')
        beam((x,.02,dz),(x,.02,-dz),.115,.177,wood)
        for front in (dz,-dz):
            beam((0,h-.02,front),(x,-.03,front),.125,.18,'d75d30')
        for i in range(7):
            u0=i/7;u1=(i+1)/7
            c=C(['ea6935','ec7235','ef7437','e96731','f37a39'])
            beam((x*u0,h*(1-u0)+.126,0),(x*u1,h*(1-u1)+.144,0),2*dz,.062,c)
        num=round(2*dz/.38)
        for i in range(num+1):
            z=-dz+2*dz*i/num
            rod((0,h+.167,z),(x,.152,z),.082,C(['f38444','ee7635','e6662e','f9914a','eb7036']),6)
    rod((0,h+.19,dz+.13),(0,h+.19,-dz-.13),.162,'f28240',10)
    for i in range(10):
        z=(i/10-.5)*2*dz;rod((0,h+.19,z),(0,h+.19,z+.04),.174,'d95a29',9)
    box(-w*.23,h-.05,-d*.21,.67,1.99,.7,'fff0d0',bevel=.06)
    box(-w*.23,h+.93,-d*.21,.86,.16,.91,'e39464')
    box(-w*.23,h+1.04,-d*.21,.6,.1,.64,stone[0])
    box(-w*.23,h+1.099,-d*.21,.39,.02,.42,'7a4c39')
def house(name,w,d,floors,style):
    h=floors*2.71+.3;rh=w*.283
    rotated=(style in (1,3))
    if rotated:rh=d*.38
    start(name+'_roof','Architecture')
    if rotated:
        with at(a=pi/2):makeRoof(d,w,rh)
    else:makeRoof(w,d,rh)
    end()
    start(name+'_walls','Architecture')
    wc=['fff2d6','ffedcc','fff4df','ffefd5'][style]
    half=d*.5
    # whole gabled plaster shell
    wall=[(-w/2,0),(w/2,0),(w/2,h),(0,h+rh),(-w/2,h)]
    if rotated:
        gable=[(-half,0),(half,0),(half,h),(0,h+rh),(-half,h)]
        prism([(-w*.5,y,z) for z,y in gable],[(w*.5,y,z) for z,y in gable],wc)
    else:prism([(x,y,-half) for x,y in wall],[(x,y,half) for x,y in wall],wc)
    box(0,.19,0,w+.14,.38,d+.14,'d9c0a1',bevel=.055)
    for s in [-1,1]:
        for t in [-1,1]:
            for j in range(6):
                box(s*(w*.5-.12),.174+j*.318,t*(half-.1),.348 if j%2 else .475,.304,.38 if j%2 else .294,C(stone),bevel=.034)
    if not rotated:arch(0,h+.12,half+.027,.38,.58,.088,ink,stone[0],.059)
    else:
        with at(w*.5,0,0,pi/2):arch(0,h+.154,.034,.4,.676,.09,ink,stone[0],.069)
    doorX=0 if style!=2 else w*.259
    part('Portal',doorX,.006,half+.024)
    if style==2:
        part('Shades',-1.09,2.43,half+.12)
        part('BasketStand',-1.09,0,half+.85,a=0,s=.96)
        part('Barrel',-2.9,0,half+.37,s=.8)
    else:
        for s in [-1,1]:
            part('Window',s*w*.332,1.55,half,0,min(.84,w*.157))
    for level in range(1,floors):
        for s in [-1,1]:part('Window',s*w*.248,1.55+2.71*level,half,0,1.078)
        if style==1:
            box(-1.45,3.325,half+.46,2.37,.173,1.19,cream,bevel=.05)
            for i in range(9):cyl(-2.59+.287*i,3.4,half+.99,.028,.69,ink,5)
            box(-1.45,4.09,half+.99,2.33,.066,.066,dark)
            for s in [-1,1]:box(-1.45+1.14*s,4.09,half+.51,.064,.062,1,ink)
    for f in range(floors):
        for side in [-1,1]:
            for j in [-1,1]:
                part('Window',side*w*.5,1.55+2.71*f,j*d*.245,side*pi/2,.86)
                part('Window',w*.241*j,1.53+2.71*f,-half,pi,.94)
    end()
    start(name+'_blooms','Architecture')
    for j in range(15):
        x=-w*.48+j*w*.96/14
        if style==1 and x<-.7:continue
        y=2.78+sin(j*.6)*.11
        s=U(.27,.42);tuft(x,y,half+.245,s,pink if style!=3 else blooms,4)
        for k in range(2):blob(x+U(-.156,.156),y+U(.02,.295),half+.49,.142,.128,.123,C(pink),5,.18)
    for j in range(10):
        x=(-1 if style in (0,2) else 1)*w*.477+.1*sin(j)
        tuft(x,2.58-j*.217,half+.19,.303,pink,3)
    part('Urn',w*.441,0,half+.435,s=1.09)
    if style!=2:part('Urn',-1.15,0,half+.46,s=.88)
    end()
    start(name,'Village','2x2','South entry')
    part(name+'_walls');part(name+'_roof',0,h,0);part(name+'_blooms');end()
house('Villa',5.7,4.94,2,0);house('Casa',6.08,4.87,2,1);house('Market',6.41,4.7,2,2);house('Cottage',5.65,4.54,1,3)
def lighthouse():
    start('LightTower','Landmark')
    cyl(0,0,0,2.48,.34,'d2bfa8',24,2.46)
    cyl(0,.34,0,2.37,8.96,'fff4da',32,1.53)
    for k in range(3):
        for i in range(16):
            a=(i+.5*(k%2))*tau/16
            with at(a=a):box(0,.48+k*.4,2.32-k*.044,.906,.384,.154,C(stone),bevel=.043)
    with at(0,.08,2.36):
        part('Portal',s=1.09)
        box(0,.035,.58,2.25,.169,.575,stone[2],bevel=.097)
    for y,r in [(3.72,2.04),(6.79,1.773)]:
        for a in [0,pi*.5,pi,pi*1.5]:
            with at(a=a):
                arch(0,y,r+.048,.633,1.27,.2,dark,'ffe4b0',.108)
                box(0,y+.48,r+.061,.57,.041,.041,cream)
                box(0,y-.055,r+.051,.96,.14,.24,'edcca0')
    for yy,r1,r2,h,c in [(8.83,1.62,1.74,.18,cream),(9.008,1.76,1.86,.17,'efc798'),(9.17,1.89,2.08,.33,'fff0d8'),(9.49,2.2,2.2,.23,ink),(9.72,2.15,2.15,.095,cream)]:
        cyl(0,yy,0,r1,h,c,32,r2)
    end()
    start('Beacon','Landmark')
    for i in range(20):
        a=i*tau/20
        p=polar(2.03,0,a);rod(p,p+UP*1.07,.043,ink,6)
    for y in [.13,.53,1.04]:hoop(0,y,0,2.035,.045,ink,20)
    cyl(0,0,0,1.33,.25,ink,20)
    cyl(0,.25,0,1.265,1.88,'ffe592',16)
    for i in range(12):
        p=polar(1.3,.21,i*tau/12)
        rod(p,p+UP*1.96,.056,ink,6)
    for y in [.41,1.28,2.094]:hoop(0,y,0,1.316,.039,'7f5846',16)
    cyl(0,2.08,0,1.52,.17,'842e29',28)
    cyl(0,2.24,0,1.64,.19,'ff7345',28,1.47)
    for i in range(6):
        a=i*pi/12;b=(i+1)*pi/12
        cyl(0,2.37+1.25*sin(a),0,1.46*cos(a),1.25*(sin(b)-sin(a)),C(['df3928','db3926','eb4a2c']),28,max(1.46*cos(b),.01))
    cyl(0,3.53,0,.16,.61,ink,10,.062);blob(0,3.9,0,.225,.24,.225,red,9,0);cyl(0,4.03,0,.039,.57,ink,6,.015)
    end()
    start('Lighthouse','Landmark','2x2','South entry');part('LightTower');part('Beacon',0,9.803,0);end()
lighthouse()


def forest():
    for name,tall in [('Aleppo',True),('Olive',False)]:
        start(name,'Botany')
        h=5.7 if tall else 3.64;r=2.96 if tall else 1.94
        b=[(0,0,0),(-.24,h*.32,.03),(.09,h*.62,-.02),(-.14,h*.78,.15)]
        for j in range(3):rod(b[j],b[j+1],.348-.062*j,'835139',8,.27-.061*j,.12)
        for j in range(8):
            a=tau*j/8+.15
            rod((0,.54,0),polar(.68,.01,a),.145,wood,6,.048)
            v=polar(.66*r,U(.65,.83)*h,a);p=polar(.32*r,h*.62,a)
            rod(b[1 if j%2 else 2],p,.145,wood,7,.103)
            rod(p,v,.105,oak,6,.064)
            for k in [0,1]:
                u=v+polar(.196*r,.067*h,a+(1 if k else -1))
                rod(v,u,.069,oak,6,.035)
                col=C(['328053','397943','458e40','559b36'])
                blob(*u,r*.39,.14*h,r*.37,col,7,.215,True)
                for l in range(3):
                    w=u+polar(.212*r,U(.038,.129)*h,l*2.1+a)
                    blob(*w,r*U(.16,.28),h*.079,r*U(.17,.29),C(leaf[0:3]+['91bf45','6aaa3e']),6,.29,True)
        blob(0,h*.95,0,r*.75,h*.18,r*.74,'6fa632',9,.17,True)
        for j in range(10):
            w=polar(U(.15,.6)*r,U(.98,1.11)*h,j*2.4)
            blob(*w,r*.3,h*.091,r*.29,C(leaf[:3]+['a8c535']),6,.26,True)
        for j in range(98):
            a=U(0,tau);dx=U(.15,1.04)*r
            center=polar(dx,h*(1.05-.193*(dx/r)**2)+U(-.054,.098)*h,a)
            col=C(['b6d847','83b83d','9fcc39','d3e774','62a544'])
            for k in range(2):
                v=polar(U(.09,.265),U(.038,.16),a+k);e=polar(.076,.015,a+k+pi*.5)
                face([center+v,center+e,center-v,center-e],col,center-UP)
        end()
    start('Cypress','Botany')
    cyl(0,0,0,.18,4.22,wood,8,.091)
    for i in range(6):
        a=i*2.39;r=(1-i/6)*.4+.47
        blob(.08*sin(a),1.62+.87*i,.12*cos(a),r,1.24-.041*i,r,C(['21684c','33824c','357947','458646']),8,.18,True)
        for j in range(4):
            x,y,z=polar(r*.61,1.71+i*.854,a+pi*.5*j)
            blob(x,y,z,r*.47,1.083-.051*i,r*.44,C(['448543','256946','478c3d','5b943e']),5,.226,True)
    end()
    start('Bush','Botany')
    for i in range(7):
        p=polar(U(.05,.58),U(.24,.6),i*2.39);blob(*p,.48,.52,.43,C(leaf),6,.2,True)
    end()
    start('Bougainvillea','Botany');tuft(0,.48,0,.69,pink,11)
    for j in range(8):tuft(U(-.8,.8),U(.08,.38),U(-.45,.45),.31,pink,3)
    end()
    for name,pal in [('Daisies',blooms),('Poppies',pink)]:
        start(name,'Botany')
        for i in range(23):
            x=U(-.78,.78);z=U(-.48,.48);h=U(.12,.39);c=C(leaf)
            for j in range(2):
                v=V((x,0,z));face([v+V((-.065,0,.025)),v+V((.068,0,-.025)),v+V((U(-.17,.17),h,U(-.156,.17)))],c)
            if i%2:blob(x,h*.93,z,.099,.068,.097,C(pal),4,.11)
        end()
    start('MeadowFlowers','Botany')
    for i in range(54):
        x=U(-1.84,1.84);z=U(-1.84,1.84);h=U(.018,.075)
        leafcolor=C(['d3e774','c6e16b','87ba4d','77ac48','bdd75e'])
        a=U(0,tau);size=U(.065,.164);q=V((x,h,z));d=polar(size,0,a);v=polar(size*.34,0,a+pi/2)
        face([q+d,q+v,q-d,q-v],leafcolor,q-UP)
        if U(0,1)<.084:blob(x,h+.043,z,.068,.054,.069,C(blooms),4,.03)
    end()
    for index in range(3):
        start('Rock'+str(index),'Geology')
        v=U(.65,1.08);blob(-.23,v*.346,0,1.04,v,.79,C(slate),7,.233)
        blob(.582,.201,-.212,.717,.59,.763,C(slate),6,.244)
        blob(.44,.11,.52,.419,.4,.39,C(slate),5,.28)
        end()
forest()
def ground():
    # top surfaces, centered at the walking plane
    start('Steps','Paths','1x1','South +0.00 > North +2.00')
    for i in range(10):
        z=1.8-.4*i;y=(i+1)*.2
        box(0,y/2+.005,z,2.075,y,.408,C(stone),bevel=.04)
        box(0,y+.011,z+.004,2.11,.053,.408,'f5e2c6',bevel=.014)
        for s in [-1,1]:
            box(s*1.135,y*.5,z,.226,y+.31,.406,C(stone),bevel=.019)
    end()
    start('Pier','Harbour','1x1','North/South')
    for s in [-1,1]:
        box(s*1.217,-.281,0,.26,.31,4,oak)
        for z in [-1.963]:
            cyl(1.437*s,-2.281,z,.182,2.98,'996032',10,None,.086)
            for y in [.35,.455,.58]:cyl(1.437*s,y,z,.199,.061,'ffd890',10)
            cyl(1.437*s,.7,z,.18,.025,light)
        tube([(s*1.44,.411,-2),(s*1.44,.234,-1),(s*1.44,.195,0),(s*1.44,.234,1),(s*1.44,.411,2)],.041,'f5c87e',6)
    for i in range(12):
        box(0,-.081,-2+(i+.5)/3,2.918+U(-.072,.06),.18,.321,C(['d29456','d69a62','dea466','e4b477','c78851']),bevel=.015)
    end()
    start('PierCap','Harbour')
    for s in [-1,1]:
        cyl(s*1.424,-2.23,0,.181,2.88,oak,10)
        for y in [.33,.45]:cyl(s*1.424,y,0,.189,.071,'ffdb9b')
    end()
    start('Quay','Geology')
    box(0,-.931,-.209,4,1.86,.532,'ac9a8a')
    for j in range(4):
        count=5
        for i in range(count):
            box(-2+(.5+i)*4/count,-.231-j*.464,-.098,4/count-.023,.426,.48,C(stone),bevel=.087)
    end()
    start('Parapet','Geology')
    for j in range(6):
        box(-2+(.5+j)*4/6,.188,0,.652,.361,.368,C(stone),bevel=.032)
    end()
    start('Cliff','Geology','4m','crest at Y 0')
    for i in range(5):
        x=-1.6+i*.8
        blob(x,-1.15,-.071,U(.59,.774),U(.872,1.11),U(.32,.778),C(slate),6,.222)
    end()
    for kind in ['Straight','Corner','Tee','Cross','Square','End']:
        start(kind,'Paths','1x1',kind)
        grid={'Straight':5,'Corner':3,'Tee':11,'Cross':15,'Square':15,'End':4}[kind]
        for iz in range(8):
            z=(iz-3.5)*.5
            for ix in range(8):
                x=(ix-3.5)*.5
                if kind!='Square' and not((abs(z)<1 and abs(x)<1) or
                    (abs(x)<1 and (grid & (1 if z<0 else 4))) or
                    (abs(z)<1 and (grid & (8 if x<0 else 2)))):continue
                box(x,.001,z,.501,.048,.501,C(['efdbbd','f9e2c5','f5dfbf','fae8cc','ecd2b4']),bevel=.034)
        end()
    start('Well','Village')
    cyl(0,.013,0,1.29,.397,stone[1],16)
    for i in range(16):
        p=polar(1.164,.404,i*tau/16);box(*p,.46,.133,.336,C(stone),a=i*tau/16,bevel=.051)
    cyl(0,.404,0,1.022,.054,'7f9b43',16)
    end()
ground()
def fishing():
    start('Boat','Harbour')
    shape=[(-.035,3.37),(-.65,2.675),(-1.09,1.68),(-1.245,.26),(-1.165,-1.7),(-.95,-2.72),(.96,-2.72),(1.165,-1.7),(1.245,.26),(1.09,1.68),(.65,2.675),(.035,3.37)]
    def rib(y,w):
        return [(x*w,y+.275*(max(0,z)/3.37)**3+.051*(min(0,z)/2.8)**4,z*w) for x,z in shape]
    for y0,y1,w1,w2,c in [(-.52,.067,.72,.872,'163754'),(.067,.512,.872,.962,white),(.512,.773,.962,1,'1673b0'),(.773,.9,1,1.003,white),(.9,.99,1.003,1.009,'1466a0')]:
        prism(rib(y0,w1),rib(y1,w2),c)
    face(rib(1.001,.89),light,(0,.4,0))
    box(0,1.64,-.59,1.702,1.352,1.758,cream,bevel=.099)
    box(0,2.345,-.59,1.972,.138,2.12,blue,bevel=.082)
    box(0,2.427,-.59,1.793,.075,1.96,white)
    for q in range(4):
        with at(0,1.927,-.59,q*pi/2):
            for s in [-1,1]:box(.381*s,0,.884,.627,.47,.058,dark)
    cyl(0,1.088,.76,.058,2.969,wood,7,.045)
    rod((-.647,3.69,.76),(.647,3.69,.76),.054,light,6)
    rod((0,3.77,.76),(0,1.298,3.26),.022,cream,4)
    rod((0,3.67,.76),(0,2.488,-1.46),.023,cream,4)
    face([(0,4.027,.76),(.824,3.909,.77),(0,3.75,.76)],red)
    part('Crate',-.28,1.046,1.64,.1,.767);part('Barrel',.32,1.016,-2.002,s=.62)
    for s in [-1,1]:
        blob(1.205*s,.627,.347,.151,.277,.159,gold,7,0)
        box(0,1.052,-2.432,1.782,.088,.287,wood)
    end()
fishing()


def groundExtras():
    for name,edges in [('Meadow',[]),('Ledge',[0]),('Headland',[0,1]),('Cove',[0,3]),('Coast',[0,1,2])]:
        start(name,'Terrain','1x1','support below')
        box(0,-1.075,0,4,1.85,4,'b2aca7')
        box(0,-.107,0,4,.214,4,'94bb50',cap='afd457')
        for j in edges:
            with at(a=j*pi/2):part('Cliff',0,0,1.98)
        end()
groundExtras()
def material():
    mat=bpy.data.materials.new('Bay • Vertex pigments')
    mat.use_nodes=True
    nt=mat.node_tree;pr=nt.nodes.get('Principled BSDF')
    pr.inputs['Roughness'].default_value=.88
    attr=nt.nodes.new('ShaderNodeVertexColor');attr.layer_name='Col'
    attr.location=(-340,240);nt.links.new(attr.outputs['Color'],pr.inputs['Base Color'])
    return mat
def hide_lines():
    for screen in bpy.data.screens:
        for a in screen.areas:
            if a.type=='VIEW_3D':
                space=a.spaces.active
                space.shading.type='SOLID';space.shading.color_type='VERTEX';space.shading.light='STUDIO'
                space.shading.show_cavity=True;space.shading.cavity_type='WORLD'
                space.overlay.show_overlays=False;space.region_3d.view_distance=89;space.clip_end=1000
def makeCatalog(stem='BayKit',index_file='catalog.json'):
    sc=bpy.context.scene;sc.name='Lighthouse Bay • Model library'
    mat=material()
    families={}
    for i, (ID,(v,f,cols,name,family,extent,ports)) in enumerate(assets.items()):
        if family not in families:
            layer=bpy.data.collections.new(family)
            sc.collection.children.link(layer);families[family]=layer
        mesh=bpy.data.meshes.new(ID)
        mesh.from_pydata(list(map(tobl,v)),[],f)
        mesh.update()
        # original faces are individually split to retain designed pigment variation
        layer=mesh.color_attributes.new(name='Col',type='BYTE_COLOR',domain='POINT')
        cc=[(0,0,0)]*len(v)
        for poly,t in zip(f,cols):
            for k in poly:cc[k]=t
        layer.data.foreach_set('color_srgb',[x for c in cc for x in (*c,1.)])
        mesh.color_attributes.active_color=layer
        mesh.materials.append(mat)
        ob=bpy.data.objects.new(ID,mesh)
        families[family].objects.link(ob)
        ob.location=((i%8-3.5)*11,(3.5-i//8)*12,0)
        ob['family']=family;ob['footprint']=extent;ob['socket']=ports;ob['unit']='metre'
        ob.asset_mark();ob.asset_data.description=family+' / '+ID+' / Lighthouse Bay'
        catalog.append(dict(name=ID,group=family,footprint=extent,connections=ports,
            triangles=sum(len(t)-2 for t in f),bounds=[[round(min(u[i] for u in v),3),round(max(u[i] for u in v),3)] for i in range(3)]))
    hide_lines()
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/(stem+'.blend')),compress=True)
    opts=dict(filepath=str(out/(stem+'.glb')),export_format='GLB',export_yup=True,export_materials='EXPORT',export_extras=True,export_normals=True,export_vertex_color='ACTIVE',export_apply=True)
    bpy.ops.export_scene.gltf(**opts)
    (out/index_file).write_text(json.dumps(catalog,ensure_ascii=False,indent=2),encoding='utf8')
    print('KIT READY',len(assets),'meshes;',sum(a["triangles"] for a in catalog),'triangles')
if __name__=='__main__':makeCatalog()
