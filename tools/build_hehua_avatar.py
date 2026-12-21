# -*- coding: utf-8 -*-
"""
把腾讯混元3D生成的「荷花少女」FBX 转为游戏可用的带骨骼动画 GLB。
流程：导入 FBX → 归一化身高 → 减面（保留 UV）→ 重建轻量 PBR 材质 → 生成 10 骨骼骨架并按坐标平滑蒙皮
      → 手工制作 6 组动作（Idle/Walk/Run/Greet/PlayFlute/Twirl）→ 导出 GLB。
用法：blender --background --factory-startup --python tools/build_hehua_avatar.py -- <fbx> <out.glb> <basecolor.jpg>
"""
import bpy, sys, os, math
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:]
FBX, OUT_GLB, BASE_TEX = argv[0], argv[1], argv[2]
TARGET_H = 1.58
RATIO = float(argv[3]) if len(argv) > 3 else 0.022
FPS = 30

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=FBX)
obj = [o for o in bpy.data.objects if o.type == 'MESH'][0]
obj.name = 'HuohuaGirl'
me = obj.data
me.name = 'HuohuaGirlMesh'

# ---------- 归一化：居中、落地、身高 1.58m ----------
xs = [v.co.x for v in me.vertices]; ys = [v.co.y for v in me.vertices]; zs = [v.co.z for v in me.vertices]
cx = (min(xs) + max(xs)) * 0.5; cy = (min(ys) + max(ys)) * 0.5; zmin = min(zs); zmax = max(zs)
S = TARGET_H / (zmax - zmin)
for v in me.vertices:
    v.co.x = (v.co.x - cx) * S; v.co.y = (v.co.y - cy) * S; v.co.z = (v.co.z - zmin) * S
print('NORMALIZE scale=%.4f height=%.3f' % (S, TARGET_H))

# ---------- 备份高模（用于把原始底色烘焙到减面后的新 UV，消除减面造成的贴图错位） ----------
hi = obj.copy(); hi.data = obj.data.copy(); hi.name = 'HuohuaHiSrc'; bpy.context.scene.collection.objects.link(hi)
hi.select_set(False)
base_img = bpy.data.images.get('Image_0')

# ---------- 减面 ----------
bpy.context.view_layer.objects.active = obj; obj.select_set(True)
# 先按位置焊接 FBX 在 UV 缝/法线缝处拆开的重复顶点，否则 Collapse 会产生大量孤岛三角形
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=0.0002); bpy.ops.object.mode_set(mode='OBJECT')
print('PREWELD verts=%d polys=%d' % (len(obj.data.vertices), len(obj.data.polygons)))
me = obj.data
mod = obj.modifiers.new('GameDecimate', 'DECIMATE'); mod.decimate_type = 'COLLAPSE'; mod.ratio = RATIO; mod.use_collapse_triangulate = True
bpy.ops.object.modifier_apply(modifier=mod.name)
me = obj.data
print('DECIMATED verts=%d polys=%d' % (len(me.vertices), len(me.polygons)))

# ---------- 重新展开 UV（低模）并烘焙原高模底色 ----------
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.remove_doubles(threshold=0.0004)
bpy.ops.object.mode_set(mode='OBJECT')
print('MERGED verts=%d polys=%d' % (len(me.vertices), len(me.polygons)))
# 清掉 Decimate 后失效的 FBX 自定义拆分法线（否则 Smart Project 会把几乎每个面当独立岛，UV 碎成小点）
bpy.ops.object.mode_set(mode='OBJECT'); bpy.context.view_layer.objects.active = obj; obj.select_set(True)
try:
    bpy.ops.mesh.customdata_custom_splitnormals_clear(); print('CLEARED broken custom split normals')
except Exception as e:
    print('clear custom normals skipped:', e)
for p in me.polygons: p.use_smooth = True
# 保持与高模一致的原始面朝向（不逐面翻转，避免破坏 UV 岛的连续性）
# Blender 后台模式下，刚清掉自定义法线的同一会话里 Smart Project 会读到旧法线缓存导致 UV 被切碎；
# 保存并重新载入一次 .blend 刷新求值缓存（独立验证过：重载后同一网格 UV 覆盖率恢复正常）。
_stage_tmp = os.path.join(os.path.dirname(os.path.abspath(OUT_GLB)), '_hehua_stage_tmp.blend')
bpy.ops.wm.save_as_mainfile(filepath=_stage_tmp)
bpy.ops.wm.open_mainfile(filepath=_stage_tmp)
obj = bpy.data.objects['HuohuaGirl']; hi = bpy.data.objects['HuohuaHiSrc']; me = obj.data
base_img = bpy.data.images.get('Image_0')
print('RELOADED stage blend for fresh normals cache')
bpy.ops.object.select_all(action='DESELECT'); hi.select_set(False); obj.select_set(True); bpy.context.view_layer.objects.active = obj
for _l in list(me.uv_layers): me.uv_layers.remove(_l)   # 移除原 FBX 的旧 UV，避免误把当前 UV 设成旧层
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=1.53, island_margin=0.0015, area_weight=0.0, correct_aspect=True, scale_to_bounds=True)
bpy.ops.object.mode_set(mode='OBJECT')
me.uv_layers.active.active_render = True
def _uv_area_now():
    _d = me.uv_layers.active.data; _a = 0.0
    for _p in me.polygons:
        _pts = [_d[i].uv for i in _p.loop_indices]
        for _i in range(1, len(_pts) - 1):
            _a += abs((_pts[_i].x - _pts[0].x) * (_pts[_i + 1].y - _pts[0].y) - (_pts[_i + 1].x - _pts[0].x) * (_pts[_i].y - _pts[0].y)) * 0.5
    return _a
_a1 = _uv_area_now(); print('UV_RETRY first area', round(_a1, 3))
if _a1 < 0.12:
    # 后台模式首次投影有时使用了清空自定义法线前的旧缓存；重新投影即可正常铺满
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.53, island_margin=0.0015, area_weight=0.0, correct_aspect=True, scale_to_bounds=True)
    bpy.ops.object.mode_set(mode='OBJECT')
    print('UV_RETRY second area', round(_uv_area_now(), 3))
# 归一化 UV 到 0..1（某些版本 smart_project 的 scale_to_bounds 不会撑满）
uvd = me.uv_layers.active.data
umin = min(d.uv.x for d in uvd); umax = max(d.uv.x for d in uvd); vmin = min(d.uv.y for d in uvd); vmax = max(d.uv.y for d in uvd)
print('UVBOUNDS before', round(umin, 4), round(umax, 4), round(vmin, 4), round(vmax, 4))
if umax - umin > 1e-6:
    for d in uvd:
        d.uv.x = (d.uv.x - umin) / (umax - umin); d.uv.y = (d.uv.y - vmin) / (vmax - vmin)
_uvarea = 0.0
for p in me.polygons:
    pts = [uvd[i].uv for i in p.loop_indices]
    for i in range(1, len(pts) - 1):
        _uvarea += abs((pts[i].x - pts[0].x) * (pts[i + 1].y - pts[0].y) - (pts[i + 1].x - pts[0].x) * (pts[i].y - pts[0].y)) * 0.5
print('UVCOVERAGE', round(_uvarea, 3))
# 高模保持 FBX 原始法线（不重算，避免破坏原有朝向）
bpy.ops.object.select_all(action='DESELECT'); obj.select_set(True); bpy.context.view_layer.objects.active = obj
print('UV layers', [u.name for u in me.uv_layers])
hi_mat = bpy.data.materials.new('HiEmit'); hi_mat.use_nodes = True; hnt = hi_mat.node_tree; hnt.nodes.clear()
ho = hnt.nodes.new('ShaderNodeOutputMaterial'); he = hnt.nodes.new('ShaderNodeEmission'); ht = hnt.nodes.new('ShaderNodeTexImage')
if base_img is None: raise RuntimeError('FBX 中未找到 Image_0 底色贴图')
ht.image = base_img
hnt.links.new(ht.outputs['Color'], he.inputs['Color']); hnt.links.new(he.outputs['Emission'], ho.inputs['Surface'])
hi.data.materials.clear(); hi.data.materials.append(hi_mat)
bake_img = bpy.data.images.new('HuohuaBaked', 2048, 2048, alpha=False)
bmat = bpy.data.materials.new('BakeTarget'); bmat.use_nodes = True; bnt = bmat.node_tree; bnt.nodes.clear()
bo = bnt.nodes.new('ShaderNodeOutputMaterial'); bb = bnt.nodes.new('ShaderNodeBsdfPrincipled'); bt = bnt.nodes.new('ShaderNodeTexImage'); bt.image = bake_img
bnt.nodes.active = bt; bnt.links.new(bb.outputs['BSDF'], bo.inputs['Surface'])
me.materials.clear(); me.materials.append(bmat)
scn = bpy.context.scene
scn.render.engine = 'CYCLES'; scn.cycles.device = 'CPU'; scn.cycles.samples = 4; scn.cycles.use_denoising = False
bake_out = argv[4] if len(argv) > 4 else os.path.join(os.path.dirname(OUT_GLB), 'nv2_baked_2048.png')
os.makedirs(os.path.dirname(bake_out), exist_ok=True)
bpy.ops.object.select_all(action='DESELECT'); hi.select_set(True); obj.select_set(True); bpy.context.view_layer.objects.active = obj
print('BAKING...')
bpy.ops.object.bake(type='EMIT', pass_filter={'EMIT'}, use_selected_to_active=True, cage_extrusion=0.0015, max_ray_distance=0.08, margin=6, use_clear=True)
bake_img.filepath_raw = bake_out; bake_img.file_format = 'PNG'; bake_img.save()
bake_img.scale(1024, 1024)
bake_small = os.path.join(os.path.dirname(bake_out), 'nv2_baked_1024.png')
bake_img.filepath_raw = bake_small; bake_img.file_format = 'PNG'; bake_img.save()
print('BAKED', bake_out, '->', bake_small)
bpy.data.objects.remove(hi, do_unlink=True)
for m in list(bpy.data.materials):
    if m not in (bmat,): bpy.data.materials.remove(m)

# ---------- 轻量材质：烘焙底色贴图 + 常量粗糙度 ----------
mat = bpy.data.materials.new('HuohuaMat'); mat.use_nodes = True
mat.use_backface_culling = False
nt = mat.node_tree; nt.nodes.clear()
out = nt.nodes.new('ShaderNodeOutputMaterial'); out.location = (420, 0)
bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled'); bsdf.location = (80, 0)
tex = nt.nodes.new('ShaderNodeTexImage'); tex.location = (-300, 80); tex.image = bpy.data.images.load(bake_small)
bsdf.inputs['Roughness'].default_value = 0.82
bsdf.inputs['Metallic'].default_value = 0.0
if 'Specular IOR Level' in bsdf.inputs: bsdf.inputs['Specular IOR Level'].default_value = 0.5
nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
me.materials.clear(); me.materials.append(mat)
# 只保留需要的图片，防止把原始 4 张 2048 PNG 带进 GLB
keep_imgs = {tex.image.name}
for im in list(bpy.data.images):
    if im.name not in keep_imgs:
        try: bpy.data.images.remove(im)
        except Exception: pass

# ---------- 骨架（Blender Z 朝上，角色正面朝 -Y） ----------
arm_data = bpy.data.armatures.new('HehuaRig'); arm = bpy.data.objects.new('HehuaRig', arm_data)
bpy.context.scene.collection.objects.link(arm)
bpy.context.view_layer.objects.active = arm; arm.select_set(True); obj.select_set(False)
bpy.ops.object.mode_set(mode='EDIT')
EB = arm_data.edit_bones
def mkbone(name, head, tail, parent=None, deform=True):
    b = EB.new(name); b.head = Vector(head); b.tail = Vector(tail); b.use_deform = deform
    if parent: b.parent = EB[parent]; b.use_connect = False
    return b
mkbone('root', (0, 0, 0.0), (0, 0, 0.16), None, True)
mkbone('hips', (0, 0, 0.84), (0, 0, 0.98), 'root')
mkbone('spine', (0, 0, 0.98), (0, 0, 1.10), 'hips')
mkbone('chest', (0, 0, 1.10), (0, 0, 1.24), 'spine')
mkbone('head', (0, 0, 1.24), (0, 0, 1.53), 'chest')
for side, sx in (('L', 1), ('R', -1)):
    mkbone('thigh.' + side, (sx * 0.068, 0, 0.84), (sx * 0.066, 0, 0.40), 'hips')
    mkbone('shin.' + side, (sx * 0.066, 0, 0.40), (sx * 0.062, 0, 0.08), 'thigh.' + side)
    mkbone('foot.' + side, (sx * 0.062, 0, 0.08), (sx * 0.062, -0.105, 0.025), 'shin.' + side)
bpy.ops.object.mode_set(mode='OBJECT')

# ---------- 按坐标平滑蒙皮（避开裙摆/手部/长笛的硬边） ----------
def clamp(x, a=0.0, b=1.0): return a if x < a else b if x > b else x
def smooth(a, b, x):
    t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t)
groups = {n: obj.vertex_groups.new(name=n) for n in ['hips', 'spine', 'chest', 'head', 'thigh.L', 'thigh.R', 'shin.L', 'shin.R', 'foot.L', 'foot.R']}
for v in me.vertices:
    x, y, z = v.co.x, v.co.y, v.co.z
    w = {}
    # 手臂/长笛/胸前手部：刚性跟随胸腔，避免长笛被拉弯
    is_arm = ((abs(x) > 0.152 and z > 0.865 and z < 1.20) or (y < -0.128 and z > 0.865 and z < 1.20))
    if z >= 1.13 and not (is_arm and z < 1.175):
        wh = smooth(1.15, 1.24, z); w['head'] = wh; w['chest'] = 1 - wh
    elif is_arm:
        w['chest'] = 1.0
    elif z >= 0.86:
        if z >= 0.95:
            t = smooth(0.95, 1.10, z); w['chest'] = t; w['spine'] = 1 - t
        else:
            t = smooth(0.82, 0.95, z); w['spine'] = t; w['hips'] = 1 - t
    elif z >= 0.56:
        w['hips'] = 1.0
    else:
        side = 'L' if x > 0 else 'R'
        w_th = 1 - smooth(0.46, 0.56, z)            # 裙摆/骨盆 → 大腿
        w_sh = 1 - smooth(0.33, 0.45, z)            # 大腿 → 小腿
        w_ft = 1 - smooth(0.035, 0.105, z)          # 小腿 → 脚
        if 1 - w_th > 1e-4: w['hips'] = 1 - w_th
        if w_th * (1 - w_sh) > 1e-4: w['thigh.' + side] = w_th * (1 - w_sh)
        if w_th * w_sh * (1 - w_ft) > 1e-4: w['shin.' + side] = w_th * w_sh * (1 - w_ft)
        if w_th * w_sh * w_ft > 1e-4: w['foot.' + side] = w_th * w_sh * w_ft
    total = sum(w.values()) or 1.0
    for k, val in w.items():
        if val > 1e-4: groups[k].add([v.index], val / total, 'REPLACE')

amod = obj.modifiers.new('Armature', 'ARMATURE'); amod.object = arm
obj.parent = arm
for b in arm.pose.bones: b.rotation_mode = 'XYZ'

# ---------- 动作制作 ----------
arm.animation_data_create()
anim_state = {}
def reset_pose():
    for pb in arm.pose.bones:
        pb.location = (0, 0, 0); pb.rotation_euler = (0, 0, 0); pb.scale = (1, 1, 1)
ANIM_BONES = ['root', 'hips', 'spine', 'chest', 'head', 'thigh.L', 'thigh.R', 'shin.L', 'shin.R', 'foot.L', 'foot.R']
def make_action(name, nframes, fn, step=2):
    reset_pose()
    act = bpy.data.actions.new(name); act.use_fake_user = True
    arm.animation_data.action = act
    frames = list(range(1, nframes + 1, step))
    if frames[-1] != nframes: frames.append(nframes)
    for f in frames:
        t = (f - 1) / (nframes - 1)  # 0..1 包含首尾
        reset_pose()
        fn(t)
        bpy.context.scene.frame_set(f)
        for bn in ANIM_BONES:
            pb = arm.pose.bones[bn]
            pb.keyframe_insert('location', frame=f, group=bn)
            pb.keyframe_insert('rotation_euler', frame=f, group=bn)
            pb.keyframe_insert('scale', frame=f, group=bn)
    # 线性插值更贴合采样曲线；导出时逐帧烘焙
    for fc in act.fcurves:
        for kp in fc.keyframe_points: kp.interpolation = 'LINEAR'
    anim_state[name] = (1, nframes)
    print('ACTION', name, 'frames', nframes)
    return act

def P(x=0, y=0, z=0): return (x, y, z)
def idle(t):
    ph = 2 * math.pi * t
    arm.pose.bones['root'].location = (0.007 * math.sin(ph), 0.005 * math.sin(ph), 0)
    arm.pose.bones['hips'].rotation_euler = (0.012 * math.sin(ph + 0.4), 0, 0.022 * math.sin(ph))
    arm.pose.bones['spine'].rotation_euler = (0.022 + 0.018 * math.sin(ph + 0.5), 0, -0.015 * math.sin(ph))
    arm.pose.bones['chest'].rotation_euler = (-0.012 * math.sin(ph + 0.5), 0.02 * math.sin(ph), -0.012 * math.sin(ph))
    s = 1 + 0.016 * math.sin(ph)
    arm.pose.bones['chest'].scale = (s, 1.0, s)
    arm.pose.bones['head'].rotation_euler = (0.02 + 0.03 * math.sin(ph + 0.8), 0.035 * math.sin(ph + 0.3), 0.045 * math.sin(ph + 0.2))
    arm.pose.bones['thigh.L'].rotation_euler = (0.0, 0, 0.015); arm.pose.bones['thigh.R'].rotation_euler = (0.0, 0, -0.015)
    arm.pose.bones['shin.L'].rotation_euler = (0.02, 0, 0); arm.pose.bones['shin.R'].rotation_euler = (0.02, 0, 0)

def walk(t):
    ph = 2 * math.pi * t
    sw = math.sin(ph)
    arm.pose.bones['root'].location = (0.010 * sw, 0.012 * math.cos(2 * ph), 0)
    arm.pose.bones['root'].rotation_euler = (0.02, 0.045 * sw, 0)
    arm.pose.bones['hips'].rotation_euler = (0.03, 0.085 * sw, 0.045 * sw)
    arm.pose.bones['spine'].rotation_euler = (0.035, -0.035 * sw, -0.02 * sw)
    arm.pose.bones['chest'].rotation_euler = (0.035, -0.06 * sw, -0.03 * sw)
    arm.pose.bones['head'].rotation_euler = (-0.035 + 0.018 * math.sin(2 * ph), 0.02 * sw, 0.02 * sw)
    arm.pose.bones['thigh.L'].rotation_euler = (-0.52 * sw, 0, 0.0)
    arm.pose.bones['thigh.R'].rotation_euler = (0.52 * sw, 0, 0.0)
    arm.pose.bones['shin.L'].rotation_euler = (0.62 * max(0.0, math.sin(ph - 0.5)), 0, 0)
    arm.pose.bones['shin.R'].rotation_euler = (0.62 * max(0.0, math.sin(ph + math.pi - 0.5)), 0, 0)

def run(t):
    ph = 2 * math.pi * t; sw = math.sin(ph)
    arm.pose.bones['root'].location = (0.012 * sw, 0.028 * math.cos(2 * ph) + 0.012, 0)
    arm.pose.bones['root'].rotation_euler = (0.06, 0.06 * sw, 0)
    arm.pose.bones['hips'].rotation_euler = (0.07, 0.13 * sw, 0.05 * sw)
    arm.pose.bones['spine'].rotation_euler = (0.15, -0.05 * sw, -0.02 * sw)
    arm.pose.bones['chest'].rotation_euler = (0.08, -0.10 * sw, -0.03 * sw)
    arm.pose.bones['head'].rotation_euler = (-0.14 + 0.025 * math.sin(2 * ph), 0.02 * sw, 0.02 * sw)
    arm.pose.bones['thigh.L'].rotation_euler = (-0.92 * sw, 0, 0.0)
    arm.pose.bones['thigh.R'].rotation_euler = (0.92 * sw, 0, 0.0)
    arm.pose.bones['shin.L'].rotation_euler = (0.95 * max(0.0, math.sin(ph - 0.35)), 0, 0)
    arm.pose.bones['shin.R'].rotation_euler = (0.95 * max(0.0, math.sin(ph + math.pi - 0.35)), 0, 0)

def greet(t):
    # 屈膝礼：提起裙摆式的轻微下蹲、上身前倾、低头；两端回到初始姿态
    e = math.sin(math.pi * t); e2 = e * e
    arm.pose.bones['root'].location = (0, -0.055 * e, 0)
    arm.pose.bones['hips'].rotation_euler = (0.06 * e, 0, 0.03 * math.sin(2 * math.pi * t) * e)
    arm.pose.bones['spine'].rotation_euler = (0.20 * e2, 0, 0.02 * math.sin(2 * math.pi * t) * e)
    arm.pose.bones['chest'].rotation_euler = (0.10 * e2, 0, 0)
    arm.pose.bones['head'].rotation_euler = (0.20 * e, 0, 0.07 * math.sin(2 * math.pi * t) * e)
    for side, sx in (('L', 1), ('R', -1)):
        arm.pose.bones['thigh.' + side].rotation_euler = (-0.22 * e2, 0, sx * 0.04 * e)
        arm.pose.bones['shin.' + side].rotation_euler = (0.46 * e2, 0, 0)

def playflute(t):
    ph = 2 * math.pi * t; s1 = math.sin(ph); s2 = math.sin(2 * ph)
    arm.pose.bones['root'].location = (0.022 * s1, 0.010 * s2, 0)
    arm.pose.bones['hips'].rotation_euler = (0.02, 0.05 * s1, 0.05 * s1)
    arm.pose.bones['spine'].rotation_euler = (0.06 + 0.025 * s2, -0.03 * s1, -0.02 * s1)
    arm.pose.bones['chest'].rotation_euler = (0.06 + 0.03 * s2, -0.04 * s1, -0.02 * s1)
    s = 1 + 0.028 * s2; arm.pose.bones['chest'].scale = (s, 1, s)
    arm.pose.bones['head'].rotation_euler = (0.15 + 0.05 * s2, 0.06 * math.sin(ph + 0.4), 0.065 * s1)
    arm.pose.bones['thigh.L'].rotation_euler = (-0.07, 0, 0.03); arm.pose.bones['thigh.R'].rotation_euler = (0.02, 0, -0.03)
    arm.pose.bones['shin.L'].rotation_euler = (0.12 + 0.05 * s1, 0, 0); arm.pose.bones['shin.R'].rotation_euler = (0.03, 0, 0)
    arm.pose.bones['foot.L'].rotation_euler = (0.24 * max(0.0, math.sin(ph * 2 + 0.5)), 0, 0)

def twirl(t):
    # 转圈：起跳 + 完整 360° 旋转，结束后回到正向
    hop = math.sin(math.pi * t)
    k = clamp((t - 0.06) / 0.86)
    spin = 2 * math.pi * (k * k * (3 - 2 * k))
    arm.pose.bones['root'].rotation_euler = (0.0, spin, 0)
    arm.pose.bones['root'].location = (0, 0.075 * hop, 0)
    arm.pose.bones['hips'].rotation_euler = (-0.03 * hop, 0, 0.06 * math.sin(2 * math.pi * t) * hop)
    arm.pose.bones['spine'].rotation_euler = (-0.06 * hop, 0, -0.03 * math.sin(2 * math.pi * t) * hop)
    arm.pose.bones['chest'].rotation_euler = (-0.04 * hop, 0, 0)
    arm.pose.bones['head'].rotation_euler = (-0.06 * hop, 0, 0.04 * math.sin(2 * math.pi * t) * hop)
    for side, sx in (('L', 1), ('R', -1)):
        arm.pose.bones['thigh.' + side].rotation_euler = (-0.16 * hop, 0, sx * 0.05 * hop)
        arm.pose.bones['shin.' + side].rotation_euler = (0.38 * hop, 0, 0)
        arm.pose.bones['foot.' + side].rotation_euler = (0.18 * hop, 0, 0)

ACTIONS = {}
ACTIONS['Idle'] = make_action('Idle', 61, idle, 3)
ACTIONS['Walk'] = make_action('Walk', 29, walk, 2)
ACTIONS['Run'] = make_action('Run', 19, run, 1)
ACTIONS['Greet'] = make_action('Greet', 41, greet, 2)
ACTIONS['PlayFlute'] = make_action('PlayFlute', 97, playflute, 3)
ACTIONS['Twirl'] = make_action('Twirl', 41, twirl, 2)

# 选 Idle 为当前动作，帧率 30，导出时把所有 Action 都作为独立动画片段输出
arm.animation_data.action = ACTIONS['Idle']
scn = bpy.context.scene
scn.render.fps = FPS; scn.render.fps_base = 1.0; scn.frame_start = 1; scn.frame_end = 61
reset_pose(); arm.animation_data.action = ACTIONS['Idle']; scn.frame_set(1)

# ---------- 导出 GLB ----------
bpy.ops.object.select_all(action='DESELECT'); obj.select_set(True); arm.select_set(True); bpy.context.view_layer.objects.active = arm
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
kw = dict(filepath=OUT_GLB, export_format='GLB', use_selection=True,
          export_apply=False, export_yup=True, export_texcoords=True, export_normals=True, export_tangents=False,
          export_materials='EXPORT', export_image_format='JPEG', export_jpeg_quality=88,
          export_skins=True, export_def_bones=False, export_rest_position_armature=False,
          export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=True,
          export_frame_range=False, export_optimize_animation_size=True, export_optimize_animation_keep_anim_armature=True,
          export_bake_animation=False, export_nla_strips=False, export_anim_single_armature=True, export_reset_pose_bones=False)
# 兼容不同小版本的参数：仅传存在的属性
props = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
kw = {k: v for k, v in kw.items() if k in props}
bpy.ops.export_scene.gltf(**kw)
print('EXPORTED', OUT_GLB, os.path.getsize(OUT_GLB), 'bytes')
# 同时保存 .blend 供后续调整
if len(argv) > 5 and argv[5]:
    bpy.ops.wm.save_as_mainfile(filepath=argv[5]); print('SAVED BLEND', argv[5])
# 清理中间 .blend / Blender 自动备份，避免把约 90MB 的临时高模混入游戏资源目录
for _tmp in (_stage_tmp, _stage_tmp + '1'):
    try:
        if os.path.exists(_tmp): os.remove(_tmp); print('REMOVED TEMP', _tmp)
    except Exception as _e:
        print('CLEANUP WARN', _e)
