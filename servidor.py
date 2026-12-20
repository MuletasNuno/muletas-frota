"""Servidor para utilização local ou numa rede privada de confiança."""
import json
import secrets
import sqlite3
import sys
import socket
import os
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

os.umask(0o077)
ROOT = Path(__file__).resolve().parent
DATA = ROOT / 'dados'
DATA.mkdir(mode=0o700, exist_ok=True)
DATABASE = DATA / 'frota.sqlite'
KEY = DATA / 'acesso.txt'
if not KEY.exists():
    KEY.write_text(secrets.token_hex(24))
password = KEY.read_text().strip()
if not password:
    sys.exit('Chave de acesso vazia.')
network = '--rede' in sys.argv
port = int(os.getenv('PORT', '8766' if network else '8765'))
empty = dict(vehicles=[], items=[], history=[])
with sqlite3.connect(DATABASE) as db:
    db.execute('CREATE TABLE IF NOT EXISTS estado (id INTEGER PRIMARY KEY, versao INTEGER, dados TEXT)')
    db.execute('INSERT OR IGNORE INTO estado VALUES (1,0,?)', (json.dumps(empty),))


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args):
        super().__init__(*args, directory=str(ROOT / 'site'))

    def end_headers(self):
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('X-Frame-Options', 'DENY')
        self.send_header('Referrer-Policy', 'no-referrer')
        self.send_header('Content-Security-Policy',
                         "default-src 'self'; style-src 'self' 'unsafe-inline'; "
                         "script-src 'self' 'unsafe-inline'; object-src 'none'; "
                         "base-uri 'none'; frame-ancestors 'none'; form-action 'self'")
        super().end_headers()

    def send_head(self):
        public = {'/', '/index.html', '/style.css', '/app.js', '/cores.js', '/sw.js',
                  '/logo.png', '/192.png', '/512.png', '/app.webmanifest'}
        if self.path.split('?')[0] not in public:
            return self.send_error(404)
        return super().send_head()

    def reply(self, status, value):
        body = json.dumps(value).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        if self.path != '/api' or self.headers.get('Content-Type') != 'application/json':
            return self.send_error(400)
        host = self.headers.get('Host', '')
        origin = self.headers.get('Origin')
        if origin and origin != 'http://' + host:
            return self.send_error(403)
        local = not network and self.client_address[0] == '127.0.0.1' and host in (
            f'localhost:{port}', f'127.0.0.1:{port}')
        if not local and not secrets.compare_digest(
                self.headers.get('Authorization', '').encode(), password.encode()):
            return self.reply(401, 'Introduza a chave indicada no computador.')
        try:
            size = int(self.headers.get('Content-Length', '0'))
            if not 0 < size <= 10000000:
                return self.reply(413, 'Pedido demasiado grande.')
            request = json.loads(self.rfile.read(size))
            with sqlite3.connect(DATABASE) as db:
                if 'data' in request:
                    data = request['data']
                    if not all(isinstance(data[k], list) for k in empty):
                        raise ValueError()
                    # Impede que um telemóvel substitua alterações feitas noutro ecrã.
                    changed = db.execute(
                        'UPDATE estado SET versao=versao+1, dados=? WHERE id=1 AND versao=?',
                        (json.dumps(data, ensure_ascii=False), request['version']))
                    if not changed.rowcount:
                        return self.reply(409, 'Dados alterados noutro dispositivo. Atualize a página e repita.')
                version, raw = db.execute('SELECT versao,dados FROM estado').fetchone()
            self.reply(200, dict(version=version, data=json.loads(raw)))
        except (ValueError, KeyError, TypeError):
            self.reply(400, 'Dados inválidos.')
        except sqlite3.Error:
            self.reply(500, 'Erro na base de dados. Verifique o espaço livre.')


if __name__ == '__main__':
    server = ThreadingHTTPServer(('0.0.0.0' if network else '127.0.0.1', port), Handler)
    print(f'Computador → http://localhost:{port}')
    if network:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
            try:
                sock.connect(('192.0.2.1', 80))
                print(f'Telemóvel → http://{sock.getsockname()[0]}:{port}')
            except OSError:
                print(f'Use o IP local do computador e a porta {port}')
        print("Consulte a chave no ficheiro dados/acesso.txt")
    if '--abrir' in sys.argv:
        import webbrowser
        webbrowser.open(f'http://localhost:{port}')
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        server.server_close()
