#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
用腾讯混元3D（TokenHub Hy3D）根据工作台三视图裁剪出的正面图生成 4 个玩家 3D 模型（GLB），
并写入 game/assets/models/players/manifest.json 供游戏自动接入。
本脚本只负责调用混元3D与下载结果，不会在本地自行生成/伪造任何玩家模型。

准备：
  1. 在腾讯云 TokenHub 控制台创建 API Key：
     https://console.cloud.tencent.com/tokenhub/apikey
     （需要已开通混元生3D / TokenHub，账号余额或赠送积分可用）
  2. 任选一种方式提供 Key（不写入仓库）：
       set TENCENT_TOKENHUB_API_KEY=你的Key            （Windows CMD）
       $env:TENCENT_TOKENHUB_API_KEY="你的Key"          （PowerShell）
     或创建 tools/.hunyuan3d_key 文件，只写 Key 一行（已在 .gitignore 中忽略）。
  3. 运行：
       python tools/hunyuan3d_generate.py
     可选：
       python tools/hunyuan3d_generate.py --only nv1     只生成一个
       python tools/hunyuan3d_generate.py --model hy-3d-3.6-flash --face-count 30000
       python tools/hunyuan3d_generate.py --query-only   只查询上次未完成的任务并下载

接口（依据 2026-12 腾讯云 TokenHub《Hy3D 3.6 调用指南》）：
  提交：POST https://tokenhub.tencentmaas.com/v1/api/3d/submit   {"model": "...", "image_base64": "..."}
  查询：POST https://tokenhub.tencentmaas.com/v1/api/3d/query    {"model": "...", "id": "..."}
  鉴权：Authorization: Bearer <APIKEY>
说明：多视角 multi_view_images 要求正视图同时以可公网访问的 image_url 传入；本脚本使用官方同样支持的
      单图 image_base64（正面裁剪图，单边分辨率远小于 5000、远小于 6MB），无需上传图片到公网。
"""
import argparse
import base64
import json
import os
import sys
import time
import urllib.error
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "game", "assets", "models", "players")
CROP_DIR = os.path.join(ROOT, "玩家形象参考", "裁剪")
JOBS_FILE = os.path.join(ROOT, "tools", "hunyuan3d_jobs.json")
SUBMIT_URL = "https://tokenhub.tencentmaas.com/v1/api/3d/submit"
QUERY_URL = "https://tokenhub.tencentmaas.com/v1/api/3d/query"
AVATARS = [("nv1", "白裙小提琴手"), ("nv2", "薄荷色长笛手"), ("nan1", "紫衣长发客"), ("nan2", "银发白衣骑士")]


def log(*a):
    print(*a, flush=True)


def load_key():
    key = os.environ.get("TENCENT_TOKENHUB_API_KEY", "").strip()
    if not key:
        p = os.path.join(ROOT, "tools", ".hunyuan3d_key")
        if os.path.isfile(p):
            key = open(p, "r", encoding="utf-8-sig").read().strip()
    return key


def http_json(url, payload, key, timeout=90):
    data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    req = urllib.request.Request(url, data=data, method="POST", headers={
        "Authorization": "Bearer " + key,
        "Content-Type": "application/json",
        "Accept": "application/json",
    })
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            body = r.read().decode("utf-8", "replace")
            return r.status, json.loads(body) if body else {}
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", "replace")
        try:
            j = json.loads(body)
        except Exception:
            j = {"raw": body[:800]}
        return e.code, j


def load_jobs():
    try:
        return json.load(open(JOBS_FILE, "r", encoding="utf-8"))
    except Exception:
        return {}


def save_jobs(jobs):
    os.makedirs(os.path.dirname(JOBS_FILE), exist_ok=True)
    with open(JOBS_FILE, "w", encoding="utf-8") as f:
        json.dump(jobs, f, ensure_ascii=False, indent=2)


def load_manifest():
    p = os.path.join(OUT_DIR, "manifest.json")
    try:
        m = json.load(open(p, "r", encoding="utf-8"))
        if isinstance(m, dict) and isinstance(m.get("models"), dict):
            return m
    except Exception:
        pass
    return {"models": {}}


def save_manifest(m):
    os.makedirs(OUT_DIR, exist_ok=True)
    with open(os.path.join(OUT_DIR, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(m, f, ensure_ascii=False, indent=2)
    log("已更新模型清单：game/assets/models/players/manifest.json")
    # 同步生成 manifest.js 与 <id>.embedded.js（file:// 单机/联机房主也能加载真实 GLB）
    try:
        import sync_player_models
        sync_player_models.main()
    except Exception as e:
        log("提示：请手动运行 python tools/sync_player_models.py 以更新 file:// 下使用的嵌入式模型副本（%s）" % e)


def extract_error(j):
    if not isinstance(j, dict):
        return str(j)[:400]
    e = j.get("error") or j.get("Response", {}).get("Error") or j.get("message")
    if isinstance(e, dict):
        return e.get("message") or json.dumps(e, ensure_ascii=False)[:400]
    return str(e or json.dumps(j, ensure_ascii=False)[:400])


def submit(avatar_id, key, args):
    img = os.path.join(CROP_DIR, avatar_id + "_front.jpg")
    if not os.path.isfile(img):
        raise RuntimeError("缺少三视图正面裁剪：" + img)
    raw = open(img, "rb").read()
    if len(raw) > 4 * 1024 * 1024:
        raise RuntimeError("正面图超过 4MB，请先压缩：" + img)
    payload = {
        "model": args.model,
        "image_base64": base64.b64encode(raw).decode("ascii"),
        "generate_type": "Normal",
        "face_count": int(args.face_count),
        "face_strict_mode": False,
        "enable_pbr": False,
        "seam_less": False,
        "tex_res": args.tex_res,
        "tex_fmt": "jpeg",
        "bake_lighting": False,
    }
    status, j = http_json(SUBMIT_URL, payload, key)
    jid = j.get("id") or j.get("task_id") or ((j.get("data") or {}).get("id") if isinstance(j.get("data"), dict) else None)
    if status != 200 or not jid:
        raise RuntimeError("提交失败 HTTP %s：%s" % (status, extract_error(j)))
    return jid, j


def query(jid, key, model):
    status, j = http_json(QUERY_URL, {"model": model, "id": jid}, key)
    if status != 200:
        raise RuntimeError("查询失败 HTTP %s：%s" % (status, extract_error(j)))
    return j


def files_from_result(j):
    out = []
    if isinstance(j, dict):
        d = j.get("data")
        if isinstance(d, list):
            out.extend([x for x in d if isinstance(x, dict)])
        elif isinstance(d, dict):
            for k in ("files", "result", "outputs", "items"):
                if isinstance(d.get(k), list):
                    out.extend([x for x in d[k] if isinstance(x, dict)])
            if any(k in d for k in ("url", "type")):
                out.append(d)
        for k in ("files", "results", "outputs"):
            if isinstance(j.get(k), list):
                out.extend([x for x in j[k] if isinstance(x, dict)])
    return out


def download(url, dest, timeout=180):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 PerfectLifeAssetFetcher"})
    with urllib.request.urlopen(req, timeout=timeout) as r, open(dest, "wb") as f:
        while True:
            chunk = r.read(1024 * 256)
            if not chunk:
                break
            f.write(chunk)


def finish_avatar(avatar_id, j, key, manifest):
    files = files_from_result(j)
    glb = None
    for f in files:
        t = str(f.get("type") or f.get("format") or "").lower()
        u = str(f.get("url") or "")
        if t == "glb" or ".glb" in u.lower():
            glb = f; break
    if not glb or not glb.get("url"):
        raise RuntimeError("任务完成但响应里没有 GLB 文件。files=%s" % json.dumps(files, ensure_ascii=False)[:600])
    os.makedirs(OUT_DIR, exist_ok=True)
    dest = os.path.join(OUT_DIR, avatar_id + ".glb")
    log("  下载 GLB →", os.path.relpath(dest, ROOT), "(%s)" % glb.get("url", "")[:90])
    download(glb["url"], dest)
    size = os.path.getsize(dest)
    if size < 10000:
        raise RuntimeError("下载的 GLB 异常（%d 字节）" % size)
    prev = None
    for f in files:
        if f.get("preview_image_url"):
            prev = f.get("preview_image_url"); break
    prev_name = None
    if prev:
        try:
            ext = os.path.splitext(prev.split("?")[0])[1] or ".png"
            prev_name = avatar_id + "_preview" + ext
            download(prev, os.path.join(OUT_DIR, prev_name), timeout=60)
        except Exception as e:
            log("  （预览图下载失败，不影响模型接入）", e); prev_name = None
    try:
        with open(os.path.join(OUT_DIR, avatar_id + "_job.json"), "w", encoding="utf-8") as f:
            json.dump(j, f, ensure_ascii=False, indent=2)
    except Exception:
        pass
    manifest["models"][avatar_id] = {
        "ready": True, "file": avatar_id + ".glb", "bytes": size, "generator": "Tencent Hunyuan3D (TokenHub)",
        "model": j.get("model") or "hy-3d-3.6", "jobId": j.get("id") or "", "preview": prev_name, "generatedAt": int(time.time()),
    }
    save_manifest(manifest)
    log("  ✓ %s 模型就绪：%s（%.1f MB）" % (avatar_id, os.path.relpath(dest, ROOT), size / 1048576.0))


def main():
    ap = argparse.ArgumentParser(description="调用腾讯混元3D（TokenHub Hy3D）生成 4 个玩家形象 GLB 并接入游戏")
    ap.add_argument("--api-key", default="", help="TokenHub API Key（建议用环境变量 TENCENT_TOKENHUB_API_KEY，勿写进仓库）")
    ap.add_argument("--model", default="hy-3d-3.6", help="hy-3d-3.6（质量优先）或 hy-3d-3.6-flash（更快更便宜）")
    ap.add_argument("--face-count", type=int, default=40000, help="建议目标面数（游戏用低模较流畅；默认 40000）")
    ap.add_argument("--tex-res", default="2k", choices=["2k", "4k", "8k"])
    ap.add_argument("--only", default="", help="只处理某个形象 id：nv1/nv2/nan1/nan2")
    ap.add_argument("--query-only", action="store_true", help="不提交新任务，只查询已保存的任务 id")
    ap.add_argument("--mark-existing", action="store_true", help="已通过混元3D网页控制台手动生成并放好 GLB 时，仅登记到 manifest")
    ap.add_argument("--poll", type=int, default=5, help="轮询间隔秒数")
    ap.add_argument("--timeout", type=int, default=1500, help="等待单个任务的最长秒数")
    args = ap.parse_args()
    key = (args.api_key or load_key()).strip()
    if not key:
        log("================================================================")
        log("  尚未提供腾讯云 TokenHub API Key，无法调用混元3D。")
        log("  需要你操作：")
        log("   1) 打开 https://console.cloud.tencent.com/tokenhub/apikey 创建 API Key")
        log("      （账号需已开通 TokenHub / 混元生3D，并有可用积分；页面：")
        log("       https://console.cloud.tencent.com/tokenhub/creation?tab=3d ）")
        log("   2) 在 PowerShell 设置环境变量后重新运行本脚本：")
        log("        $env:TENCENT_TOKENHUB_API_KEY=\"你的Key\"")
        log("        python tools/hunyuan3d_generate.py")
        log("      或者把 Key 单独写入 tools/.hunyuan3d_key（此文件已被 .gitignore 忽略）")
        log("  也可以直接在混元3D控制台的 3D 创作页上传 玩家形象参考/裁剪/*_front.jpg，")
        log("  将下载的 GLB 依次保存为 game/assets/models/players/nv1.glb / nv2.glb / nan1.glb / nan2.glb，")
        log("  然后运行：python tools/hunyuan3d_generate.py --mark-existing")
        log("================================================================")
        return 2
    manifest = load_manifest()
    jobs = load_jobs()
    targets = [a for a in AVATARS if not args.only or a[0] == args.only]
    if args.mark_existing:
        for aid, name in targets:
            p = os.path.join(OUT_DIR, aid + ".glb")
            if os.path.isfile(p) and os.path.getsize(p) > 10000:
                manifest["models"][aid] = {"ready": True, "file": aid + ".glb", "bytes": os.path.getsize(p), "generator": "Tencent Hunyuan3D (TokenHub) / 控制台手动下载", "generatedAt": int(time.time())}
                log("✓ 标记已存在模型：", aid)
        save_manifest(manifest); return 0
    ok = True
    for aid, name in targets:
        log("\n=== 混元3D生成：%s（%s）===" % (name, aid))
        if manifest["models"].get(aid, {}).get("ready") and os.path.isfile(os.path.join(OUT_DIR, aid + ".glb")) and not args.query_only:
            log("  已有就绪模型，跳过（如需重生成请先备份并删除 game/assets/models/players/%s.glb 以及清单里的对应项）" % aid); continue
        jid = (jobs.get(aid) or {}).get("id")
        if not jid and not args.query_only:
            try:
                jid, res = submit(aid, key, args)
                jobs[aid] = {"id": jid, "model": args.model, "submittedAt": int(time.time())}; save_jobs(jobs)
                log("  已提交任务 id =", jid, " status =", res.get("status", "?"))
            except Exception as e:
                log("  ✗ 提交失败：", e); ok = False; continue
        elif not jid:
            log("  没有已保存的任务 id，跳过（去掉 --query-only 重新提交）"); continue
        else:
            log("  继续查询已保存任务 id =", jid)
        deadline = time.time() + args.timeout
        last_status = None
        while time.time() < deadline:
            try:
                j = query(jid, key, jobs.get(aid, {}).get("model", args.model))
            except Exception as e:
                log("  查询出错（稍后重试）：", e); time.sleep(args.poll); continue
            st = j.get("status") or (j.get("data") or {}).get("status") if isinstance(j.get("data"), dict) else j.get("status")
            if st != last_status:
                log("  任务状态：", st); last_status = st
            if st == "completed":
                try:
                    finish_avatar(aid, j, key, manifest); jobs[aid]["done"] = True; save_jobs(jobs)
                except Exception as e:
                    log("  ✗ 下载/接入失败：", e); ok = False
                break
            if st == "failed":
                log("  ✗ 任务失败：", extract_error(j)); jobs.pop(aid, None); save_jobs(jobs); ok = False; break
            time.sleep(max(2, args.poll))
        else:
            log("  ✗ 等待超时（任务 id 仍有效 24 小时，可稍后运行 --query-only 继续）"); ok = False
    log("\n完成。" + ("" if ok else "存在未完成/失败项，请查看上面的提示。"))
    if any(m.get("ready") for m in manifest["models"].values()):
        log("提示：刷新游戏（通过 开始联机.bat 或 http 服务打开）后，标题→玩家形象设置/联机大厅会显示「混元3D模型已接入」，队友在 3D 场景里将显示对应 GLB 模型。")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
