"""Serve only the portable game at a stable, loopback-only origin."""
import sys
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

game = Path(__file__).resolve().with_name('Lumen-Veil.html')
if not game.is_file():
    game = game.parent.parent / 'portable' / game.name
html = game.read_bytes()
address = ('127.0.0.1', 37169)
host = '%s:%d' % address
url = 'http://' + host + '/'

class Game(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.headers.get('Host') != host or self.path != '/':
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(html)))
        self.send_header('X-Frame-Options', 'DENY')
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(html)

if __name__ == '__main__':
    with ThreadingHTTPServer(address, Game) as server:
        print('LUMEN VEIL', url, '  Ctrl+C to stop', flush=True)
        if '--no-open' not in sys.argv:
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
