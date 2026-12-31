"""ResearchDrills desktop inference for Windows x64. Python 3.10+ stdlib only."""

import argparse
import contextlib
import hashlib
import http.client
import json
import os
from pathlib import Path
import platform
import secrets
import socket
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import subprocess
import sys
import threading
import time
import webbrowser
from zipfile import ZipFile

SITE = "https://researchdrills-live.suppleblimp128.chatgpt.site"
LAN = "http://127.0.0.1:8787"
HOST = "127.0.0.1"
PORT = 17847
MODEL = "Qwen3-4B-Instruct-2507-Q4_K_M.gguf"
MODEL_SHA = "3605803b982cb64aead44f6c1b2ae36e3acdb41d8e46c8a94c6533bc4c67e597"
MODEL_SIZE = 2497281120
MODEL_URL = ("https://huggingface.co/unsloth/Qwen3-4B-Instruct-2507-GGUF/resolve/"
             "a06e946bb6b655725eafa393f4a9745d460374c9/" + MODEL)
BUILD = "b13852"
ARCHIVE = f"llama-{BUILD}-bin-win-cpu-x64.zip"
RUNTIME_SHA = "d3d98dda9616ec12ae3da1640e3b677a84c7945a8c1b79fcd5b937a61e8969d8"
RUNTIME_URL = f"https://github.com/ggml-org/llama.cpp/releases/download/{BUILD}/{ARCHIVE}"
CACHE = Path(os.environ.get("LOCALAPPDATA", Path.home())) / "ResearchDrills" / "AI"
HIDDEN = getattr(subprocess, "CREATE_NO_WINDOW", 0)


def digest(path):
    h = hashlib.sha256()
    with path.open("rb") as data:
        for block in iter(lambda: data.read(2**20), b""):
            h.update(block)
    return h.hexdigest()


def obtain(cache, name, url, checksum):
    path = cache / name
    if path.is_file():
        if digest(path) != checksum:
            raise ValueError("Unexpected checksum for " + name + ". Check the cache directory.")
        return path
    part = cache / (name + ".part")
    if part.is_symlink() or path.is_symlink():
        raise ValueError("Invalid cache location")
    print("Downloading", name, flush=True)
    curl = Path(os.environ["SystemRoot"]) / "System32" / "curl.exe"
    args = [str(curl), "--proto", "=https", "--proto-redir", "=https", "-fL",
            "--connect-timeout", "25", "--retry", "3", "--max-time", "5400",
            "--continue-at", "-", "-o", str(part), url]
    if subprocess.run(args, check=False).returncode:
        raise ValueError("Download interrupted. Run again to resume.")
    if digest(part) != checksum:
        raise ValueError("Download did not verify. Check the .part file in the cache.")
    part.rename(path)
    return path


def setup(cache):
    if platform.system() != "Windows" or platform.machine().lower() not in ("amd64", "x86_64"):
        raise ValueError("This local bundle needs Windows x64. You can also use the web AI mode.")
    cache.mkdir(parents=True, exist_ok=True)
    print("Model cache:", cache, flush=True)
    archive = obtain(cache, ARCHIVE, RUNTIME_URL, RUNTIME_SHA)
    model = obtain(cache, MODEL, MODEL_URL, MODEL_SHA)
    binary = cache / BUILD
    binary.mkdir(exist_ok=True)
    # Only use the inference executable and its libraries from the verified build.
    with ZipFile(archive) as z:
        for entry in z.infolist():
            name = entry.filename
            if name != Path(name).name or not (name == "llama-server.exe" or name.endswith(".dll")
                                                 or name.upper().startswith("LICENSE")):
                continue
            dest = binary / name
            if dest.is_symlink():
                raise ValueError("Invalid runtime path")
            blob = z.read(entry)
            if not dest.is_file() or digest(dest) != hashlib.sha256(blob).hexdigest():
                dest.write_bytes(blob)
    exe = binary / "llama-server.exe"
    if not exe.is_file() or model.stat().st_size != MODEL_SIZE:
        raise ValueError("Incomplete runtime")
    return exe, model


def item_schema(rows):
    string = {"type": "string", "minLength": 1}
    fields = {
        "quote": {"type": "string", "enum": [row["text"] for row in rows]},
        "question": string, "correct": string,
        "distractors": {"type": "array", "minItems": 2, "maxItems": 2, "items": string},
        "why": string,
    }
    return {"type": "object", "properties": fields, "required": list(fields),
            "additionalProperties": False}


TOPICS = ["aim", "design", "finding", "scope", "nextTest"]


def schema(rows, focus, count):
    if (not isinstance(focus, dict) or len(focus) != count
            or any(topic not in TOPICS for topic in focus)):
        raise ValueError
    fields = {}
    for topic in TOPICS:
        if topic not in focus:
            continue
        indices = focus[topic]
        if (not isinstance(indices, list) or not 1 <= len(indices) <= 5
                or any(type(i) is not int or not 1 <= i <= len(rows) for i in indices)):
            raise ValueError
        fields[topic] = item_schema([rows[i - 1] for i in indices])
    return {"type": "object", "properties": fields, "required": list(fields),
            "additionalProperties": False}


def payload(obj):
    """Only accept the quiz contract. No URLs, tools, paths or runtime options."""
    if not isinstance(obj, dict) or obj.get("model") != "qwen3-4b-local":
        raise ValueError
    count, messages = obj.get("count"), obj.get("messages")
    if type(count) is not int or count not in (1, 5) or not isinstance(messages, list) or len(messages) != 2:
        raise ValueError
    for msg, role, limit in zip(messages, ["system", "user"], [2600, 6800]):
        if (not isinstance(msg, dict) or set(msg) != {"role", "content"} or msg["role"] != role
                or not isinstance(msg["content"], str) or not 1 <= len(msg["content"]) <= limit):
            raise ValueError
    evidence = json.loads(messages[1]["content"])
    if not isinstance(evidence, dict):
        raise ValueError
    rows = evidence.get("excerpts")
    if not isinstance(rows, list) or not 3 <= len(rows) <= 28:
        raise ValueError
    for i, row in enumerate(rows, 1):
        if (not isinstance(row, dict) or row.get("id") != i or set(row) != {"id", "text"}
                or not isinstance(row["text"], str) or not 1 <= len(row["text"]) <= 330):
            raise ValueError
    if sum(len(r["text"]) for r in rows) > 4200:
        raise ValueError
    return {"model": "rd-quiz", "messages": messages, "stream": False,
            "max_tokens": 3200 if count == 5 else 850, "temperature": .32 if count == 5 else .66,
            "response_format": {"type": "json_schema", "json_schema": {
                "name": "quiz", "strict": True, "schema": schema(rows, evidence.get("focus"), count)}}}


def call(port, auth, body=None, timeout=3):
    conn = http.client.HTTPConnection(HOST, port, timeout=timeout)
    headers = {"Authorization": "Bearer " + auth, "Content-Type": "application/json"}
    try:
        if body is None:
            conn.request("GET", "/health", headers=headers)
        else:
            data = json.dumps(body, ensure_ascii=False).encode("utf-8")
            conn.request("POST", "/v1/chat/completions", data, headers)
        res = conn.getresponse()
        if res.status != 200:
            raise OSError("Inference unavailable")
        return json.loads(res.read(350001))
    finally:
        conn.close()


def lifetime(child):
    """Make the OS stop this private worker if the launcher window is closed."""
    if os.name != "nt":
        return lambda: None
    import ctypes as c
    from ctypes import wintypes as w

    class ExtendedLimits(c.Structure):
        _fields_ = [
            ("process_time", c.c_int64), ("job_time", c.c_int64), ("flags", w.DWORD),
            ("min_ram", c.c_size_t), ("max_ram", c.c_size_t), ("active_limit", w.DWORD),
            ("affinity", c.c_size_t), ("priority", w.DWORD), ("scheduling", w.DWORD),
            ("io", c.c_uint64 * 6), ("memory_limits", c.c_size_t * 4),
        ]

    kernel = c.WinDLL("kernel32", use_last_error=True)
    kernel.CreateJobObjectW.argtypes = [w.LPVOID, w.LPCWSTR]
    kernel.CreateJobObjectW.restype = w.HANDLE
    kernel.SetInformationJobObject.argtypes = [w.HANDLE, c.c_int, w.LPVOID, w.DWORD]
    kernel.AssignProcessToJobObject.argtypes = [w.HANDLE, w.HANDLE]
    kernel.CloseHandle.argtypes = [w.HANDLE]
    job = kernel.CreateJobObjectW(None, None)
    if not job:
        raise c.WinError(c.get_last_error())
    info = ExtendedLimits()
    info.flags = 0x00002000  # JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE
    if (not kernel.SetInformationJobObject(job, 9, c.byref(info), c.sizeof(info))
            or not kernel.AssignProcessToJobObject(job, int(child._handle))):
        code = c.get_last_error()
        kernel.CloseHandle(job)
        raise c.WinError(code)
    return lambda: kernel.CloseHandle(job)


def infer(exe, model, request, gone=lambda: False):
    # One request per process, no disk cache, no tools, no remaining model after use.
    with socket.socket() as place:
        place.bind((HOST, 0))
        port = place.getsockname()[1]
    auth = secrets.token_hex(32)
    env = {k: v for k, v in os.environ.items()
           if k.upper() in ("SYSTEMROOT", "WINDIR", "TEMP", "TMP", "USERPROFILE", "LOCALAPPDATA")}
    env["LLAMA_API_KEY"] = auth
    args = [str(exe), "--host", HOST, "--port", str(port), "--model", str(model),
            "--alias", "rd-quiz", "--offline", "--no-webui", "--no-slots", "--parallel", "1",
            "--no-warmup", "--no-cache-prompt", "--log-disable", "--ctx-size", "9216",
            "--threads", str(min(8, max(1, (os.cpu_count() or 4) // 2)))]
    child = subprocess.Popen(args, cwd=exe.parent, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                             stderr=subprocess.DEVNULL, env=env, creationflags=HIDDEN)
    try:
        release = lifetime(child)
    except Exception:
        child.kill()
        child.wait()
        raise
    stopped = threading.Event()

    def watch():
        deadline = time.monotonic() + 465
        while not stopped.wait(.4):
            if gone() or time.monotonic() > deadline:
                with contextlib.suppress(OSError):
                    child.kill()
                return
    thread = threading.Thread(target=watch, daemon=True)
    thread.start()
    try:
        for _ in range(360):
            if child.poll() is not None:
                raise OSError("Local model did not start")
            try:
                if call(port, auth).get("status") == "ok":
                    break
            except (OSError, http.client.HTTPException, ValueError):
                pass
            time.sleep(.2)
        else:
            raise TimeoutError
        response = call(port, auth, request, 450)
        choice = response["choices"][0]
        return {"choices": [{"message": {"content": choice["message"]["content"]},
                             "finish_reason": choice.get("finish_reason", "stop")}]}
    finally:
        stopped.set()
        if child.poll() is None:
            child.kill()
        release()
        child.wait()
        thread.join(2)


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def valid(self):
        return (self.path == "/api/quiz" and self.headers.get("Host") == f"{HOST}:{self.server.server_port}"
                and self.headers.get("Origin") in (SITE, LAN)
                and not self.headers.get("Authorization")
                and self.client_address[0] == HOST)

    def reply(self, status, result=None):
        if not self.valid():
            self.send_error(403)
            return
        data = json.dumps(result, ensure_ascii=False).encode("utf-8") if result else b""
        self.send_response(status)
        self.send_header("Access-Control-Allow-Origin", self.headers["Origin"])
        self.send_header("Vary", "Origin")
        self.send_header("Access-Control-Allow-Methods", "POST")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Private-Network", "true")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        if data:
            self.wfile.write(data)

    def do_GET(self):
        if (self.headers.get("Host") != f"{HOST}:{self.server.server_port}" or self.path != "/ready"
                or self.headers.get("Origin") or self.client_address[0] != HOST):
            return self.send_error(403)
        self.send_response(200)
        self.send_header("Content-Type", "text/plain")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(b"ResearchDrills/1")

    def do_OPTIONS(self):
        self.reply(204)

    def do_POST(self):
        if not self.valid():
            return self.send_error(403)
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not (0 < length <= 36000 and self.headers.get_content_type() == "application/json"):
                raise ValueError
            self.connection.settimeout(10)
            task = payload(json.loads(self.rfile.read(length)))
        except (ValueError, RecursionError, OSError):
            return self.reply(400)
        if not self.server.busy.acquire(blocking=False):
            return self.reply(429)

        def disconnected():
            import select
            try:
                ready = select.select([self.connection], [], [], 0)[0]
                return bool(ready) and not self.connection.recv(1, socket.MSG_PEEK)
            except OSError:
                return True

        try:
            started = time.monotonic()
            print("Drafting", len(task["response_format"]["json_schema"]["schema"]["properties"]),
                  "question(s) on this computer...", flush=True)
            result = self.server.inference(task, disconnected)
            self.reply(200, result)
            print("Completed in %d s." % round(time.monotonic() - started), flush=True)
        except (OSError, ValueError, IndexError, KeyError, TypeError, http.client.HTTPException):
            print("Draft cancelled or unavailable.", flush=True)
            with contextlib.suppress(OSError):
                self.reply(503)
        finally:
            self.server.busy.release()
            self.server.last = time.monotonic()


class Server(ThreadingHTTPServer):
    allow_reuse_address = False
    def __init__(self, port, inference):
        self.busy = threading.Lock()
        self.last = time.monotonic()
        self.inference = inference
        super().__init__((HOST, port), Handler)
        self.timeout = 2

    def handle_error(self, *args):
        pass


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--prepare", action="store_true", help="Verify and prepare the portable model without starting it")
    p.add_argument("--no-browser", action="store_true", help="Do not open the quiz editor automatically")
    args = p.parse_args()
    url = SITE + "/?lang=zh#paper/local"
    if not args.no_browser and not args.prepare:
        probe = http.client.HTTPConnection(HOST, PORT, timeout=2)
        try:
            probe.request("GET", "/ready")
            res = probe.getresponse()
            if res.status == 200 and res.read(40) == b"ResearchDrills/1":
                print("ResearchDrills is already running. Open", url)
                webbrowser.open(url)
                return
        except (OSError, http.client.HTTPException):
            pass
        finally:
            probe.close()
    exe, model = setup(CACHE)
    if args.prepare:
        print("Ready.")
        return
    try:
        server = Server(PORT, lambda task, stopped: infer(exe, model, task, stopped))
    except OSError:
        raise ValueError(f"Local port {PORT} is in use. Check the existing launcher or close it and retry.")
    print("Open", url, flush=True)
    print("Only this computer can use the local model. Close this window or press Ctrl+C to stop.", flush=True)
    if not args.no_browser:
        webbrowser.open(url)
    with server:
        while server.busy.locked() or time.monotonic() - server.last < 7200:
            server.handle_request()


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        pass
    except (ValueError, OSError) as error:
        print("Could not start the local model.", error, file=sys.stderr)
        sys.exit(1)
