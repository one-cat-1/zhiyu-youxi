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
import uuid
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
published = {}      # pid -> Client：已发布「等待附近设备匹配」的主机，未进入房间前可被 quickJoin 直接配对
DISCOVERY_MAGIC = "wmrs-lan-discover"
DISCOVERY_VERSION = 1
CONFIG = {"port": 8787, "discover_port": 8787, "discover_enabled": True}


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
        self.avatar = "nv1"
        self.advertise = None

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
    return [{"id": c.pid, "name": c.name, "avatar": c.avatar, "slot": i} for i, c in enumerate(room["clients"].values())]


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
    with rooms_lock:
        if pid in published and published.get(pid) is client:
            published.pop(pid, None)
        for k in [k for k, v in published.items() if v is client]:
            published.pop(k, None)
        client.advertise = None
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


def local_ipv4_addresses():
    """本机可被局域网访问的 IPv4 地址（排除回环、链路本地、Clash 虚拟网卡段）。"""
    ips = []
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ip = info[4][0]
            if ip.startswith("127.") or ip.startswith("169.254.") or ip.startswith("0."):
                continue
            if ip.startswith("198.18.") or ip.startswith("198.19."):
                continue
            if ip not in ips:
                ips.append(ip)
    except Exception:
        pass
    if not ips:
        try:
            s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
            s.settimeout(0.2)
            s.connect(("10.255.255.255", 1))
            ip = s.getsockname()[0]
            s.close()
            if ip and not ip.startswith("127.") and not ip.startswith("198.18.") and not ip.startswith("198.19."):
                ips.append(ip)
        except Exception:
            pass
    return ips


def usable_peer_ip(ip):
    """过滤回环/链路本地/Clash 等虚拟网卡来源，避免把虚拟地址当成局域网设备地址。"""
    if not ip:
        return False
    return not (ip.startswith("127.") or ip.startswith("169.254.") or ip.startswith("0.") or ip.startswith("198.18.") or ip.startswith("198.19."))


def build_device_info(self_flag=False, host_hint=None):
    """当前服务器的可发现信息：设备名、HTTP端口、正在等待附近匹配的玩家、可加入的未满房间。"""
    name = socket.gethostname() or "未知设备"
    mac = uuid.getnode()
    device_id = "%s-%s" % (name, ("%012x" % mac)[-6:])
    with rooms_lock:
        hosts = []
        for pid, c in published.items():
            if c.room is None and c.advertise:
                hosts.append({"id": pid, "name": c.advertise.get("name") or c.name, "avatar": c.advertise.get("avatar") or c.avatar or "nv1"})
        open_rooms = []
        for code, room in rooms.items():
            cs = list(room["clients"].values())
            if 0 < len(cs) < MAX_CLIENTS_PER_ROOM:
                open_rooms.append({"code": code, "room": code, "hostName": cs[0].name, "hostAvatar": cs[0].avatar or "nv1", "players": len(cs)})
    ips = local_ipv4_addresses()
    if host_hint:
        host = host_hint
    else:
        host = ips[0] if ips else "127.0.0.1"
    return {"wmrs": DISCOVERY_MAGIC, "v": DISCOVERY_VERSION, "kind": "info", "device": name, "id": device_id,
            "port": CONFIG["port"], "host": host, "addresses": ips, "hosts": hosts, "rooms": open_rooms, "self": bool(self_flag)}


def discovery_probe(timeout=1.1):
    """向局域网广播 UDP 探测，收集附近运行 server.py 的设备的应答。"""
    if not CONFIG["discover_enabled"] or CONFIG["discover_port"] <= 0:
        return []
    nonce = os.urandom(8).hex()
    targets = {"255.255.255.255", "127.0.0.1"}
    for ip in local_ipv4_addresses():
        parts = ip.split(".")
        if len(parts) == 4:
            targets.add(".".join(parts[:3] + ["255"]))
    probe = json.dumps({"wmrs": DISCOVERY_MAGIC, "v": DISCOVERY_VERSION, "kind": "probe", "nonce": nonce}).encode("utf-8")
    replies = []
    seen = set()
    s = None
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.setsockopt(socket.SOL_SOCKET, socket.SO_BROADCAST, 1)
        s.bind(("0.0.0.0", 0))
        s.settimeout(0.08)
        deadline = time.time() + timeout
        next_send = 0.0
        while time.time() < deadline:
            now = time.time()
            if now >= next_send:
                for t in targets:
                    try:
                        s.sendto(probe, (t, CONFIG["discover_port"]))
                    except Exception:
                        pass
                next_send = now + 0.26
            try:
                data, addr = s.recvfrom(65535)
            except socket.timeout:
                continue
            except OSError:
                break
            try:
                msg = json.loads(data.decode("utf-8"))
            except Exception:
                continue
            if not isinstance(msg, dict) or msg.get("wmrs") != DISCOVERY_MAGIC or msg.get("kind") != "reply":
                continue
            if msg.get("nonce") != nonce:
                continue
            key = "%s:%s" % (msg.get("id", ""), msg.get("port", 0))
            if key in seen:
                continue
            seen.add(key)
            msg.pop("nonce", None)
            msg["kind"] = "info"
            if addr and addr[0] and usable_peer_ip(addr[0]):
                msg["host"] = addr[0]
            elif not msg.get("host"):
                msg["host"] = (msg.get("addresses") or ["127.0.0.1"])[0]
            msg["self"] = False
            replies.append(msg)
    except Exception:
        pass
    finally:
        if s is not None:
            try:
                s.close()
            except Exception:
                pass
    return replies


def discovery_responder(sock):
    """UDP 发现应答线程：收到合法的 LAN 探测后回复本机信息（同机多开时也兼容）。"""
    while True:
        try:
            data, addr = sock.recvfrom(4096)
        except socket.timeout:
            continue
        except OSError:
            break
        try:
            msg = json.loads(data.decode("utf-8"))
        except Exception:
            continue
        if not isinstance(msg, dict) or msg.get("wmrs") != DISCOVERY_MAGIC or msg.get("v") != DISCOVERY_VERSION or msg.get("kind") != "probe":
            continue
        try:
            reply = build_device_info(self_flag=False)
            reply["kind"] = "reply"
            reply["nonce"] = msg.get("nonce", "")
            if addr and addr[0] and usable_peer_ip(addr[0]):
                reply["host"] = addr[0]
            else:
                ips = reply.get("addresses") or []
                reply["host"] = ips[0] if ips else (reply.get("host") or "127.0.0.1")
            sock.sendto(json.dumps(reply, ensure_ascii=False).encode("utf-8"), addr)
        except Exception:
            pass


def handle_ws_message(client, raw):
    try:
        msg = json.loads(raw)
    except Exception:
        return
    if not isinstance(msg, dict):
        return
    t = msg.get("type")
    if t == "publish":
        # 主机发布「可被附近设备发现并一键匹配」；服务器在 LAN 探测应答中列出
        name = str(msg.get("name") or client.name or "玩家")[:16]
        avatar = str(msg.get("avatar") or "nv1")[:24]
        with rooms_lock:
            if client.room:
                out = (False, "已在房间中")
            else:
                if not client.pid:
                    client.pid = safe_pid()
                client.name = name; client.avatar = avatar
                client.advertise = {"name": name, "avatar": avatar}
                published[client.pid] = client
                out = (True, client.pid)
        if out[0]:
            client.send({"type": "published", "ok": True, "id": out[1]})
        else:
            client.send({"type": "error", "code": "IN_ROOM", "message": out[1]})
        return
    if t == "unpublish":
        with rooms_lock:
            published.pop(client.pid, None)
            client.advertise = None
        client.send({"type": "unpublished"})
        return
    if t == "quickJoin":
        # 附近设备一键匹配：把请求者与目标服务器上正在发布等待的主机直接配进同一个房间，无需房间号
        with rooms_lock:
            candidates = [(pid, c) for pid, c in published.items() if c.room is None and c.advertise and c is not client]
            target_id = str(msg.get("targetId") or "")
            if target_id:
                preferred = [(pid, c) for pid, c in candidates if pid == target_id]
                if preferred:
                    candidates = preferred
            if not candidates:
                out = (None, None, None)
            else:
                host_pid, host_client = candidates[0]
                code = None
                for _ in range(40):
                    c = "".join(random.choice("ABCDEFGHJKLMNPQRSTUVWXYZ23456789") for _ in range(4))
                    if c not in rooms:
                        code = c; break
                if not code:
                    client.send({"type": "error", "code": "SERVER_FULL", "message": "暂时无法分配房间，请稍后重试"}); return
                # 清理请求者可能残留的发布身份
                published.pop(client.pid, None)
                for k in [k for k, v in published.items() if v is client]:
                    published.pop(k, None)
                client.pid = safe_pid(); client.name = str(msg.get("name") or "玩家")[:16]; client.avatar = str(msg.get("avatar") or "nv1")[:24]
                client.advertise = None; client.room = code
                host_client.room = code; host_client.advertise = None; published.pop(host_pid, None)
                rooms[code] = {"clients": {host_pid: host_client, client.pid: client}, "created": time.time(), "quick": True}
                out = (code, host_client, client.pid)
        if not out[0]:
            client.send({"type": "error", "code": "NO_MATCH", "message": "附近没有正在等待匹配的玩家。请让对方加你为好友后开启「让附近电脑找到我」，或使用房间号加入。条件：对方也运行本游戏并在联机大厅点「让附近设备找到我」。"})
            return
        code, host_client, guest_pid = out
        host_client.send({"type": "joined", "room": code, "id": host_client.pid, "slot": 0, "name": host_client.name})
        client.send({"type": "joined", "room": code, "id": guest_pid, "slot": 1, "name": client.name})
        broadcast_room(code)
        host_client.send({"type": "quickMatched", "room": code, "role": "host"})
        client.send({"type": "quickMatched", "room": code, "role": "guest"})
        return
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
            for k in [k for k, v in published.items() if v is client]:
                published.pop(k, None)
            client.pid = safe_pid(); client.name = str(msg.get("name") or "玩家")[:16]; client.avatar = str(msg.get("avatar") or "nv1")[:24]; client.advertise = None; client.room = code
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
            for k in [k for k, v in published.items() if v is client]:
                published.pop(k, None)
            client.pid = safe_pid(); client.name = str(msg.get("name") or "玩家")[:16]; client.avatar = str(msg.get("avatar") or "nv1")[:24]; client.advertise = None; client.room = code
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
        if msg.get("avatar"): client.avatar = str(msg.get("avatar"))[:24]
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
        if path == "/api/discover":
            # 附近设备发现：本机信息 + 局域网 UDP 广播探测到的其它 server.py 实例
            host_hint = None
            try:
                h = (self.headers.get("Host") or "").strip()
                if h:
                    host_hint = h.split("]")[0].strip("[]") if h.startswith("[") else h.rsplit(":", 1)[0] if ":" in h else h
            except Exception:
                host_hint = None
            self_info = build_device_info(self_flag=True, host_hint=host_hint)
            devices = [self_info]
            try:
                for d in discovery_probe():
                    if d.get("id") == self_info.get("id") and int(d.get("port") or 0) == int(self_info.get("port") or 0):
                        continue
                    # 同机多开测试时其它端口的实例也保留为独立设备
                    d["self"] = False
                    d["host"] = d.get("host") or (d.get("addresses") or ["127.0.0.1"])[0]
                    devices.append(d)
            except Exception:
                pass
            result = {"ok": True, "device": self_info.get("device"), "port": CONFIG["port"], "discoverPort": CONFIG["discover_port"], "devices": devices, "time": int(time.time())}
            self._send(200, json.dumps(result, ensure_ascii=False).encode("utf-8"), "application/json; charset=utf-8", extra={"Access-Control-Allow-Origin": "*"}); return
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
    ap.add_argument("--discover-port", type=int, default=None, help="附近设备发现 UDP 端口（默认与 --port 相同）")
    ap.add_argument("--no-discover", action="store_true", help="关闭附近设备广播发现（不影响房间号联机）")
    args = ap.parse_args()
    CONFIG["port"] = args.port
    CONFIG["discover_port"] = args.discover_port if args.discover_port is not None else args.port
    CONFIG["discover_enabled"] = not args.no_discover
    udp_sock = None
    if CONFIG["discover_enabled"] and CONFIG["discover_port"] > 0:
        try:
            udp_sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
            udp_sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            try:
                udp_sock.setsockopt(socket.SOL_SOCKET, socket.SO_BROADCAST, 1)
            except Exception:
                pass
            udp_sock.bind(("0.0.0.0", CONFIG["discover_port"]))
            udp_sock.settimeout(0.5)
            threading.Thread(target=discovery_responder, args=(udp_sock,), daemon=True).start()
        except Exception as e:
            try:
                if udp_sock is not None: udp_sock.close()
            except Exception:
                pass
            udp_sock = None
            print("  [提示] UDP 发现端口 %d 绑定失败（%s），附近设备自动搜索不可用；房间号联机仍可用。" % (CONFIG["discover_port"], e))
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
    if udp_sock is not None:
        print("  附近设备：   UDP 发现端口 %d 已开启" % CONFIG["discover_port"])
    print("  玩法 1（推荐）：打开「联机模式 · 双人」→ 一方点「让附近设备找到我」，另一方点「搜索附近设备」后一键匹配。")
    print("  玩法 2（房间号）：创建房间得到 4 位房间号，另一位玩家输入房间号加入。")
    print("  按 Ctrl+C 关闭服务器。")
    print("============================================================")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\n服务器已关闭")
    finally:
        try:
            if udp_sock is not None: udp_sock.close()
        except Exception:
            pass
        httpd.server_close()


if __name__ == "__main__":
    main()
