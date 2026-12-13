"""Build the editable stage from the exact same solved columns as the browser.
node Src/bake.mjs
blender -b --factory-startup --python-exit-code 1 --python Src/assemble.py
"""
import bpy, math, json, sys, random, os
from mathutils import Vector as V
from pathlib import Path
home=Path(__file__).resolve().parents[1]
models=home/'Models'
def co(v):return V((v[0],-v[2],v[1]))
def rgb(c):return (((c>>16)&255)/255,((c>>8)&255)/255,(c&255)/255,1)
def aim(ob,tgt):ob.rotation_euler=(tgt-ob.location).to_track_quat('-Z','Y').to_euler()
def watermat():
    m=bpy.data.materials.new('Sea • Blender preview')
    m.use_nodes=True;nt=m.node_tree;sh=nt.nodes.get('Principled BSDF')
    tex=nt.nodes.new('ShaderNodeTexNoise');tex.inputs['Scale'].default_value=24.0;tex.inputs['Detail'].default_value=4.75;tex.inputs['Roughness'].default_value=.58
    ramp=nt.nodes.new('ShaderNodeValToRGB');r=ramp.color_ramp;r.elements[0].position=.28;r.elements[0].color=(.008,.137,.245,1)
    r.elements[1].position=.69;r.elements[1].color=(.022,.491,.58,1);r.elements.new(.84).color=(.36,.77,.81,1)
    nt.links.new(tex.outputs['Fac'],ramp.inputs[0]);nt.links.new(ramp.outputs['Color'],sh.inputs['Base Color'])
    bump=nt.nodes.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.19;bump.inputs['Distance'].default_value=.106
    nt.links.new(tex.outputs['Fac'],bump.inputs['Height']);nt.links.new(bump.outputs['Normal'],sh.inputs['Normal'])
    sh.inputs['Roughness'].default_value=.271;tex.location=(-820,160);ramp.location=(-505,306);bump.location=(-422,-188)
    return m
def export(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    s=bpy.context.scene
    data=json.loads((home/'Tests'/'work'/(name+'.json')).read_text(encoding='utf8'))
    small=data['small'];n=data['n'];s.name='Lighthouse Bay • '+name
    s.unit_settings.system='METRIC'
    use_names={x['name'] for x in data['items']}
    with bpy.data.libraries.load(str(models/'BayKit.blend'),link=False) as (src,dest):
        dest.meshes=[x for x in src.meshes if x in use_names]
    meshes={m.name:m for m in dest.meshes}
    layers={}
    for key in ['01  Terraces','02  Roads and steps','03  Architecture','04  Trees and flowers','05  Harbour','06  Details','07  Camera and lighting']:
        layer=bpy.data.collections.new(key);s.collection.children.link(layer);layers[int(key[:2])]=layer
    def ob(key,n,d,loc=(0,0,0)):
        b=bpy.data.objects.new(n,d);layers[key].objects.link(b);b.location=co(loc);return b
    batches=set()
    for k,it in enumerate(data['items']):
        mesh=meshes[it['name']]
        group=6
        if it['name'] in ['Rock0','Rock1','Rock2','Cliff','Quay']:group=1
        elif it['name'] in ['Boat','Pier','PierCap','Barrel','Crate']:group=5
        elif it['category']==0:group=2
        elif it['name'] in ['Lighthouse','Villa','Cottage','Market','Casa']:group=3
        elif it['name'] in ['Bush','Aleppo','Cypress','Olive','Poppies','Daisies','MeadowFlowers','Bougainvillea']:group=4
        z=it['cell']//n;x=it['cell']%n
        item=ob(group,it['name']+' • '+str(x)+'_'+str(z),mesh,(it['x'],it['y'],it['z']))
        item.rotation_euler.z=it['yaw'];stretch=it.get('stretch',[1,1,1]);item.scale=[it['scale']*stretch[j] for j in [0,2,1]]
        item['tile_x']=x;item['tile_z']=z;item['asset']=it['name']
        batches.add(it['name'])
    material=meshes['Lighthouse'].materials[0]
    for surf in data['surfaces']:
        i=surf['i'];vs=surf['p'];colors=surf['c'];x=i%n;z=i//n
        center=V(((x-(n-1)/2)*4,-(z-(n-1)/2)*4,0))
        v=[co(vs[j:j+3])-center for j in range(0,len(vs),3)]
        faces=[(j,j+1,j+2) for j in range(0,len(v),3)]
        m=bpy.data.meshes.new('Terrain.%03d'%i);m.from_pydata(v,[],faces);m.update()
        attr=m.color_attributes.new(name='Col',type='BYTE_COLOR',domain='POINT')
        attr.data.foreach_set('color_srgb',[y for c in colors for y in rgb(c)]);m.color_attributes.active_color=attr;m.materials.append(material)
        ob(1,'Ground • %02d_%02d'%(x,z),m).location=center
    ocean=bpy.data.meshes.new('Sea')
    ocean.from_pydata([(-160,-160,0),(160,-160,0),(160,160,0),(-160,160,0)],[],[(0,1,2,3)])
    ocean.materials.append(watermat())
    attr=ocean.color_attributes.new(name='Col',type='BYTE_COLOR',domain='POINT')
    attr.data.foreach_set('color_srgb',[.082,.555,.734,1.]*4)
    ob(5,'Sea • Static preview',ocean)
    angle=.285;alt=.527;target=V((.33 if small else -.29,-.4 if small else -.9,6.9 if small else 7.12))
    def camera(camName,azimuth):
        cam=ob(7,camName,bpy.data.cameras.new(camName))
        cam.data.type='ORTHO';cam.data.ortho_scale=52 if small else 84
        cam.location=target+V((math.sin(azimuth)*math.cos(alt),-math.cos(azimuth)*math.cos(alt),math.sin(alt)))*119
        aim(cam,target);cam.data.clip_end=1000
        return cam
    s.camera=camera('Camera • Harbour',angle)
    camera('Camera • North slope',angle+math.pi)
    key=ob(7,'Sun • Afternoon',bpy.data.lights.new('Sun','SUN'),(-54,88,40))
    aim(key,V((0,0,0)));key.data.energy=2.58;key.data.angle=.138;key.data.color=(1,.925,.774)
    sky=bpy.data.worlds.new('Sky wash');sky.use_nodes=True
    bg=sky.node_tree.nodes.get('Background');bg.inputs['Color'].default_value=(.53,.697,1,1);bg.inputs['Strength'].default_value=.771
    s.world=sky
    s.render.resolution_x=1740;s.render.resolution_y=1120;s.render.resolution_percentage=100
    s.view_settings.view_transform='Standard'
    s.render.engine='CYCLES';s.cycles.samples=32;s.cycles.use_denoising=True
    for screen in bpy.data.screens:
        for a in screen.areas:
            if a.type=='VIEW_3D':
                space=a.spaces.active
                space.shading.type='SOLID';space.shading.color_type='VERTEX'
                space.shading.show_cavity=True;space.shading.cavity_type='WORLD'
                space.overlay.show_overlays=False;space.region_3d.view_distance=44 if not small else 22
                space.region_3d.view_perspective='CAMERA';space.region_3d.view_camera_zoom=7
    s['seed']=data['seed'];s['connections']=json.dumps(data['checks'])
    s['dimension']=str(n)+' x '+str(n);s['note']='Select a module and edit its linked mesh. Make single user first to change only one occurrence.'
    # Audit all linked positions and materials before saving.
    missing=[i.name for i in s.objects if i.type=='MESH' and (not i.data.vertices or not i.data.materials)]
    assert not missing,missing
    assert sum(o.get('asset','')=='Lighthouse' for o in s.objects)==1
    bpy.ops.wm.save_as_mainfile(filepath=str(models/(name+'.blend')),compress=True)
    print(name,'saved,',len(s.objects),'objects,',len(batches),'linked mesh types')
for name in ('Harbour','Hillside'):export(name)
