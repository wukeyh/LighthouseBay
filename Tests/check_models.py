import bpy, os, json
from pathlib import Path
base=Path(__file__).resolve().parents[1]
result={}
for name in ['BayKit','Hillside','Harbour']:
    bpy.ops.wm.open_mainfile(filepath=str(base/'Models'/(name+'.blend')),load_ui=False)
    scene=bpy.context.scene
    meshes=[o for o in scene.objects if o.type=='MESH']
    assert len(meshes)>=59 and all(o.data.color_attributes and 'Col' in o.data.color_attributes for o in meshes)
    if name=='BayKit':assert len(meshes)==len(json.loads((base/'Models'/'catalog.json').read_text(encoding='utf8')))
    if name!='BayKit':
        assert scene.camera is not None
        assert any(o.name.startswith('Lighthouse') for o in meshes)
        assert sum(1 for o in meshes if o.get('asset')=='Steps')>=(2 if name=='Hillside' else 4)
    count=len(meshes)
    terrain_cells=sum(o.name.startswith('Ground •') for o in meshes)
    source_tris=sum(sum(len(p.vertices)-2 for p in o.data.polygons) for o in meshes)
    source_assets={}
    for o in meshes:
        if o.get('asset'):source_assets[o['asset']]=source_assets.get(o['asset'],0)+1
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(base/'Models'/(name+'.glb')))
    objects=[o for o in bpy.context.scene.objects if o.type=='MESH']
    colors=[o for o in objects if o.data.color_attributes]
    # Terrain cells are batched in a single draw call by the web exporter.
    expected_count=count-terrain_cells+int(terrain_cells>0)
    assert len(objects)==expected_count,(name,len(objects),expected_count)
    triangles=sum(sum(len(p.vertices)-2 for p in o.data.polygons) for o in objects)
    assert triangles==source_tris,(name,source_tris,triangles)
    for key,amount in source_assets.items():
        assert sum(o.name.startswith(key+'_') for o in objects)==amount,key
    assert len(colors)>=len(objects)-1,(name,len(objects),len(colors))
    assert any(o.name.startswith('Lighthouse') for o in objects)
    assert all(o.data.vertices and len(o.data.polygons)>0 for o in objects)
    result[name]={'blender_mesh_objects':count,'glb_imported_mesh_objects':len(objects),'glb_vertex_colored':len(colors),'terrain_cells':terrain_cells,'triangles_each':triangles}
print('Verified',result)
(base/'Tests'/'model-results.json').write_text(json.dumps(result,indent=2),encoding='utf8')
