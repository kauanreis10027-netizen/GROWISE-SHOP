"""Servidor estático com fallback de SPA (equivalente ao rewrite da Vercel). Uso: python3 tests/serve.py <pasta> <porta>"""
import http.server
import os
import sys
from functools import partial

ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else 'dist-local')
PORT = int(sys.argv[2]) if len(sys.argv) > 2 else 4173


class SPAHandler(http.server.SimpleHTTPRequestHandler):
    def send_head(self):
        path = self.translate_path(self.path.split('?', 1)[0])
        if not os.path.exists(path) or (os.path.isdir(path) and not os.path.exists(os.path.join(path, 'index.html'))):
            self.path = '/index.html'
        return super().send_head()

    def log_message(self, *args):
        pass


if __name__ == '__main__':
    handler = partial(SPAHandler, directory=ROOT)
    http.server.ThreadingHTTPServer(('127.0.0.1', PORT), handler).serve_forever()
