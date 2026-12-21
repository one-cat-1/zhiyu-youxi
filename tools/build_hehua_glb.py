# -*- coding: utf-8 -*-
"""
把用户提供的「荷花少女」带动画 GLB（huajian-girl.glb：99.7 万三角面 / 8 骨骼 / 6 动作）
优化成游戏用 GLB：保留用户自己的骨架与 6 个动作（Idle / Walk / Run / Jump / CrouchIdle / CrouchWalk），
缩放到 1.58m、减面到约 2.2 万三角面、重新展开低模 UV 并把原 2048 底色烘焙为 1024 JPEG、重嵌单材质。
用法：
  blender --background --factory-startup --python tools/build_hehua_glb.py -- <in.glb> <out.glb> <bake_2048.png> [ratio=0.022] [out.blend]
说明：本脚本不重建骨架、不重做动作；只做减面/UV/烘焙/尺度归一，所有动画片段、骨骼名称、User 原始动作数据均保留。
导出/替换 game/assets/models/players/<id>.glb 后，请运行：python tools/sync_player_models.py
（更新 manifest.js 与 <id>.embedded.js，保证直接双击 index.html 以 file:// 打开时也能加载同一份真实模型）。
"""
import bpy, bmesh, sys, os, math, json
from mathutils import Vector, kdtree

argv = sys.argv[sys.argv.index('--') + 1:]
IN_GLB, OUT_GLB, BAKE_OUT = argv[0], argv[1], argv[2]
RATIO = float(argv[3]) if len(argv) > 3 else 0.022
SAVE_BLEND = argv[4] if len(argv) > 4 else ''
TARGET_H = 1.58
CLIP_NAMES = ['Idle', 'Walk', 'Run', 'Jump', 'CrouchIdle', 'CrouchWalk']

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=IN_GLB)
scn = bpy.context.scene
# 找出骨架与蒙皮网格（导入可能附带 Icosphere 等辅助对象）
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
mesh = next(o for o in bpy.data.objects if o.type == 'MESH' and any(m.type == 'ARMATURE' for m in o.modifiers))
for o in list(bpy.data.objects):
    if o not in (arm, mesh):
        bpy.data.objects.remove(o, do_unlink=True)
print('IMPORTED arm=%s mesh=%s verts=%d polys=%d bones=%s' % (arm.name, mesh.name, len(mesh.data.vertices), len(mesh.data.polygons), [b.name for b in arm.data.bones]))

# 原始高度与缩放（保留骨架对象缩放，让 Hips 的位移/跳跃高度一起等比缩放）
mn = Vector((1e9, 1e9, 1e9)); mx = Vector((-1e9, -1e9, -1e9))
for v in mesh.data.vertices:
    w = mesh.matrix_world @ v.co
    mn = Vector((min(mn.x, w.x), min(mn.y, w.y), min(mn.z, w.z))); mx = Vector((max(mx.x, w.x), max(mx.y, w.y), max(mx.z, w.z)))
orig_h = mx.z - mn.z
S = TARGET_H / orig_h
arm.scale = tuple(c * S for c in arm.scale)
bpy.context.view_layer.update()
print('SCALE factor=%.5f orig_h=%.4f target_h=%.4f' % (S, orig_h, TARGET_H))

# 取原始底色图像
base_img = None
for m in mesh.data.materials:
    if m and m.use_nodes:
        for n in m.node_tree.nodes:
            if n.type == 'TEX_IMAGE' and n.image:
                base_img = n.image; break
    if base_img: break
if base_img is None: raise RuntimeError('未找到原始底色贴图')
print('BASE_IMAGE', base_img.name, tuple(base_img.size))

# 动作整理：去掉 NLA 轨道（避免重复导出），保留并重命名 Action 为游戏使用的片段名
if arm.animation_data:
    for tr in list(arm.animation_data.nla_tracks):
        arm.animation_data.nla_tracks.remove(tr)
ACTIONS = {}
for name in CLIP_NAMES:
    act = None
    for a in list(bpy.data.actions):
        if a.name == name or a.name.startswith(name + '_'):
            act = a; break
    if act is None: raise RuntimeError('缺少动作：' + name)
    act.name = name; act.use_fake_user = True
    ACTIONS[name] = act
# 删除其它多余动作
for a in list(bpy.data.actions):
    if a not in ACTIONS.values(): bpy.data.actions.remove(a)
print('ACTIONS', [(a.name, tuple(round(x, 2) for x in a.frame_range), len(a.fcurves)) for a in ACTIONS.values()])
scn.render.fps = 24; scn.render.fps_base = 1.0

# 备份高模（保持世界变换、去掉骨架修改器），用于把原始贴图烘焙到低模新 UV
bpy.ops.object.select_all(action='DESELECT')
arm.data.pose_position = 'REST'
bpy.context.view_layer.update()
hi = mesh.copy(); hi.data = mesh.data.copy(); hi.name = 'HuajianHiSrc'
scn.collection.objects.link(hi)
bpy.context.view_layer.update()
wm = mesh.matrix_world.copy()
hi.parent = None; hi.matrix_world = wm
for m in list(hi.modifiers): hi.modifiers.remove(m)
hi.select_set(False)

# 低模：清掉可能拆开的重复顶点 → 减面带权重 → 清旧 UV → 重新展开
bpy.ops.object.select_all(action='DESELECT'); mesh.select_set(True); bpy.context.view_layer.objects.active = mesh
# 临时移除骨架修改器（顶点组保留），避免影响减面/展开
for m in list(mesh.modifiers):
    if m.type == 'ARMATURE': mesh.modifiers.remove(m)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.remove_doubles(threshold=0.0002)
bpy.ops.object.mode_set(mode='OBJECT')
print('PREWELD verts=%d polys=%d vgroups=%d' % (len(mesh.data.vertices), len(mesh.data.polygons), len(mesh.vertex_groups)))
dec = mesh.modifiers.new('GameDecimate', 'DECIMATE'); dec.decimate_type = 'COLLAPSE'; dec.ratio = RATIO; dec.use_collapse_triangulate = True
bpy.ops.object.modifier_apply(modifier=dec.name)
me = mesh.data
print('DECIMATED verts=%d polys=%d vgroups=%d' % (len(me.vertices), len(me.polygons), len(mesh.vertex_groups)))
try:
    bpy.ops.mesh.customdata_custom_splitnormals_clear(); print('CLEARED broken custom split normals')
except Exception as e:
    print('clear custom normals skipped:', e)
for p in me.polygons: p.use_smooth = True
for _l in list(me.uv_layers): me.uv_layers.remove(_l)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=1.53, island_margin=0.0015, area_weight=0.0, correct_aspect=True, scale_to_bounds=True)
bpy.ops.object.mode_set(mode='OBJECT')
if not me.uv_layers: raise RuntimeError('UV 展开失败')
uv = me.uv_layers.active.data
def uv_area():
    a = 0.0
    for p in me.polygons:
        pts = [uv[i].uv for i in p.loop_indices]
        for i in range(1, len(pts) - 1):
            a += abs((pts[i].x - pts[0].x) * (pts[i + 1].y - pts[0].y) - (pts[i + 1].x - pts[0].x) * (pts[i].y - pts[0].y)) * 0.5
    return a
a1 = uv_area(); print('UV area first', round(a1, 3))
if a1 < 0.12:
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.53, island_margin=0.0015, area_weight=0.0, correct_aspect=True, scale_to_bounds=True)
    bpy.ops.object.mode_set(mode='OBJECT')
    print('UV area second', round(uv_area(), 3))
umin = min(d.uv.x for d in uv); umax = max(d.uv.x for d in uv); vmin = min(d.uv.y for d in uv); vmax = max(d.uv.y for d in uv)
print('UV bounds', round(umin, 3), round(umax, 3), round(vmin, 3), round(vmax, 3))
if umax - umin > 1e-6:
    for d in uv:
        d.uv.x = (d.uv.x - umin) / (umax - umin); d.uv.y = (d.uv.y - vmin) / (vmax - vmin)
me.uv_layers.active.active_render = True

# 高模：自发光底色材质（Emission 烘焙源）
hi_mat = bpy.data.materials.new('HiEmit'); hi_mat.use_nodes = True; hnt = hi_mat.node_tree; hnt.nodes.clear()
ho = hnt.nodes.new('ShaderNodeOutputMaterial'); he = hnt.nodes.new('ShaderNodeEmission'); ht = hnt.nodes.new('ShaderNodeTexImage'); ht.image = base_img
hnt.links.new(ht.outputs['Color'], he.inputs['Color']); hnt.links.new(he.outputs['Emission'], ho.inputs['Surface'])
hi.data.materials.clear(); hi.data.materials.append(hi_mat)
# 低模：烘焙目标材质
bake_img = bpy.data.images.new('HuohuaBaked', 2048, 2048, alpha=False)
bmat = bpy.data.materials.new('BakeTarget'); bmat.use_nodes = True; bnt = bmat.node_tree; bnt.nodes.clear()
bo = bnt.nodes.new('ShaderNodeOutputMaterial'); bb = bnt.nodes.new('ShaderNodeBsdfPrincipled'); bt = bnt.nodes.new('ShaderNodeTexImage'); bt.image = bake_img
bnt.nodes.active = bt; bnt.links.new(bb.outputs['BSDF'], bo.inputs['Surface'])
me.materials.clear(); me.materials.append(bmat)
scn.render.engine = 'CYCLES'; scn.cycles.device = 'CPU'; scn.cycles.samples = 4; scn.cycles.use_denoising = False
os.makedirs(os.path.dirname(BAKE_OUT), exist_ok=True)
bpy.ops.object.select_all(action='DESELECT'); hi.select_set(True); mesh.select_set(True); bpy.context.view_layer.objects.active = mesh
print('BAKING from', hi.name, 'world scale', tuple(round(v, 3) for v in hi.matrix_world.to_scale()), 'mesh world scale', tuple(round(v, 3) for v in mesh.matrix_world.to_scale()))
bpy.ops.object.bake(type='EMIT', pass_filter={'EMIT'}, use_selected_to_active=True, cage_extrusion=0.0018, max_ray_distance=0.09, margin=6, use_clear=True)
bake_img.filepath_raw = BAKE_OUT; bake_img.file_format = 'PNG'; bake_img.save()
bake_img.scale(1024, 1024)
small = os.path.join(os.path.dirname(BAKE_OUT), 'huohua_baked_1024.png')
bake_img.filepath_raw = small; bake_img.file_format = 'PNG'; bake_img.save()
print('BAKED', BAKE_OUT, '->', small)

# 清理高模与临时材质
bpy.data.objects.remove(hi, do_unlink=True)
for m in list(bpy.data.materials):
    if m not in (bmat,): bpy.data.materials.remove(m)

# 最终单材质：烘焙底色 + 常量粗糙度/金属（与用户原始 PBR 参数一致：roughness 0.85 / metallic 0 / doubleSided）
mat = bpy.data.materials.new('HuohuaMat'); mat.use_nodes = True; mat.use_backface_culling = False
nt = mat.node_tree; nt.nodes.clear()
out = nt.nodes.new('ShaderNodeOutputMaterial'); bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled'); tex = nt.nodes.new('ShaderNodeTexImage'); tex.image = bpy.data.images.load(small)
bsdf.inputs['Roughness'].default_value = 0.85; bsdf.inputs['Metallic'].default_value = 0.0
if 'Specular IOR Level' in bsdf.inputs: bsdf.inputs['Specular IOR Level'].default_value = 0.5
nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color']); nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
me.materials.clear(); me.materials.append(mat)
keep_imgs = {tex.image.name}
for im in list(bpy.data.images):
    if im.name not in keep_imgs:
        try: bpy.data.images.remove(im)
        except Exception: pass

# 恢复骨架绑定（顶点组权重由 Decimate 自动插值保留）
amod = mesh.modifiers.new('Armature', 'ARMATURE'); amod.object = arm
print('SKIN restored: modifiers', [(m.name, m.type) for m in mesh.modifiers], 'vgroups', [g.name for g in mesh.vertex_groups])
# 统计权重：确认每个顶点组仍有非零权重
nonzero = {g.name: 0 for g in mesh.vertex_groups}
for v in me.vertices:
    for ge in v.groups:
        if ge.weight > 1e-4:
            nonzero[mesh.vertex_groups[ge.group].name] += 1
print('WEIGHT COUNTS', nonzero)
# 恢复姿态与动作
arm.data.pose_position = 'POSE'
if not arm.animation_data: arm.animation_data_create()
arm.animation_data.action = ACTIONS['Idle']
try:
    if hasattr(arm.animation_data, 'action_slot') and len(ACTIONS['Idle'].slots): arm.animation_data.action_slot = ACTIONS['Idle'].slots[0]
except Exception: pass
scn.frame_start = 1; scn.frame_end = 101; scn.frame_set(1)

# 导出 GLB：只导出骨架 + 低模网格；所有 Action 作为独立动画片段，采样烘焙保持 24fps 下原时长
bpy.ops.object.select_all(action='DESELECT'); mesh.select_set(True); arm.select_set(True); bpy.context.view_layer.objects.active = arm
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
kw = dict(filepath=OUT_GLB, export_format='GLB', use_selection=True, export_apply=False, export_yup=True,
          export_texcoords=True, export_normals=True, export_tangents=False, export_materials='EXPORT', export_image_format='JPEG', export_jpeg_quality=88,
          export_skins=True, export_def_bones=False, export_rest_position_armature=False,
          export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=True, export_frame_range=False,
          export_optimize_animation_size=True, export_optimize_animation_keep_anim_armature=True, export_bake_animation=False,
          export_nla_strips=False, export_anim_single_armature=True, export_reset_pose_bones=False, export_extras=False)
props = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
kw = {k: v for k, v in kw.items() if k in props}
bpy.ops.export_scene.gltf(**kw)
print('EXPORTED', OUT_GLB, os.path.getsize(OUT_GLB), 'bytes')
if SAVE_BLEND:
    bpy.ops.wm.save_as_mainfile(filepath=SAVE_BLEND); print('SAVED BLEND', SAVE_BLEND)
