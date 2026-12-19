"""Stream metrics for the current host only. No user-provided targets."""
import asyncio
import time
from collections import deque
from contextlib import asynccontextmanager

import psutil
from fastapi import FastAPI, WebSocket, WebSocketDisconnect

history = deque(maxlen=60)

async def collect():
    psutil.cpu_percent()
    while True:
        await asyncio.sleep(1)
        history.append(dict(time=int(time.time()),cpu=psutil.cpu_percent(),
                            ram=psutil.virtual_memory().percent))

@asynccontextmanager
async def lifespan(app):
    task=asyncio.create_task(collect())
    try:
        yield
    finally:
        task.cancel()
        await asyncio.gather(task,return_exceptions=True)

app=FastAPI(lifespan=lifespan)

@app.get("/api/watch")
def latest():
    return {"rows":list(history)}

@app.websocket("/api/watch/stream")
async def stream(ws: WebSocket):
    await ws.accept()
    try:
        while True:
            await ws.send_json({"rows":list(history)})
            await asyncio.sleep(1)
    except WebSocketDisconnect:
        pass
