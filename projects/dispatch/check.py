import json, os, socket, subprocess, tempfile, time, threading, uuid
from http.server import HTTPServer, BaseHTTPRequestHandler
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import HTTPError

calls = []
class Sink(BaseHTTPRequestHandler):
    def do_POST(self):
        ticket = json.loads(self.rfile.read(int(self.headers['Content-Length'])))['ticket']
        assert ticket['id'] == self.headers['Idempotency-Key']
        calls.append(ticket['id'])
        self.send_response(self.server.code)
        self.end_headers()

server = HTTPServer(('127.0.0.1',0), Sink)
threading.Thread(target=server.serve_forever, daemon=True).start()
with socket.socket() as sock:
    sock.bind(('127.0.0.1',0))
    port = sock.getsockname()[1]
url = f'http://127.0.0.1:{port}'

def api(path, body=None, expected=200):
    req = Request(url+path, None if body is None else json.dumps(body).encode(),
                  {'Content-Type':'application/json'})
    try:
        with urlopen(req, timeout=5) as r:
            assert r.status == expected, r.status
            return json.loads(r.read() or b'null')
    except HTTPError as e:
        assert e.code == expected, e.code

def wait(path, state, attempts):
    for _ in range(120):
        row = api(path)
        if row['state']==state and row['attempts']==attempts:
            return
        time.sleep(.08)
    raise AssertionError(row)

def start():
    global proc
    proc = subprocess.Popen(['dotnet','bin/Debug/net10.0/Dispatch.dll','--urls',url],
        cwd=Path(__file__).parent, env={**os.environ,'DISPATCH_DB':folder+'/test.db',
        'Receiver':f'http://127.0.0.1:{server.server_port}/events',
        'Logging__LogLevel__Default':'Warning'})
    for _ in range(150):
        if proc.poll() is not None:
            raise RuntimeError('startup')
        try:
            with socket.create_connection(('127.0.0.1',port),timeout=.1):
                return
        except OSError:
            time.sleep(.08)
    raise TimeoutError()

def stop():
    proc.terminate()
    proc.wait()

with tempfile.TemporaryDirectory() as folder:
    try:
        server.code = 503
        start()
        ticket = dict(id=str(uuid.uuid4()),subject='Delivery test')
        path = '/deliveries/'+ticket['id']
        api('/tickets',ticket,202)
        wait(path,'pending',1)
        stop()
        server.code = 204
        start()
        wait(path,'sent',2)
        api('/tickets',ticket)
        api('/tickets',dict(ticket,subject='Changed'),409)
        api(path+'/retry',{},409)
        assert calls == [ticket['id']]*2
        print('PASS restart, recovery, idempotency')
        server.code = 503
        ticket['id'] = str(uuid.uuid4())
        path = '/deliveries/'+ticket['id']
        api('/tickets',ticket,202)
        wait(path,'dead',4)
        server.code = 204
        api(path+'/retry',{},202)
        wait(path,'sent',1)
        assert calls.count(ticket['id'])==5
        print('PASS retry limit and manual retry')
        server.code = 400
        ticket['id'] = str(uuid.uuid4())
        api('/tickets',ticket,202)
        wait('/deliveries/'+ticket['id'],'dead',1)
        print('PASS permanent error')
    finally:
        stop()
        server.shutdown()
        server.server_close()
