import { useEffect, useState } from "react";
import { live, metric, seed, Metric } from "./model";
export function Monitor() {
  const [rows, feed] = useState<Metric[]>(() =>
    live ? [] : seed().watch.rows,
  );
  const [threshold, limit] = useState(65);
  const [paused, pause] = useState(false);
  const [offline, fail] = useState(false);
  useEffect(() => {
    if (paused) return;
    if (!live) {
      const tick = () => feed(seed().watch.rows);
      tick();
      const timer = setInterval(tick, 1000);
      return () => clearInterval(timer);
    }
    let closed = false,
      timer: number,
      ws: WebSocket;
    function connect() {
      ws = new WebSocket(
        (location.protocol === "https:" ? "wss://" : "ws://") +
          location.host +
          "/api/watch/stream",
      );
      ws.onmessage = (e) => {
        if (!closed) {
          fail(false);
          feed(JSON.parse(e.data).rows);
        }
      };
      ws.onclose = () => {
        if (!closed) {
          fail(true);
          timer = window.setTimeout(connect, 2000);
        }
      };
    }
    connect();
    return () => {
      closed = true;
      ws.close();
      clearTimeout(timer);
    };
  }, [paused]);
  const current = rows.at(-1),
    above = rows.filter((x) => x.cpu > threshold);
  return (
    <article>
      <div className="line">
        <small>
          {offline
            ? "Переподключение…"
            : paused
              ? "Пауза"
              : live
                ? "Поток сервера"
                : "Синтетические данные"}{" "}
          · {rows.length} точек
        </small>
        <button onClick={() => pause(!paused)}>
          {paused ? "Продолжить" : "Пауза"}
        </button>
      </div>
      <div className="line">
        <h2>
          <b>CPU</b> {current?.cpu ?? "—"}%
        </h2>
        <h2 style={{ color: "#a59aff" }}>RAM {current?.ram ?? "—"}%</h2>
      </div>
      <svg
        viewBox="0 0 708 210"
        role="img"
        aria-label="CPU и память за последние 60 секунд"
      >
        {[0, 25, 50, 75, 100].map((y) => (
          <path key={y} stroke="#ffffff25" d={"M0 " + (205 - y * 2) + "h708"} />
        ))}
        {(["cpu", "ram"] as const).map((k) => (
          <polyline
            key={k}
            points={rows
              .map((r, i) => i * 12 + "," + (205 - r[k] * 2))
              .join(" ")}
            stroke={k === "cpu" ? "#65eed0" : "#a59aff"}
            fill="none"
            strokeWidth="2"
          />
        ))}
        <path
          d={"M0 " + (205 - threshold * 2) + "h708"}
          stroke="#ff8f91"
          strokeDasharray="4 5"
        />
        {rows.map(
          (r, i) =>
            r.cpu > threshold && (
              <circle
                key={i}
                cx={i * 12}
                cy={205 - r.cpu * 2}
                r="4"
                fill="#ff8f91"
              />
            ),
        )}
      </svg>
      <div className="line">
        <label>
          Порог CPU · {threshold}%{" "}
          <input
            type="range"
            min="1"
            max="100"
            value={threshold}
            onChange={(e) => limit(+e.target.value)}
          />
        </label>
        <span>Превышений · {above.length}</span>
      </div>
    </article>
  );
}
