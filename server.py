#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
完美人生：一号公寓 — 零依赖双人联机服务器（Python 3 标准库）
用法：
    python server.py                # http://127.0.0.1:8787/  仅本机（两个浏览器标签即可双开测试）
    python server.py --host 0.0.0.0 # 局域网内另一台电脑可访问 http://<本机局域网IP>:8787/
功能：静态文件服务 + 极简 WebSocket 房间（每房 2 人）转发。
不保存任何游戏存档/聊天记录到磁盘，房间为空即回收。
"""
import argparse
import base64
import hashlib
import json
import os
import random
import socket
import struct
import sys
import threading
import time
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.abspath(__file__))
WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"
MAX_CLIENTS_PER_ROOM = 2
MAX_MSG_BYTES = 3 * 1024 * 1024

MIME = {
    ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".png": "image/png",
    ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml",
    ".ico": "image/x-icon", ".glb": "model/gltf-binary", ".gltf": "model/gltf+json", ".bin": "application/octet-stream",
    ".mp3": "audio/mpeg", ".wav": "audio/wav", ".ogg": "audio/ogg", ".mp4": "video/mp4", ".woff2": "font/woff2",
    ".txt": "text/plain; charset=utf-8", ".md": "text/markdown; charset=utf-8",
}

rooms = {}          # code -> {"clients": {pid: Client}, "created": ts}
rooms_lock = threading.Lock()


def ws_encode(data):
    if isinstance(data, str):
        data = data.encode("utf-8")
    header = bytearray([0x81])
    n = len(data)
    if n < 126:
        header.append(n)
    elif n < 65536:
        header.append(126)
        header += struct.pack("!H", n)
    else:
        header.append(127)
        header += struct.pack("!Q", n)
    return bytes(header) + data


class Client:
    def __init__(self, sock, addr):
        self.sock = sock
        self.addr = addr
        self.lock = threading.Lock()
        self.room = None
        self.pid = None
        self.name = "玩家"

    def send(self, obj):
        try:
            payload = json.dumps(obj, ensure_ascii=False, separators=(",", ":"))
            with self.lock:
                self.sock.sendall(ws_encode(payload))
        except Exception:
            pass

    def close(self):
        try:
            self.sock.shutdown(socket.SHUT_RDWR)
        except Exception:
            pass
        try:
            self.sock.close()
        except Exception:
            pass


def safe_pid():
    return "p" + "".join(random.choice("abcdefghijklmnopqrstuvwxyz0123456789") for _ in range(8))


def room_players(room):
    return [{"id": c.pid, "name": c.name, "slot": i} for i, c in enumerate(room["clients"].values())]


def broadcast_room(code):
    with rooms_lock:
        room = rooms.get(code)
        if not room:
            return
        clients = list(room["clients"].values())
        players = room_players(room)
    for c in clients:
        c.send({"type": "room", "room": code, "players": players, "you": c.pid})


def leave_room(client, notify=True):
    code, pid, name = client.room, client.pid, client.name
    if not code:
        return
    client.room = None
    peer = None
    with rooms_lock:
        room = rooms.get(code)
        if room and pid in room["clients"]:
            del room["clients"][pid]
            if room["clients"]:
                peer = list(room["clients"].values())[0]
            else:
                rooms.pop(code, None)
    if peer is not None and notify:
        peer.send({"type": "peerLeft", "id": pid, "name": name})


def handle_ws_message(client, raw):
    try:
        msg = json.loads(raw)
    except Exception:
        return
    if not isinstance(msg, dict):
        return
    t = msg.get("type")
    if t == "create":
        with rooms_lock:
            # 清理空房
            for k in [k for k, v in rooms.items() if not v["clients"]]:
                rooms.pop(k, None)
            if len(rooms) > 500:
                client.send({"type": "error", "message": "服务器房间过多，请稍后再试"}); return
            code = None
            for _ in range(40):
                c = "".join(random.choice("ABCDEFGHJKLMNPQRSTUVWXYZ23456789") for _ in range(4))
                if c not in rooms:
                    code = c; break
            if not code:
                client.send({"type": "error", "message": "无法分配房间号"}); return
            client.pid = safe_pid(); client.name = str(msg.get("name") or "玩家")[:16]; client.room = code
            rooms[code] = {"clients": {client.pid: client}, "created": time.time()}
        client.send({"type": "joined", "room": code, "id": client.pid, "slot": 0, "name": client.name})
        broadcast_room(code)
        return
    if t == "join":
        code = str(msg.get("room") or "").upper().strip()
        with rooms_lock:
            room = rooms.get(code)
            if not room:
                client.send({"type": "error", "code": "NO_ROOM", "message": "房间不存在或已关闭"}); return
            if len(room["clients"]) >= MAX_CLIENTS_PER_ROOM:
                client.send({"type": "error", "code": "FULL", "message": "房间已满（双人联机最多 2 人）"}); return
            client.pid = safe_pid(); client.name = str(msg.get("name") or "玩家")[:16]; client.room = code
            slot = len(room["clients"])
            room["clients"][client.pid] = client
        client.send({"type": "joined", "room": code, "id": client.pid, "slot": slot, "name": client.name})
        broadcast_room(code)
        return
    if t == "ping":
        client.send({"type": "pong", "ts": msg.get("ts")}); return
    if not client.room:
        client.send({"type": "error", "code": "NO_ROOM", "message": "尚未加入房间"}); return
    # 房间内其余消息全部原样转发给另一名玩家（附带 from 信息）
    if t == "chat":
        msg["text"] = str(msg.get("text") or "")[:300]
    if t in ("name", "profile"):
        client.name = str(msg.get("name") or client.name)[:16]
        broadcast_room(client.room)
        if t == "name":
            return
        # profile 继续转发给队友，让大厅/游戏内同步昵称与形象
    out = dict(msg); out["from"] = client.pid; out["fromName"] = client.name; out["serverTs"] = int(time.time() * 1000)
    with rooms_lock:
        room = rooms.get(client.room)
        targets = [c for p, c in room["clients"].items() if p != client.pid] if room else []
    for c in targets:
        c.send(out)


def recv_exact(sock, n):
    buf = b""
    while len(buf) < n:
        chunk = sock.recv(n - len(buf))
        if not chunk:
            raise ConnectionError("closed")
        buf += chunk
    return buf


def ws_read_frame(sock):
    h = recv_exact(sock, 2)
    b1, b2 = h[0], h[1]
    opcode = b1 & 0x0F
    masked = b2 & 0x80
    ln = b2 & 0x7F
    if ln == 126:
        ln = struct.unpack("!H", recv_exact(sock, 2))[0]
    elif ln == 127:
        ln = struct.unpack("!Q", recv_exact(sock, 8))[0]
    if ln > MAX_MSG_BYTES:
        raise ConnectionError("frame too large")
    mask = recv_exact(sock, 4) if masked else None
    data = recv_exact(sock, ln) if ln else b""
    if masked:
        data = bytes(b ^ mask[i % 4] for i, b in enumerate(data))
    return opcode, data


def ws_loop(client):
    sock = client.sock
    sock.settimeout(90)  # 心跳超时：90 秒没有任何消息则断开
    try:
        while True:
            try:
                opcode, data = ws_read_frame(sock)
            except socket.timeout:
                break
            if opcode == 8:  # close
                try:
                    with client.lock: sock.sendall(b"\x88\x00")
                except Exception:
                    pass
                break
            if opcode == 9:  # ping -> pong
                try:
                    with client.lock: sock.sendall(bytes([0x8A, len(data)]) + data if len(data) < 126 else b"")
                except Exception:
                    pass
                continue
            if opcode == 10:
                continue
            if opcode in (1, 2):
                try:
                    handle_ws_message(client, data.decode("utf-8"))
                except Exception as e:
                    try: client.send({"type": "error", "message": "消息处理失败: %s" % e})
                    except Exception: pass
    except Exception:
        pass
    finally:
        leave_room(client)
        client.close()


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    server_version = "PerfectLifeCoop/1.0"

    def log_message(self, fmt, *args):
        if os.environ.get("COOP_QUIET") == "1":
            return
        ip = "?"
        try: ip = self.client_address[0]
        except Exception: pass
        sys.stderr.write("[%s] [%s] %s\n" % (time.strftime("%H:%M:%S"), ip, fmt % args))

    def _send(self, code, body=b"", ctype="text/plain; charset=utf-8", extra=None):
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        if extra:
            for k, v in extra.items(): self.send_header(k, v)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def do_HEAD(self): self.do_GET()

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        path = urllib.parse.unquote(parsed.path)
        if path == "/api/health":
            self._send(200, json.dumps({"ok": True, "rooms": len(rooms), "time": int(time.time())}).encode("utf-8"), "application/json; charset=utf-8"); return
        if path == "/api/whoami":
            # 手机/局域网连接自检：手机浏览器打开 http://<电脑IP>:8787/api/whoami 能看到 JSON 就说明网络已通
            self._send(200, json.dumps({"ok": True, "yourIp": self.client_address[0], "serverIp": self.connection.getsockname()[0], "ua": (self.headers.get("User-Agent") or "")[:160]}, ensure_ascii=False).encode("utf-8"), "application/json; charset=utf-8"); return
        if path == "/phone":
            html = ('<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
                    '<title>手机已连上电脑</title><style>body{background:#08111a;color:#e8efe9;font-family:sans-serif;padding:28px;line-height:1.8}'
                    'a{display:inline-block;margin-top:18px;padding:14px 26px;background:#7fd0c0;color:#06201c;border-radius:8px;font-weight:700;text-decoration:none;font-size:20px}'
                    'code{color:#ffd79a}</style></head><body><h1>✓ 手机已连上电脑</h1><p>你打开的是手机自检页，网络是通的。</p>'
                    '<p>接下来点下面的按钮打开游戏（横屏、竖屏都可，建议横屏）。</p><a href="/">打开《完美人生：一号公寓》</a>'
                    '<p style="margin-top:26px;color:#9fb3b8">如果不能打开游戏，请把这行字发回给电脑：<code>连上了自检页</code></p></body></html>')
            self._send(200, html.encode("utf-8"), "text/html; charset=utf-8"); return
        if path == "/ws" or self.headers.get("Upgrade", "").lower() == "websocket":
            key = self.headers.get("Sec-WebSocket-Key")
            if not key:
                self._send(400, b"missing Sec-WebSocket-Key"); return
            accept = base64.b64encode(hashlib.sha1((key + WS_GUID).encode("ascii")).digest()).decode("ascii")
            self.wfile.write(("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + accept + "\r\n\r\n").encode("ascii"))
            self.wfile.flush()
            self.close_connection = True
            client = Client(self.connection, self.client_address)
            ws_loop(client)
            return
        if path == "/":
            path = "/index.html"
        # 禁止访问隐藏/备份/服务端源码目录，只允许静态游戏资源
        rel = path.lstrip("/").replace("\\", "/")
        first = rel.split("/")[0].lower()
        if first in ("backup-v1", "backup-v2-pre-growth", "backup-v3-pre-coop", "tests", "server.py", ".git"):
            self._send(403, "禁止访问".encode("utf-8")); return
        full = os.path.abspath(os.path.join(ROOT, rel))
        if not full.startswith(ROOT + os.sep) and full != ROOT:
            self._send(403, b"forbidden"); return
        if not os.path.isfile(full):
            self._send(404, b"not found"); return
        try:
            with open(full, "rb") as f: data = f.read()
        except Exception:
            self._send(500, b"read error"); return
        ext = os.path.splitext(full)[1].lower()
        self._send(200, data, MIME.get(ext, "application/octet-stream"))


def main():
    ap = argparse.ArgumentParser(description="完美人生：一号公寓 双人联机服务器")
    ap.add_argument("--host", default="127.0.0.1", help="监听地址；局域网联机请用 0.0.0.0")
    ap.add_argument("--port", type=int, default=8787)
    args = ap.parse_args()
    httpd = ThreadingHTTPServer((args.host, args.port), Handler)
    httpd.daemon_threads = True
    print("============================================================")
    print("  完美人生：一号公寓 · 双人联机服务器已启动")
    print("  本机访问：   http://127.0.0.1:%d/" % args.port)
    if args.host == "0.0.0.0":
        try:
            lan = socket.gethostbyname(socket.gethostname())
            print("  局域网访问： http://%s:%d/" % (lan, args.port))
        except Exception:
            pass
    print("  玩法：第一位玩家点「联机模式 · 双人」→ 创建房间得到 4 位房间号；")
    print("        第二位玩家用同一网址打开，点「联机模式 · 双人」→ 输入房间号加入。")
    print("  按 Ctrl+C 关闭服务器。")
    print("============================================================")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\n服务器已关闭")
    finally:
        httpd.server_close()


if __name__ == "__main__":
    main()
