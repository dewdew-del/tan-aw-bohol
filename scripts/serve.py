"""Local preview on http://localhost:5173. Unlike `python -m http.server`, browsers always check for newer files,
so an old style.css can't get mixed with a new map.js."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()


if __name__ == '__main__':
    root = Path(__file__).resolve().parent.parent
    ThreadingHTTPServer(('127.0.0.1', 5173), partial(Handler, directory=str(root))).serve_forever()
