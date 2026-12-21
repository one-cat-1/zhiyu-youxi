#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
把 game/assets/models/players/manifest.json 与已就绪的 .glb 同步成浏览器可直接用 <script> 加载的文件：
  - manifest.js        ：window.AVATAR_MODELS = {...}（file:// 下也能立即知道哪些形象 ready）
  - <id>.embedded.js   ：window.WMRS_EMBEDDED_MODELS[id] = "<GLB base64>"（file:// 下绕过 Chromium 对本地 XHR 的 CORS 限制）
http(s) 访问时仍优先用 GLTFLoader 直接加载 .glb（保持最新）；只有 file:// 或 .glb 加载失败时才读取嵌入副本。
用法：python tools/sync_player_models.py
每次替换/新增 GLB 或修改 manifest.json 后运行一次。
"""
import base64
import io
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIR = os.path.join(ROOT, "game", "assets", "models", "players")
MANIFEST = os.path.join(DIR, "manifest.json")


def main():
    if not os.path.isfile(MANIFEST):
        print("缺少模型清单：", MANIFEST)
        return 1
    with io.open(MANIFEST, "r", encoding="utf-8") as f:
        data = json.load(f)
    models = data.get("models") or {}
    # 1) manifest.js：浏览器 classic script（支持 file://，不必 fetch JSON）
    js = "/* 自动生成：由 tools/sync_player_models.py 从 manifest.json 生成，请勿手工编辑 */\nwindow.AVATAR_MODELS = " + json.dumps(models, ensure_ascii=False, indent=2) + ";\n"
    with io.open(os.path.join(DIR, "manifest.js"), "w", encoding="utf-8", newline="\n") as f:
        f.write(js)
    print("已写入 manifest.js（%d 字节）" % len(js.encode("utf-8")))
    # 2) 每个 ready 且存在的 GLB → <id>.embedded.js
    ready_ids = []
    for aid, meta in models.items():
        if not isinstance(meta, dict) or not meta.get("ready"):
            continue
        fn = meta.get("file") or (aid + ".glb")
        gp = os.path.join(DIR, fn)
        if not os.path.isfile(gp):
            print("  [跳过] %s：清单标记 ready 但缺少 %s" % (aid, fn))
            continue
        raw = open(gp, "rb").read()
        b64 = base64.b64encode(raw).decode("ascii")
        out = '/* 自动生成：由 tools/sync_player_models.py 从 %s 生成，请勿手工编辑；修改模型后请重新同步 */\n' % fn
        out += 'window.WMRS_EMBEDDED_MODELS = window.WMRS_EMBEDDED_MODELS || {};\n'
        out += 'window.WMRS_EMBEDDED_MODELS[%s] = "%s";\n' % (json.dumps(aid), b64)
        outp = os.path.join(DIR, aid + ".embedded.js")
        with io.open(outp, "w", encoding="utf-8", newline="\n") as f:
            f.write(out)
        ready_ids.append(aid)
        print("已写入 %s（GLB %.1f KB → JS %.1f KB）" % (aid + ".embedded.js", len(raw) / 1024.0, len(out.encode("utf-8")) / 1024.0))
    print("完成：ready 模型 %s；file:// 单机/联机房主现在也能加载同一份真实 GLB。" % (", ".join(ready_ids) if ready_ids else "无"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
