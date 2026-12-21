#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""MiMo-TTS 配音生成器（《完美人生：一号公寓》）

把游戏里所有进入语音系统的台词，用小米 MiMo 语音合成批量生成 mp3，
落盘到 assets/voice/，并写出 assets/voice/index.js（离线、file:// 可直接加载）。

流程（在仓库根目录依次执行）：
    node tools/voice_cast.mjs          # 1. 选角 + 导演提示 → assets/voice/lines.json / samples.json
    python tools/mimo_tts.py --design  # 2. voicedesign 生成 5 个主角的专属音色样本 → assets/voice/samples/<role>.mp3
    python tools/mimo_tts.py           # 3. 批量合成全部台词（预置音色 + 上面样本的 voiceclone）→ assets/voice/vXXXX_*.mp3 + index.js
    python tools/mimo_tts.py --check 12  # 4. 可选：用 mimo-v2.5-asr 抽查若干条，核对读出来的字与台词一致

常用参数：
    --list            只统计，不发请求
    --force           已存在的音频也重生成
    --only 0 --only 3 只处理指定 id（可重复）
    --jobs 4          并发请求数（默认 3）
    --limit N         最多处理多少条（调试）
    --check N         随机抽 N 条做 ASR 回读校验（不重生成）
    --design          只（重新）生成音色样本

密钥：只从环境变量 MIMO_API_KEY 或已被 .gitignore 的 tools/.mimo_key 读取，绝不写进仓库。
接口：POST https://api.xiaomimimo.com/v1/chat/completions （OpenAI 兼容）
    TTS：model = mimo-v2.5-tts（预置音色）/ mimo-v2.5-tts-voiceclone（样本克隆）/ mimo-v2.5-tts-voicedesign（样本生成）
         messages = [user: 导演提示(不朗读), assistant: 台词(含表演标签)]，audio = {format, voice}
    ASR：model = mimo-v2.5-asr，input_audio 传 data:audio/mpeg;base64,...
"""
import argparse
import base64
import json
import os
import random
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VOICE_DIR = os.path.join(ROOT, 'game', 'assets', 'voice')
SAMPLE_DIR = os.path.join(VOICE_DIR, 'samples')
LINES = os.path.join(VOICE_DIR, 'lines.json')
SAMPLES = os.path.join(VOICE_DIR, 'samples.json')
INDEX_JS = os.path.join(VOICE_DIR, 'index.js')
ENDPOINT = 'https://api.xiaomimimo.com/v1/chat/completions'


def load_key():
    key = (os.environ.get('MIMO_API_KEY') or '').strip()
    if key:
        return key
    p = os.path.join(ROOT, 'tools', '.mimo_key')
    if os.path.exists(p):
        with open(p, 'r', encoding='utf-8') as f:
            return f.read().strip()
    raise SystemExit('缺少 MiMo API Key：设置环境变量 MIMO_API_KEY，或写入 tools/.mimo_key（已被 .gitignore 忽略）')


def fnv1a(text):
    """与 js/voice.js 的 fnv1a 保持一致：对 UTF-8 字节做 32 位 FNV-1a。"""
    h = 0x811C9DC5
    for b in text.encode('utf-8'):
        h ^= b
        h = (h * 0x01000193) & 0xFFFFFFFF
    return '%08x' % h


def clip_name(entry):
    return 'v%04d_%s.mp3' % (entry['id'], fnv1a(entry['text'])[:8])


def post(body, key, timeout=180):
    data = json.dumps(body, ensure_ascii=False).encode('utf-8')
    req = urllib.request.Request(ENDPOINT, data=data, method='POST', headers={
        'api-key': key, 'Content-Type': 'application/json',
    })
    last = None
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return json.loads(r.read().decode('utf-8'))
        except urllib.error.HTTPError as e:
            detail = e.read().decode('utf-8', 'replace')[:300]
            last = 'HTTP %s %s' % (e.code, detail)
            if e.code in (400, 401, 403):
                break
        except Exception as e:  # 超时 / 断流 / 解析失败 → 退避重试
            last = '%s: %s' % (type(e).__name__, e)
        time.sleep(1.5 * (attempt + 1))
    raise RuntimeError(last or '未知错误')


def synth(key, entry, sample_path=None, fmt='mp3'):
    voice = entry['voice']
    if entry.get('model') == 'mimo-v2.5-tts-voiceclone':
        with open(sample_path, 'rb') as f:
            voice = 'data:audio/mpeg;base64,' + base64.b64encode(f.read()).decode('ascii')
    body = {
        'model': entry.get('model', 'mimo-v2.5-tts'),
        'messages': [
            {'role': 'user', 'content': entry['dir']},
            {'role': 'assistant', 'content': entry['say']},
        ],
        'audio': {'format': fmt, 'voice': voice},
    }
    payload = post(body, key)
    audio = (payload['choices'][0]['message'].get('audio') or {}).get('data')
    if not audio:
        raise RuntimeError('响应无音频数据：' + json.dumps(payload, ensure_ascii=False)[:300])
    return base64.b64decode(audio)


def design_samples(key, force=False):
    with open(SAMPLES, 'r', encoding='utf-8') as f:
        samples = json.load(f)
    os.makedirs(SAMPLE_DIR, exist_ok=True)
    for s in samples:
        p = os.path.join(SAMPLE_DIR, s['role'] + '.mp3')
        if os.path.exists(p) and os.path.getsize(p) > 600 and not force:
            print('[样本已存在] %-6s %s' % (s['role'], os.path.basename(p)))
            continue
        body = {
            'model': 'mimo-v2.5-tts-voicedesign',
            'messages': [
                {'role': 'user', 'content': s['desc']},
                {'role': 'assistant', 'content': s['text']},
            ],
            'audio': {'format': 'mp3'},
        }
        payload = post(body, key)
        b64 = (payload['choices'][0]['message'].get('audio') or {}).get('data')
        if not b64:
            raise RuntimeError('音色样本生成失败：' + json.dumps(payload, ensure_ascii=False)[:300])
        audio = base64.b64decode(b64)
        with open(p, 'wb') as f:
            f.write(audio)
        print('[音色样本] %-6s %-10s %6.1fKB  %s' % (s['role'], s['voice'], len(audio) / 1024.0, s['desc'][:24]))
    return samples


def write_index(lines):
    """台词原文 → 文件映射（键就是游戏里那句台词，逐字一致；值带 FNV 校验）。"""
    idx = {}
    for e in lines:
        idx[e['text']] = {'f': clip_name(e), 'h': fnv1a(e['text']), 'r': e.get('role', '')}
    js = ('/* 由 tools/mimo_tts.py 生成，请勿手改。\n'
          '   台词原文 → 配音文件（assets/voice/<f>）；h 为 text 的 FNV-1a(UTF-8) 校验；r 为角色（narrator=旁白，客户端据此静音旁白）。 */\n'
          'window.GameVoiceIndex = ' + json.dumps(idx, ensure_ascii=False, separators=(',', ':')) + ';\n')
    with open(INDEX_JS, 'w', encoding='utf-8', newline='\n') as f:
        f.write(js)


def asr(key, path, lang='zh'):
    with open(path, 'rb') as f:
        data = 'data:audio/mpeg;base64,' + base64.b64encode(f.read()).decode('ascii')
    body = {'model': 'mimo-v2.5-asr', 'messages': [{'role': 'user', 'content': [
        {'type': 'input_audio', 'input_audio': {'data': data}}]}], 'asr_options': {'language': lang}}
    p = post(body, key)
    return p['choices'][0]['message'].get('content') or ''


def norm(s):
    import re
    return re.sub(r'[^\u4e00-\u9fffA-Za-z0-9]', '', s)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--list', action='store_true')
    ap.add_argument('--design', action='store_true')
    ap.add_argument('--force', action='store_true')
    ap.add_argument('--only', action='append', type=int, default=None)
    ap.add_argument('--jobs', type=int, default=3)
    ap.add_argument('--limit', type=int, default=0)
    ap.add_argument('--check', type=int, default=0, help='随机抽 N 条用 ASR 回读校验')
    args = ap.parse_args()

    os.makedirs(SAMPLE_DIR, exist_ok=True)
    with open(LINES, 'r', encoding='utf-8') as f:
        lines = json.load(f)

    if args.design:
        design_samples(load_key(), args.force)
        return

    if args.check:
        key = load_key()
        rnd = random.Random(20261221)
        picks = rnd.sample(lines, min(args.check, len(lines)))
        if args.only is not None:
            picks = [e for e in lines if e['id'] in args.only]
        bad = 0
        for e in picks:
            p = os.path.join(VOICE_DIR, clip_name(e))
            if not os.path.exists(p):
                print('[缺文件] #%d %s' % (e['id'], clip_name(e)))
                bad += 1
                continue
            got = asr(key, p)
            a, b = norm(e['say']), norm(got)
            # 按「回读到的字有多少出现在台词里」粗判（ASR 标点/数字写法与原文不同属正常）
            sb, sa = set(b), set(a)
            ratio = len(sb & sa) / max(1, len(sb))
            flag = 'OK  ' if ratio >= 0.85 else 'DIFF'
            if ratio < 0.85:
                bad += 1
            print('%s #%3d [%s/%s] 字重合 %.0f%%\n    原文:%s\n    回读:%s' % (flag, e['id'], e['role'], e['mood'], ratio * 100, e['say'].replace('\n', ' ')[:60], got.replace('\n', ' ')[:60]))
        print('抽查 %d 条，可疑 %d 条' % (len(picks), bad))
        return

    todo = []
    for e in lines:
        if args.only is not None and e['id'] not in args.only:
            continue
        p = os.path.join(VOICE_DIR, clip_name(e))
        if os.path.exists(p) and os.path.getsize(p) > 600 and not args.force:
            continue
        todo.append(e)
    if args.limit:
        todo = todo[:args.limit]
    if args.list:
        print('总条目 %d，待生成 %d，已就绪 %d' % (len(lines), len(todo), len(lines) - len(todo)))
        return
    if not todo:
        write_index(lines)
        print('全部已存在，index.js 已刷新：%d 条' % len(lines))
        return

    key = load_key()
    done = [0]
    fails = []

    def work(e):
        p = os.path.join(VOICE_DIR, clip_name(e))
        sample_path = os.path.join(SAMPLE_DIR, e['sample'] + '.mp3') if e.get('sample') else None
        try:
            if sample_path and not os.path.exists(sample_path):
                raise RuntimeError('缺少音色样本 ' + sample_path + '，请先运行 --design')
            audio = synth(key, e, sample_path)
            tmp = p + '.part'
            with open(tmp, 'wb') as f:
                f.write(audio)
            os.replace(tmp, p)
            done[0] += 1
            print('[%3d/%3d] #%3d %-6s %6.1fKB %s' % (done[0], len(todo), e['id'], e['voice'], len(audio) / 1024.0, e['say'][:24].replace('\n', ' ')), flush=True)
            return True
        except Exception as ex:  # noqa
            fails.append((e['id'], str(ex)))
            print('[失败] #%d %s' % (e['id'], ex), flush=True)
            return False

    with ThreadPoolExecutor(max_workers=max(1, args.jobs)) as pool:
        list(pool.map(work, todo))

    write_index(lines)
    miss = [e for e in lines if not os.path.exists(os.path.join(VOICE_DIR, clip_name(e)))]
    print('完成：本次成功 %d，失败 %d，仍缺 %d / 共 %d；index.js 已写出' % (done[0], len(fails), len(miss), len(lines)))
    if fails:
        sys.exit(2)


if __name__ == '__main__':
    main()
