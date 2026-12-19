import json, os, socket, sqlite3, subprocess, tempfile, time, uuid
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from threading import Barrier
from urllib.request import Request, urlopen
from urllib.error import HTTPError

root = Path(__file__).resolve().parent
with socket.socket() as sock:
    sock.bind(("127.0.0.1", 0))
    port = sock.getsockname()[1]
url = f"http://127.0.0.1:{port}"

def post(key, seat=42):
    body = json.dumps(dict(seat=seat, requestId=key)).encode()
    req = Request(url+"/bookings", body, {"Content-Type":"application/json"})
    try:
        with urlopen(req, timeout=15) as result:
            return result.status
    except HTTPError as error:
        return error.code

with tempfile.TemporaryDirectory() as folder:
    db = str(Path(folder)/"test.db")
    process = subprocess.Popen(
        ["dotnet", "bin/Debug/net10.0/Reserve.dll", "--urls", url], cwd=root,
        env={**os.environ, "RESERVE_DB": db, "Logging__LogLevel__Default":"Warning"})
    try:
        for _ in range(150):
            if process.poll() is not None:
                raise RuntimeError("API stopped")
            try:
                with socket.create_connection(("127.0.0.1", port), timeout=.1):
                    break
            except OSError:
                time.sleep(.1)
        keys = [str(uuid.uuid4()) for _ in range(32)]
        barrier = Barrier(len(keys))
        def attempt(key):
            barrier.wait(timeout=10)
            return post(key)
        with ThreadPoolExecutor(len(keys)) as pool:
            codes = list(pool.map(attempt, keys))
        assert sorted(codes) == [201]+[409]*31, codes
        winner = keys[codes.index(201)]
        assert post(winner) == 200
        assert post(winner, 43) == 409
        assert post(winner, 101) == 400
        conn = sqlite3.connect(db)
        assert conn.execute("SELECT count(*) FROM bookings").fetchone()[0] == 1
        conn.close()
        (root.parents[1]/"assets/race.json").write_text(json.dumps(codes))
        print("PASS", codes)
    finally:
        process.terminate()
        process.wait()
