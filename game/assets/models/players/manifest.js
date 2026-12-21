/* 自动生成：由 tools/sync_player_models.py 从 manifest.json 生成，请勿手工编辑 */
window.AVATAR_MODELS = {
  "nv2": {
    "ready": true,
    "file": "nv2.glb",
    "bytes": 1807948,
    "generator": "用户提供并绑定骨骼动作的 huajian-girl.glb（THREE.GLTFExporter r180）→ 游戏优化（Blender 4.2 减面/重展开 UV/烘焙底色）",
    "model": "荷花少女（用户骨骼动作版）",
    "tris": 21821,
    "verts": 24941,
    "joints": 8,
    "bones": [
      "Hips",
      "Spine",
      "UpperLeg.R",
      "LowerLeg.R",
      "Foot.R",
      "UpperLeg.L",
      "LowerLeg.L",
      "Foot.L"
    ],
    "animations": [
      "Idle",
      "Walk",
      "Run",
      "Jump",
      "CrouchIdle",
      "CrouchWalk"
    ],
    "animationDurations": {
      "Idle": 4.167,
      "Walk": 0.75,
      "Run": 0.5,
      "Jump": 1.042,
      "CrouchIdle": 2.083,
      "CrouchWalk": 0.875
    },
    "sourceZip": "玩家形象参考/形象2 荷花少女/3d模型/荷花少女已做骨骼和动作可复用.zip",
    "sourceGlb": "玩家形象参考/形象2 荷花少女/3d模型/荷花少女已做骨骼和动作可复用.zip!/可复用模型/huajian-girl.glb",
    "generatedAt": 1797854015,
    "notes": "保留用户原始 8 骨骼（Hips/Spine/双腿）与 6 段动画；原始约 99.7 万三角面/46.8MB，减面到 21,821 三角面/1.81MB；统一身高 1.58m（原 1.19m）；重新展开 UV 并烘焙原 2048 底色到 1024 JPEG；重嵌单材质（roughness 0.85 / metallic 0）。"
  },
  "nan2": {
    "ready": true,
    "file": "nan2.glb",
    "bytes": 2410100,
    "generator": "用户新增「星辉少年」静态高精 FBX（EYeN6Uv8UYl1kD2sZQAG5.fbx，129MB / 约 199.8 万三角面）→ FBX2glTF v0.9.7 → tools/build_xinghui_glb.py（PyMeshLab 两段式减面 / 法线重算 / 1024 底色 + 法线重嵌）",
    "model": "星辉少年（用户新增 3D 模型 · 静态高精版）",
    "tris": 24000,
    "verts": 61870,
    "height": 1.72,
    "joints": 0,
    "bones": [],
    "animations": [],
    "animationDurations": {},
    "sourceFbx": "玩家形象参考/形象4 星辉少年/3 d模型/EYeN6Uv8UYl1kD2sZQAG5.fbx",
    "generatedAt": 1797926400,
    "notes": "用户新增 3D 模型的静态网格版：原 FBX 只含 1 个 Mesh、无 Deformer、无 AnimationStack、无骨骼；保留原楔形 UV 与 2048 底色/法线贴图（重嵌为 1024 JPEG）；24,000 三角面 / 61,870 顶点 / 2.41MB；统一身高 1.72m、脚底 y=0、水平居中、面朝 +Z；roughness 0.82 / metallic 0。游戏内无骨骼动画，用程序化步伐 / 蹲姿 / 跳跃驱动。"
  }
};
