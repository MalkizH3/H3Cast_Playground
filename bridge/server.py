from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json, hmac, time
from .session import Session


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def send(self, status, payload, kind="application/json"):
        self.send_response(status)
        self.send_header("Content-Type", kind)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header(
            "Content-Security-Policy",
            "frame-ancestors 'none'; base-uri 'none'; object-src 'none'",
        )
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def do_GET(self):
        if (
            self.headers.get("Host") != self.server.host
            or self.path != "/" + self.server.link.web + "/"
        ):
            return self.send(404, b"{}")
        self.server.link.last = time.monotonic()
        self.send(200, self.server.page.read_bytes(), "text/html; charset=utf-8")

    def do_POST(self):
        link = self.server.link
        if self.headers.get("Host") != self.server.host:
            return self.send(403, b"{}")
        if self.headers.get_content_type() != "application/json":
            return self.send(415, b"{}")
        if (
            self.path.startswith("/" + link.web + "/")
            and self.headers.get("Origin") == "http://" + self.server.host
        ):
            role = "web"
        elif (
            self.path.startswith("/engine/")
            and self.headers.get("Origin") is None
            and hmac.compare_digest(
                self.headers.get("Authorization", ""), "Bearer " + link.native
            )
        ):
            role = "engine"
        else:
            return self.send(403, b"{}")
        try:
            n = int(self.headers.get("Content-Length", "0"))
            if not 0 < n <= 2000000:
                raise ValueError("size")
            data = json.loads(self.rfile.read(n))
            if not isinstance(data, dict):
                raise ValueError("body")
            route = self.path.split("/")[-1]
            installation = self.server.installation
            if role == "web" and route in (
                "practice",
                "practice-status",
                "practice-cancel",
            ):
                arena = self.server.arena
                if arena is None:
                    return self.send(409, b"{}")
                if route == "practice":
                    arena.start(data)
                elif route == "practice-cancel":
                    arena.cancel.set()
                result = arena.status()
            elif role == "web" and route == "archives":
                result = installation.archives() if installation else []
            elif role == "web" and route == "slice" and installation:
                chunk = installation.read(data["name"], data["start"], data["end"])
                return self.send(200, chunk, "application/octet-stream")
            else:
                result = link.dispatch(role, route, data)
                if role == "web" and route == "ping" and installation:
                    result["game"] = installation.status()
        except (
            OSError,
            TypeError,
            ValueError,
            KeyError,
            IndexError,
            AttributeError,
            RecursionError,
        ):
            return self.send(422, b"{}")
        self.send(200, json.dumps(result).encode())


def create(page, installation=None, arena=None):
    srv = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    srv.host = "127.0.0.1:" + str(srv.server_port)
    srv.link = Session()
    srv.arena = arena
    srv.page = page
    srv.installation = installation
    return srv
