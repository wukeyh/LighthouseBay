"""Blender 5 background build for TideLab. Coordinates and pigments match BayKit."""
from pathlib import Path
import sys
here = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(here.parent / 'Src'))
import kit as k
from kit import (start,end,part,box,prism,beam,rod,cyl,blob,arch,at,tuft,
                 pi,tau,sin,cos,cream,white,ink,stone,dark,wood,light,teal,leaf,C)
original = set(k.assets)
k.out = here / 'Models'
k.out.mkdir(exist_ok=True)
k.rand.seed(4817)

# Each cap carries its own triangular ends. Only the entrance has a foundation,
# pots and a door. Opening locations on the other three walls stay configurable.
def dwelling(name,w,d,col,rotated,market=False):
    a,b=w/2,d/2
    start(name+'Foot','Ground floor','2x2','0 to 3.01 m')
    box(0,1.505,0,w,3.01,d,col)
    box(0,.19,0,w+.14,.38,d+.14,'d9c0a1',bevel=.055)
    for s in [-1,1]:
        for t in [-1,1]:
            for j in range(6):
                box(s*(a-.12),.174+j*.318,t*(b-.1),.348 if j%2 else .475,.304,.38 if j%2 else .294,C(stone),bevel=.034)
    part('Portal',w*.259 if market else 0,.006,b+.024)
    if market:
        part('Shades',-1.09,2.43,b+.12)
        part('BasketStand',-1.09,0,b+.85,s=.96)
        part('Barrel',-2.9,0,b+.37,s=.8)
    else:
        for s in [-1,1]:part('Window',s*w*.332,1.55,b,s=.84)
    part(name+'_blooms')
    end()
    start(name+'Storey','Upper floor','2x2','0 to 2.71 m')
    box(0,1.355,0,w,2.71,d,col)
    box(0,.061,0,w+.086,.122,d+.086,'f2d9b7',bevel=.04,cap='fff1d8')
    for s in [-1,1]:
        for t in [-1,1]:box(s*(a-.064),1.385,t*(b-.064),.15,2.65,.15,'f9e3c6',bevel=.018)
    end()
    start(name+'Cap','Roof','2x2','eave origin, including gables')
    part(name+'_roof')
    def ends(width,depth,h):
        tri=[(-width/2,0),(0,h),(width/2,0)]
        prism([(x,y,-depth/2) for x,y in tri],[(x,y,depth/2) for x,y in tri],col)
        for sign in [0,pi]:
            with at(a=sign):
                arch(0,.142,depth/2+.036,.39,.66,.09,ink,stone[0],.072)
                box(0,.31,depth/2+.055,.365,.045,.06,cream)
    if rotated:
        with at(a=pi/2):ends(d,w,d*.38)
    else:ends(w,d,w*.283)
    box(0,.01,0,w+.18,.14,d+.16,'e4bc91',bevel=.035)
    end()

dwelling('Villa',5.70,4.94,'fff2d6',False)
dwelling('Casa',6.08,4.87,'ffedcc',True)
dwelling('Cottage',5.65,4.54,'ffefd5',True)
dwelling('Market',6.41,4.70,'fff4df',False,True)

def iron(x0,x1,z,height=.84):
    for j in range(1+round((x1-x0)/.235)):
        x=x0+(x1-x0)*j/round((x1-x0)/.235)
        cyl(x,.045,z,.024,height,ink,5)
    for y in [.16,height+.03]:box((x0+x1)/2,y,z,x1-x0+.085,.063,.083,dark)
    box((x0+x1)/2,height+.09,z,x1-x0+.13,.07,.105,light,bevel=.022)

start('SillFlowers','Details','window','window centre')
box(0,-.665,.4,1.23,.243,.31,'c76241',bevel=.045)
box(0,-.567,.4,1.31,.07,.35,'ed9765',bevel=.03)
for i in range(5):tuft((i-2)*.253,-.491,.414,.215,k.pink if i%2 else k.blooms,3)
end()

start('SeaBalcony','Details','window','wall, floor level')
box(0,.036,.48,2.29,.159,1.12,'fff4db',bevel=.065)
for s in [-1,1]:
    beam((s*.82,-.39,0),(s*.82,-.023,.765),.105,.133,wood)
    for j in range(4):cyl(1.08*s,.084,.21*j+.067,.026,.805,ink,5)
    box(1.08*s,.921,.476,.074,.081,.945,light)
iron(-1.08,1.08,.957)
for j in range(5):tuft(-.96+.133*j,.834,1.016,.206,k.pink,3)
end()

start('UpperDoor','Details','landing','bridge and terrace entrance')
arch(0,.04,.117,1.18,2.18,.148,dark,'f0ce9f',.118)
for s in [-1,1]:
    box(s*.27,.956,.145,.51,1.676,.065,'217d99')
    box(s*.27,1.255,.194,.416,.934,.037,dark)
    for h in [.767,1.251,1.74]:box(s*.27,h,.222,.468,.042,.042,cream)
    blob(s*.101,.695,.238,.046,.047,.04,k.gold,5,0)
box(0,.043,.137,1.46,.086,.352,'f3dcbd')
end()

# 5.8 m frontage. The enclosed floor above recedes by 1.78 m.
start('SkyGarden','Terrace','5.80 x 1.78 m','front edge, deck level')
box(0,.031,-.85,5.995,.18,1.96,'ffedcd',bevel=.065)
for j in range(12):
    box(-2.695+.49*j,.14,-.815,.477,.054,1.73,C(stone),bevel=.034)
iron(-2.89,2.89,.037,.99)
for s in [-1,1]:
    with at(2.888*s,0,-.855,pi/2):iron(-.88,.88,0,.99)
    part('Urn',s*2.45,.164,-.437,s=1.02)
    for j in range(5):tuft(s*(2.8-.19*j),.884,.10,.286,k.pink,3)
part('Bench',1.449,.17,-1.129,s=.72)
cyl(-1.625,.17,-.89,.041,1.76,wood,8)
for i in range(12):
    a=tau*i/12;b=tau*(i+1)/12
    k.face([(-1.625,2.148,-.89),(-1.625+.877*sin(a),1.824,-.89+.877*cos(a)),
            (-1.625+.877*sin(b),1.824,-.89+.877*cos(b))],white if i%2 else teal)
blob(-1.625,2.172,-.89,.063,.076,.063,wood,6,0)
cyl(-1.625,.68,-.89,.434,.075,'fef1d5',12)
end()

start('SkyWalk','Passage','1.44 x 4 m','scale local Z to wall distance / 4')
box(0,-.122,0,1.47,.182,4,'a55e37')
for j in range(22):box(0,-.024,-2+(j+.5)*4/22,1.55,.063,.177,C(['e9a464','db9151','e0a06d']),bevel=.012)
for s in [-1,1]:
    box(.66*s,-.233,0,.171,.177,4,wood)
    for h in [.277,.817]:box(.68*s,h,0,.096,.101,4,light)
    for j in range(7):
        z=-1.94+3.88*j/6
        cyl(.68*s,0,z,.058,.933,wood,7)
        cyl(.68*s,.896,z,.074,.07,'ffdd93',7)
        if j<6:beam((.68*s,.3,z),(.68*s,.80,z+.642),.048,.061,'976147')
    box(.757*s,.728,0,.22,.181,1.52,'ba5e40',bevel=.028)
    for j in range(8):tuft(.772*s,.808,(j-3.5)*.188,.183,k.pink if j%3 else k.blooms,3)
end()

start('StallDeck','Terrace','3 x .81 m','extension for raised market')
box(0,-.076,0,3.04,.15,.895,'efce9e',bevel=.042)
for x in [-1.38,0,1.38]:
    beam((x,-.91,-.505),(x,-.151,.295),.135,.175,wood)
    box(x,-.172,0,.139,.177,.865,light)
end()

# A 2 m retaining wall with a walkable perimeter. Stairs fill the front recess.
start('StonePlinth','Terrace','5.85 x 4.78 m','2 m rise')
box(0,.947,0,5.76,1.946,4.67,'bc9e81',bevel=.124)
for x,z,turn,w in [(0,2.34,0,5.79),(0,-2.34,pi,5.79),(2.87,0,pi/2,4.66),(-2.87,0,-pi/2,4.66)]:
    with at(x,0,z,turn):
        for j in range(4):
            count=6+(j%2)
            for m in range(count):box(w*((m+.5)/count-.5),.242+.477*j,0,w/count-.03,.449,.159,C(stone),bevel=.043)
box(0,1.943,0,5.994,.127,4.94,'eedbbb',bevel=.067)
end()
start('QuayStair','Passage','1.7 x 1.9 m','low at +Z, 2 m rise')
for i in range(10):
    z=.85-.19*i;y=(i+1)*.2
    box(0,y/2,z,1.57,y,.202,C(stone),bevel=.017)
    box(0,y-.007,z+.023,1.661,.044,.23,cream,bevel=.014)
    for s in [-1,1]:box(.876*s,y/2+.074,z,.138,y+.152,.198,C(stone))
for s in [-1,1]:
    for i in [0,4,9]:cyl(s*.876,.33+i*.2,.85-i*.19,.039,.722,dark,6)
    beam((s*.876,1.03,.874),(s*.876,2.87,-.884),.087,.084,light)
end()

# The base file stays byte-for-byte separate from this supplementary library.
for name in original:del k.assets[name]
k.makeCatalog('StackKit','stack-catalog.json')
