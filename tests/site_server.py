"""Serve the public pages on loopback with the project's actual security policy."""
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread


@contextmanager
def serve(directory: str):
    root = Path(directory).resolve()
    policy = (root / "_headers").read_text(encoding="utf-8").split("\n\n")[0]
    headers = [line.strip().split(": ", 1) for line in policy.splitlines()[1:] if line.strip()]

    class Site(SimpleHTTPRequestHandler):
        extensions_map = {**SimpleHTTPRequestHandler.extensions_map,
                          ".mjs": "text/javascript", ".js": "text/javascript",
                          ".webp": "image/webp", ".woff2": "font/woff2"}

        def end_headers(self):
            for name, value in headers:
                self.send_header(name, value)
            super().end_headers()

        def do_GET(self):
            path = Path(self.translate_path(self.path)).resolve()
            if (not path.is_relative_to(root) or
                    any(part.startswith(".") and part != ".well-known"
                        for part in path.relative_to(root).parts)):
                self.send_error(403)
            elif not path.exists() or (path.is_dir() and not (path / "index.html").exists()):
                body = (root / "404.html").read_bytes()
                self.send_response(404)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
            else:
                super().do_GET()

        def log_message(self, *args):
            pass

    class Server(ThreadingHTTPServer):
        # The browser opens several connections at once on a cold navigation.
        request_queue_size = 64

    with Server(("127.0.0.1", 0), partial(Site, directory=str(root))) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f"http://127.0.0.1:{server.server_port}"
        finally:
            server.shutdown()
            thread.join()
