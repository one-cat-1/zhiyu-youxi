#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
把用户新增的「星辉少年」FBX 模型（形象4）处理成游戏用的静态 GLB：
  EYeN6Uv8UYl1kD2sZQAG5.fbx（129MB，约 199.8 万三角面，单网格静态模型，无骨骼/无动画，4 张 2048 内嵌贴图）
  → FBX2glTF v0.9.7 转为中间 GLB（--pbr-metallic-roughness）
  → PyMeshLab 两段式减面（先 0.3 质量阈值的保形塌缩到约 11 万面，再 0.02 阈值到目标面数，避免一步到位时顶点飞出）
  → 坐标换算（FBX Y-up → 游戏 Three.js：X=+x, Y=+z, Z=-y），按目标身高等比缩放，脚底 y=0、水平居中
  → 重算面积加权平滑法线；保留原楔形 UV；原 2048 底色/法线贴图压成 1024 JPEG 重嵌；单材质 roughness 0.82 / metallic 0
  → 写标准 glTF 2.0 二进制（JSON + BIN 两块，无任何扩展依赖，Three r128 GLTFLoader 可直接解析）
用法：
  python tools/build_xinghui_glb.py --raw-glb <fbx2gltf输出.glb> --out game/assets/models/players/nan2.glb [--target 24000] [--height 1.72]
  （中间 raw GLB 可用 FBX2glTF 生成：FBX2glTF -b --pbr-metallic-roughness -i <fbx> -o xinghui_raw.glb）
依赖：pymeshlab、numpy、Pillow（仅制作模型时需要，游戏运行不依赖）。
生成后运行：python tools/sync_player_models.py  （同步 manifest.js 与 nan2.embedded.js，保证 file:// 也能加载）
"""
import argparse
import io
import json
import os
import struct
import sys
import tempfile
import time

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def read_glb(path):
    data = open(path, "rb").read()
    magic, ver, total = struct.unpack_from("<4sII", data, 0)
    if magic != b"glTF" or ver != 2:
        raise RuntimeError("不是 glTF 2.0 二进制：" + path)
    off = 12
    js = None
    binoff = 0
    while off < total:
        ln, typ = struct.unpack_from("<II", data, off)
        chunk = data[off + 8: off + 8 + ln]
        if typ == 0x4E4F534A:
            js = json.loads(chunk.decode("utf-8"))
        elif typ == 0x004E4942:
            binoff = off + 8
        off += 8 + ln
    return js, data, binoff


def image_bytes(js, data, binoff, tex_index):
    img = js["images"][js["textures"][tex_index]["source"]]
    bv = js["bufferViews"][img["bufferView"]]
    start = binoff + bv.get("byteOffset", 0)
    return data[start: start + bv["byteLength"]]


def decimate(raw_glb, target):
    import pymeshlab
    ms = pymeshlab.MeshSet()
    ms.load_new_mesh(raw_glb)
    m = ms.current_mesh()
    src_faces, src_verts = m.face_number(), m.vertex_number()
    t0 = time.time()
    # 第一段：保持几何质量的保形塌缩（中点放置，不让顶点被二次型最优解推到外面）
    ms.meshing_decimation_quadric_edge_collapse(
        targetfacenum=min(110000, target), qualitythr=0.3, preserveboundary=True, boundaryweight=1.0,
        preservenormal=False, optimalplacement=False, planarquadric=False, selected=False)
    m = ms.current_mesh()
    mid = pymeshlab.Mesh(vertex_matrix=m.vertex_matrix(), v_normals_matrix=m.vertex_normal_matrix(),
                         face_matrix=m.face_matrix(), w_tex_coords_matrix=m.wedge_tex_coord_matrix())
    ms.clear()
    ms.add_mesh(mid)
    # 第二段：放松质量阈值，达到目标面数（此时已在干净的低模上操作，顶点不会飞出包围盒）
    ms.meshing_decimation_quadric_edge_collapse(
        targetfacenum=target, qualitythr=0.02, preserveboundary=True, boundaryweight=1.0,
        preservenormal=False, optimalplacement=True, planarquadric=False, selected=False)
    m = ms.current_mesh()
    v = m.vertex_matrix().astype(np.float64)
    f = m.face_matrix().astype(np.int32)
    wt = m.wedge_tex_coord_matrix().astype(np.float64)
    print("decimate: %d verts / %d faces -> %d verts / %d faces in %.1fs" % (src_verts, src_faces, len(v), len(f), time.time() - t0), flush=True)
    return v, f, wt, src_verts, src_faces


def build_glb(out_path, v, f, wt, base_jpg, normal_jpg, target_h=1.72):
    # ---- 坐标系：FBX2glTF 输出的本地网格是 Z-up、单位很小；按根节点变换 (x,y,z)->(x, z, -y) 后缩放到目标身高 ----
    V = np.column_stack([v[:, 0], v[:, 2], -v[:, 1]]).astype(np.float64)
    ymin, ymax = V[:, 1].min(), V[:, 1].max()
    k = target_h / (ymax - ymin)
    V *= k
    ymin, ymax = V[:, 1].min(), V[:, 1].max()
    xmin, xmax = V[:, 0].min(), V[:, 0].max()
    zmin, zmax = V[:, 2].min(), V[:, 2].max()
    V[:, 0] -= (xmin + xmax) / 2.0
    V[:, 2] -= (zmin + zmax) / 2.0
    V[:, 1] -= ymin
    # ---- 平滑法线（面积加权）----
    p0, p1, p2 = V[f[:, 0]], V[f[:, 1]], V[f[:, 2]]
    fn = np.cross(p1 - p0, p2 - p0)
    vn = np.zeros_like(V)
    for c in range(3):
        np.add.at(vn, f[:, c], fn)
    ln = np.linalg.norm(vn, axis=1, keepdims=True)
    ln[ln < 1e-12] = 1.0
    vn = (vn / ln).astype(np.float32)
    # ---- 每角去重（顶点索引 + 量化 UV）----
    corner_vi = f.reshape(-1).astype(np.int64)
    uv = wt.reshape(-1, 2).astype(np.float64)
    # 1e-4 量化（贴图 2048 时约 0.2 像素）：减面后同一顶点在各面片上的插值 UV 只差浮点噪声，量化后可重新焊接，显著减少顶点数
    key_u = np.rint(uv[:, 0] * 1e4).astype(np.int64)
    key_v = np.rint(uv[:, 1] * 1e4).astype(np.int64)
    # 以结构化数组排序去重
    keys = np.stack([corner_vi, key_u, key_v], axis=1)
    _, first, inverse = np.unique(keys, axis=0, return_index=True, return_inverse=True)
    out_vi = corner_vi[first]
    pos = V[out_vi].astype(np.float32)
    nor = vn[out_vi]
    tex = uv[first].astype(np.float32)
    idx = inverse.astype(np.int64)
    nverts, ntris = len(pos), len(f)
    print("glb mesh: %d unique verts, %d faces, height %.3fm, X %.3fm, Z %.3fm" % (nverts, ntris, pos[:, 1].max() - pos[:, 1].min(), pos[:, 0].max() - pos[:, 0].min(), pos[:, 2].max() - pos[:, 2].min()), flush=True)
    if idx.max() > 4294967295:
        raise RuntimeError("too many vertices")

    # ---- 二进制缓冲 ----
    binbuf = bytearray()
    views = []
    accessors = []

    def align4():
        while len(binbuf) % 4:
            binbuf.append(0)

    def add_view(raw, target=None):
        align4()
        off = len(binbuf)
        binbuf.extend(raw)
        bv = {"buffer": 0, "byteOffset": off, "byteLength": len(raw)}
        if target is not None:
            bv["target"] = target
        views.append(bv)
        return len(views) - 1

    vb = add_view(pos.tobytes(), 34962)
    accessors.append({"bufferView": vb, "componentType": 5126, "count": nverts, "type": "VEC3", "min": [float(x) for x in pos.min(axis=0)], "max": [float(x) for x in pos.max(axis=0)]})
    vb = add_view(nor.tobytes(), 34962)
    accessors.append({"bufferView": vb, "componentType": 5126, "count": nverts, "type": "VEC3"})
    vb = add_view(tex.tobytes(), 34962)
    accessors.append({"bufferView": vb, "componentType": 5126, "count": nverts, "type": "VEC2"})
    if nverts <= 65535:
        ib = idx.astype("<u2").tobytes(); comp = 5123
    else:
        ib = idx.astype("<u4").tobytes(); comp = 5125
    vb = add_view(ib, 34963)
    accessors.append({"bufferView": vb, "componentType": comp, "count": int(idx.size), "type": "SCALAR"})
    # 贴图
    views.append({"buffer": 0, "byteOffset": (len(binbuf) + 3) & ~3, "byteLength": len(base_jpg)})
    binbuf.extend(b"\0" * (((len(binbuf) + 3) & ~3) - len(binbuf))); binbuf.extend(base_jpg)
    views.append({"buffer": 0, "byteOffset": (len(binbuf) + 3) & ~3, "byteLength": len(normal_jpg)})
    binbuf.extend(b"\0" * (((len(binbuf) + 3) & ~3) - len(binbuf))); binbuf.extend(normal_jpg)
    while len(binbuf) % 4:
        binbuf.append(0)

    js = {
        "asset": {"version": "2.0", "generator": "WMRS tools/build_xinghui_glb.py (FBX2glTF 0.9.7 + PyMeshLab)"},
        "scene": 0,
        "scenes": [{"name": "Scene", "nodes": [0]}],
        "nodes": [{"name": "XinghuiYouth", "mesh": 0}],
        "meshes": [{"name": "XinghuiYouth", "primitives": [{"attributes": {"POSITION": 0, "NORMAL": 1, "TEXCOORD_0": 2}, "indices": 3, "material": 0, "mode": 4}]}],
        "materials": [{
            "name": "XinghuiYouthMat",
            "pbrMetallicRoughness": {"baseColorTexture": {"index": 0}, "metallicFactor": 0.0, "roughnessFactor": 0.82},
            "normalTexture": {"index": 1, "scale": 1.0},
            "doubleSided": False,
        }],
        "textures": [{"name": "baseColor", "sampler": 0, "source": 0}, {"name": "normal", "sampler": 0, "source": 1}],
        "samplers": [{"magFilter": 9729, "minFilter": 9987, "wrapS": 10497, "wrapT": 10497}],
        "images": [{"name": "xinghui_basecolor", "mimeType": "image/jpeg", "bufferView": len(views) - 2}, {"name": "xinghui_normal", "mimeType": "image/jpeg", "bufferView": len(views) - 1}],
        "accessors": accessors,
        "bufferViews": views,
        "buffers": [{"byteLength": len(binbuf)}],
    }
    json_bytes = json.dumps(js, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    while len(json_bytes) % 4:
        json_bytes += b" "
    total = 12 + 8 + len(json_bytes) + 8 + len(binbuf)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    with open(out_path, "wb") as fp:
        fp.write(struct.pack("<4sII", b"glTF", 2, total))
        fp.write(struct.pack("<II", len(json_bytes), 0x4E4F534A)); fp.write(json_bytes)
        fp.write(struct.pack("<II", len(binbuf), 0x004E4942)); fp.write(binbuf)
    print("wrote %s (%d bytes) | basecolor %d KB, normal %d KB" % (out_path, os.path.getsize(out_path), len(base_jpg) // 1024, len(normal_jpg) // 1024), flush=True)
    return {"tris": ntris, "verts": nverts, "bytes": os.path.getsize(out_path), "height": float(pos[:, 1].max()), "bbox": [float(x) for x in list(pos.min(axis=0)) + list(pos.max(axis=0))]}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--raw-glb", required=True, help="FBX2glTF 生成的中间 GLB")
    ap.add_argument("--out", default=os.path.join(ROOT, "game", "assets", "models", "players", "nan2.glb"))
    ap.add_argument("--target", type=int, default=24000)
    ap.add_argument("--height", type=float, default=1.72)
    ap.add_argument("--tex-size", type=int, default=1024)
    ap.add_argument("--npz", default="", help="可选：缓存/复用减面后的顶点数组")
    ap.add_argument("--no-normal-map", action="store_true")
    a = ap.parse_args()
    raw_js, raw_data, raw_bin = read_glb(a.raw_glb)
    if a.npz and os.path.isfile(a.npz):
        z = np.load(a.npz); v, f, wt = z["v"], z["f"], z["wt"]
        src_stats = {"srcVerts": int(z["srcVerts"]) if "srcVerts" in z else 0, "srcFaces": int(z["srcFaces"]) if "srcFaces" in z else 0}
    else:
        v, f, wt, sv, sf = decimate(a.raw_glb, a.target)
        src_stats = {"srcVerts": sv, "srcFaces": sf}
        if a.npz:
            np.savez(a.npz, v=v, f=f, wt=wt, srcVerts=sv, srcFaces=sf)
    # 贴图：material 0 的 baseColorTexture / normalTexture 对应的图像
    mat = raw_js["materials"][0]
    base_idx = mat["pbrMetallicRoughness"]["baseColorTexture"]["index"]
    norm_idx = mat["normalTexture"]["index"]
    base_raw = image_bytes(raw_js, raw_data, raw_bin, base_idx)
    norm_raw = image_bytes(raw_js, raw_data, raw_bin, norm_idx)
    im = Image.open(io.BytesIO(base_raw)).convert("RGB")
    if im.size[0] > a.tex_size:
        im = im.resize((a.tex_size, a.tex_size), Image.LANCZOS)
    bb = io.BytesIO(); im.save(bb, "JPEG", quality=88, optimize=True); base_jpg = bb.getvalue()
    if a.no_normal_map:
        normal_jpg = b""
    else:
        im2 = Image.open(io.BytesIO(norm_raw)).convert("RGB")
        if im2.size[0] > a.tex_size:
            im2 = im2.resize((a.tex_size, a.tex_size), Image.LANCZOS)
        bb = io.BytesIO(); im2.save(bb, "JPEG", quality=88, optimize=True); normal_jpg = bb.getvalue()
    if a.no_normal_map:
        raw_js["materials"][0].pop("normalTexture", None)
    stats = build_glb(a.out, v, f, wt, base_jpg, normal_jpg, a.height)
    stats.update(src_stats)
    print("STATS " + json.dumps(stats))


if __name__ == "__main__":
    main()
