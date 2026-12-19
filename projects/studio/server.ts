import { createServer, IncomingMessage, ServerResponse } from "node:http";
import { readFile } from "node:fs/promises";
import { WebSocketServer, WebSocket } from "ws";
import pg from "pg";

const db = new pg.Pool({
  connectionString:
    process.env.DATABASE_URL ||
    "postgresql://postgres@127.0.0.1:55439/postgres",
});
await db.query(`
 CREATE TABLE IF NOT EXISTS products(id int primary key,title text,price integer,stock int check(stock>=0));
 INSERT INTO products VALUES(1,'Orbit Mini',4900,12),(2,'Mono Stand',3200,7),(3,'Flow Keys',8900,4)
 ON CONFLICT DO NOTHING;
 CREATE TABLE IF NOT EXISTS purchases(id uuid primary key,items jsonb,total int,created timestamptz default clock_timestamp());
`);
const targets: Record<string, string> = {
  bank: process.env.PLATFORM || "http://127.0.0.1:18101",
  forge: process.env.PLATFORM || "http://127.0.0.1:18101",
  desk: process.env.DESK || "http://127.0.0.1:18102",
  watch: process.env.WATCH || "http://127.0.0.1:18103",
};
class Failure extends Error {
  constructor(public status: number) {
    super();
  }
}
const requireValid = (ok: boolean) => {
  if (!ok) throw new Failure(400);
};
type Item = { id: number; qty: number };
type Command = {
  action: string;
  id: string;
  items: Item[];
  product: number;
  qty: number;
};

async function shop(input: Command | undefined, admin: boolean) {
  const tx = await db.connect();
  try {
    await tx.query("BEGIN");
    if (input?.action === "restock") {
      if (!admin) throw new Failure(403);
      requireValid(
        Number.isInteger(input.qty) &&
          input.qty > 0 &&
          input.qty <= 100 &&
          Number.isInteger(input.product),
      );
      const result = await tx.query(
        "UPDATE products SET stock=stock+$1 WHERE id=$2 RETURNING id",
        [input.qty, input.product],
      );
      requireValid(result.rowCount === 1);
    } else if (input) {
      requireValid(
        input.action === "order" &&
          /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(input.id),
      );
      const items = input.items;
      requireValid(
        Array.isArray(items) &&
          items.length > 0 &&
          items.length <= 3 &&
          items.every(
            (i) =>
              i &&
              Number.isInteger(i.id) &&
              Number.isInteger(i.qty) &&
              i.qty > 0 &&
              i.qty <= 100,
          ),
      );
      requireValid(new Set(items.map((i) => i.id)).size === items.length);
      items.sort((a, b) => a.id - b.id);
      const payload = JSON.stringify(items);
      const made = await tx.query(
        "INSERT INTO purchases(id,items,total) VALUES($1,$2,0) ON CONFLICT DO NOTHING",
        [input.id, payload],
      );
      if (!made.rowCount) {
        if (
          !(
            await tx.query("SELECT 1 FROM purchases WHERE id=$1 AND items=$2", [
              input.id,
              payload,
            ])
          ).rowCount
        )
          throw new Failure(409);
      } else {
        let total = 0;
        for (const i of items) {
          const result = await tx.query(
            "UPDATE products SET stock=stock-$1 WHERE id=$2 AND stock>=$1 RETURNING price",
            [i.qty, i.id],
          );
          if (!result.rowCount) throw new Failure(409);
          total += result.rows[0].price * i.qty;
        }
        await tx.query("UPDATE purchases SET total=$2 WHERE id=$1", [
          input.id,
          total,
        ]);
      }
    }
    const products = await tx.query("SELECT * FROM products ORDER BY id");
    const rows = await tx.query(
      "SELECT id,total,items FROM purchases ORDER BY created DESC LIMIT 20",
    );
    await tx.query("COMMIT");
    return { products: products.rows, rows: rows.rows };
  } catch (e) {
    await tx.query("ROLLBACK");
    throw e;
  } finally {
    tx.release();
  }
}

async function handle(req: IncomingMessage, res: ServerResponse) {
  const path = new URL(req.url || "/", "http://localhost").pathname;
  if (path === "/") {
    res.writeHead(302, { Location: "/bank.html" }).end();
    return;
  }
  if (
    /^\/(bank|shop|forge|watch|desk)\.html$|^\/(suite\.js|app\.css)$/.test(path)
  ) {
    const content = await readFile("../../src/apps" + path);
    const type = path.endsWith(".html")
      ? "text/html"
      : path.endsWith(".js")
        ? "text/javascript"
        : "text/css";
    res.setHeader("content-type", type + "; charset=utf-8");
    res.end(
      type === "text/html"
        ? content.toString().replace('data-live="no"', 'data-live="yes"')
        : content,
    );
    return;
  }
  const name = path.match(/^\/api\/(bank|forge|desk|shop|watch)$/)?.[1];
  if (!name) throw new Failure(404);
  const write = req.method === "POST";
  if (!write && req.method !== "GET") throw new Failure(405);
  if (write && req.headers["content-type"] !== "application/json")
    throw new Failure(415);
  let raw = "";
  req.setEncoding("utf8");
  for await (const part of req) {
    raw += part;
    if (raw.length > 8192) throw new Failure(413);
  }
  res.setHeader("content-type", "application/json");
  res.setHeader("cache-control", "no-store");
  if (name === "shop") {
    const body = write ? JSON.parse(raw) : undefined;
    if (write) requireValid(!!body);
    res.end(
      JSON.stringify(
        await shop(
          body,
          !!process.env.ADMIN_KEY &&
            req.headers["x-admin"] === process.env.ADMIN_KEY,
        ),
      ),
    );
    return;
  }
  const headers: Record<string, string> = {
    "content-type": "application/json",
  };
  if (name === "forge") headers.authorization = req.headers.authorization || "";
  const reply = await fetch(targets[name] + path, {
    method: req.method,
    headers,
    body: write ? raw : undefined,
    signal: AbortSignal.timeout(6000),
  });
  if (reply.headers.has("x-cache"))
    res.setHeader("x-cache", reply.headers.get("x-cache")!);
  res.writeHead(reply.status).end(await reply.text());
}
const server = createServer((req, res) =>
  handle(req, res).catch((e) => {
    const code =
      e instanceof Failure ? e.status : e instanceof SyntaxError ? 400 : 502;
    res.writeHead(code).end("{}");
  }),
);
const sockets = new WebSocketServer({ server, path: "/api/watch/stream" });
sockets.on("connection", (client, req) => {
  if (
    req.headers.origin &&
    new URL(req.headers.origin).host !== req.headers.host
  ) {
    client.close();
    return;
  }
  const source = new WebSocket(
    targets.watch.replace("http:", "ws:") + "/api/watch/stream",
  );
  source.on("message", (data) => {
    if (client.readyState === 1) client.send(data.toString());
  });
  source.on("error", () => client.close());
  source.on("close", () => client.close());
  client.on("close", () => source.terminate());
  client.on("error", () => source.terminate());
});
server.listen(18100, process.env.BIND || "127.0.0.1");
