import React, { useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  App,
  Action,
  State,
  names,
  live,
  id,
  apply,
  initial,
  seed,
  key,
  metric,
} from "./model";
import { Monitor } from "./watch";

const money = (n: number) => n.toLocaleString("ru-RU") + " ₽";
const repo =
  "https://github.com/chop-prog/chop-prog.github.io/tree/main/projects/";
const info = {
  bank: [
    "Переводы между счетами",
    "Java 21 · PostgreSQL · Kafka",
    "platform",
    "Переведите деньги между двумя счетами. Повторите последний запрос и сравните остатки.",
  ],
  desk: [
    "Воронка продаж",
    "C# · ASP.NET Core · Redis",
    "desk",
    "Добавьте сделку и проведите её по этапам. Суммы в колонках пересчитываются автоматически.",
  ],
  shop: [
    "Магазин техники",
    "TypeScript · PostgreSQL · Docker",
    "studio",
    "Соберите заказ, затем откройте склад, чтобы проверить остатки или пополнить запас.",
  ],
  watch: [
    "Нагрузка на сервер",
    "Python · FastAPI · WebSocket",
    "watch",
    "Выберите порог загрузки CPU. Красные точки на графике показывают превышения за последнюю минуту.",
  ],
  forge: [
    "Ревью изменений",
    "Java · Spring Security · PostgreSQL",
    "platform",
    "Создайте запрос от Alex. Одобрите его от Mira и вернитесь к Alex для слияния.",
  ],
}[id];
const labels: Record<string, string> = {
  open: "На проверке",
  approved: "Одобрено",
  merged: "Объединено",
};
function Suite() {
  const [s, set] = useState(initial);
  const [actor, who] = useState("alex");
  const [busy, lock] = useState(false);
  const [message, tell] = useState("");
  const [sender, from] = useState(1);
  const [amount, change] = useState("5000");
  const [title, type] = useState("");
  const [admin, manage] = useState(false);
  const [secret, enter] = useState("");
  const [cart, update] = useState([0, 0, 0]);
  const [last, remember] = useState<Action | null>(null);
  const pending = useRef<Action | null>(null);
  async function run(a?: Action) {
    if (busy) return false;
    lock(true);
    tell("");
    try {
      if (live) {
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
        };
        if (id === "forge")
          headers.Authorization = "Basic " + btoa(actor + ":demo");
        if (id === "shop" && admin) headers["X-Admin"] = secret;
        const r = await fetch("/api/" + id, {
          method: a ? "POST" : "GET",
          headers,
          body: JSON.stringify(a),
        });
        if (!r.ok)
          throw Error(
            (
              {
                409: "Конфликт данных. Обновите список и проверьте остатки или статус.",
                422: "Недостаточно средств",
                403: "Проверьте ключ склада",
              } as Record<number, string>
            )[r.status] || "Ошибка сервиса · " + r.status,
          );
        const result = await r.json();
        set((prev) => ({ ...prev, [id]: result }));
      } else if (a) {
        const next = apply(s, a, actor);
        try { localStorage.setItem(key, JSON.stringify(next[id])); } catch { /* In-memory mode if storage is unavailable. */ }
        set(next);
      }
      if (a)
        tell(a === last ? "Повтор обработан без второго списания" : "Готово");
      return true;
    } catch (e) {
      tell(e instanceof Error ? e.message : "Повторите попытку");
      return false;
    } finally {
      lock(false);
    }
  }
  useEffect(() => {
    document.title = names[id] + " · " + info[0];
    if (live && id !== "watch") void run();
  }, []);
  function reset() {
    try { localStorage.removeItem(key); } catch { /* In-memory mode. */ }
    set(seed());
    remember(null);
    pending.current = null;
    update([0, 0, 0]);
    type("");
    tell("Демо сброшено");
    who("alex");
    manage(false);
    from(1);
    change("5000");
  }
  const total = cart.reduce((n, q, i) => n + q * s.shop.products[i].price, 0);
  const number = (
    <input
      type="number"
      aria-label="Сумма в рублях"
      required
      value={amount}
      min="1"
      max={id === "bank" ? 160000 : 100000000}
      onChange={(e) => change(e.target.value)}
    />
  );
  const field = (
    <input
      required
      aria-label="Название"
      maxLength={80}
      placeholder={id === "forge" ? "Что изменилось?" : "Клиент или компания"}
      value={title}
      onChange={(e) => type(e.target.value)}
    />
  );
  const move = (i: number, q: number) => {
    pending.current = null;
    update(cart.map((n, j) => (j === i ? n + q : n)));
  };
  return (
    <main>
      <nav>
        <a href={live ? "https://chop-prog.github.io/" : "../../#featured"}>
          ← chop-prog
        </a>
        <div>
          {Object.keys(names).map((x) => (
            <a key={x} className={x === id ? "active" : ""} href={x + ".html"}>
              {names[x as App]}
            </a>
          ))}
        </div>
      </nav>
      <header>
        <span>{info[1]}</span>
        <h1>
          {names[id]}
          <b>.</b>
        </h1>
        <h2>{info[0]}</h2>
        <p>{info[3]}</p>
      </header>
      <section className="bar">
        <small>
          {live
            ? "● Локальный API"
            : id === "watch"
              ? "● Симуляция нагрузки"
              : "● Демо · данные только в браузере"}
        </small>
        {id !== "watch" && (
          <button disabled={busy} onClick={() => (live ? run() : reset())}>
            {live ? "Обновить" : "Сбросить демо"}
          </button>
        )}
      </section>
      <div role="status">{busy ? "Запрос…" : message}</div>
      <fieldset disabled={busy}>
        {id === "bank" && (
          <>
            <div className="cols">
              {s.bank.balances.map((n, i) => (
                <article className={"wallet w" + i} key={i}>
                  <small>
                    {i ? "Накопительный" : "Основной"}　 /　 0{i + 1}
                  </small>
                  <strong>{money(n)}</strong>
                </article>
              ))}
            </div>
            <article>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (
                    !pending.current ||
                    pending.current.sender !== sender ||
                    pending.current.amount !== +amount
                  )
                    pending.current = {
                      id: globalThis.crypto?.randomUUID?.() ?? "demo-" + Date.now(),
                      sender,
                      amount: +amount,
                    };
                  if (await run(pending.current)) {
                    remember(pending.current);
                    pending.current = null;
                  }
                }}
              >
                <select
                  aria-label="Направление"
                  value={sender}
                  onChange={(e) => from(+e.target.value)}
                >
                  <option value="1">Основной → Накопительный</option>
                  <option value="2">Накопительный → Основной</option>
                </select>
                {number}
                <button className="primary">Перевести</button>
              </form>
              <div className="line">
                <h3>Операции</h3>
                <button disabled={!last} onClick={() => run(last!)}>
                  Повторить запрос
                </button>
              </div>
              {!s.bank.rows.length && <p>Пока нет переводов</p>}
              {s.bank.rows.map((r) => (
                <div className="line" key={r.id}>
                  <code>{r.id.slice(0, 8)}</code>
                  <span>
                    0{r.sender} → 0{3 - r.sender}
                  </span>
                  {live && (
                    <small>{r.published ? "Kafka ✓" : "В очереди"}</small>
                  )}
                  <b>{money(r.amount)}</b>
                </div>
              ))}
            </article>
          </>
        )}
        {id === "desk" && (
          <>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (
                  title.trim() &&
                  (await run({ title: title.trim(), amount: +amount }))
                )
                  type("");
              }}
            >
              {field}
              {number}
              <button disabled={!title.trim()} className="primary">
                Добавить сделку
              </button>
            </form>
            <div className="cols">
              {["Заявки", "Переговоры", "Выиграно"].map((name, i) => {
                const deals = s.desk.rows.filter((d) => d.stage === i);
                return (
                  <article key={i}>
                    <small>
                      {name} · {deals.length}
                    </small>
                    <h2>
                      {money(deals.reduce((sum, d) => sum + d.amount, 0))}
                    </h2>
                    {deals.map((d) => (
                      <div className="deal" key={d.id}>
                        <h3>{d.title}</h3>
                        <p>{money(d.amount)}</p>
                        {[-1, 1]
                          .filter((n) => i + n >= 0 && i + n <= 2)
                          .map((n) => (
                            <button
                              key={n}
                              onClick={() =>
                                run({
                                  id: d.id,
                                  version: d.version,
                                  stage: i + n,
                                })
                              }
                            >
                              {n === 1 ? "Дальше →" : "← Назад"}
                            </button>
                          ))}
                      </div>
                    ))}
                  </article>
                );
              })}
            </div>
          </>
        )}
        {id === "shop" && (
          <>
            <div className="line">
              <h2>{admin ? "Склад" : "Витрина"}</h2>
              <button onClick={() => manage(!admin)}>
                {admin ? "Витрина" : "Управление складом"}
              </button>
            </div>
            {admin && live && (
              <input
                type="password"
                aria-label="Ключ склада"
                placeholder="Ключ склада"
                value={secret}
                onChange={(e) => enter(e.target.value)}
              />
            )}
            <div className="cols">
              {s.shop.products.map((p, i) => (
                <article key={p.id}>
                  <div aria-hidden className={"device d" + i}>
                    <i />
                  </div>
                  <h3>{p.title}</h3>
                  <p>
                    {money(p.price)} · {p.stock} шт.
                  </p>
                  {admin ? (
                    <button
                      onClick={() =>
                        run({ action: "restock", product: p.id, qty: 5 })
                      }
                    >
                      Поставить 5 шт.
                    </button>
                  ) : (
                    <div className="line">
                      <button
                        aria-label={"Убрать " + p.title}
                        disabled={!cart[i]}
                        onClick={() => move(i, -1)}
                      >
                        −
                      </button>
                      {cart[i]}
                      <button
                        aria-label={"Добавить " + p.title}
                        disabled={cart[i] >= Math.min(p.stock, 100)}
                        onClick={() => move(i, 1)}
                      >
                        +
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
            {!admin && (
              <div className="line">
                <h2>{money(total)}</h2>
                <button
                  className="primary"
                  disabled={!total}
                  onClick={async () => {
                    pending.current ??= {
                      action: "order",
                      id: globalThis.crypto?.randomUUID?.() ?? "demo-" + Date.now(),
                      items: cart
                        .map((qty, i) => ({ id: i + 1, qty }))
                        .filter((i) => i.qty),
                    };
                    if (await run(pending.current)) {
                      pending.current = null;
                      update([0, 0, 0]);
                      tell("Заказ оформлен");
                    }
                  }}
                >
                  Оформить заказ
                </button>
              </div>
            )}
            <article>
              <h3>Заказы · {s.shop.rows.length}</h3>
              {s.shop.rows.map((r) => (
                <div className="line" key={r.id}>
                  <code>{r.id.slice(0, 8)}</code>
                  <span>
                    {r.items
                      .map(
                        (i) => s.shop.products[i.id - 1].title + " × " + i.qty,
                      )
                      .join(", ")}
                  </span>
                  <b>{money(r.total)}</b>
                </div>
              ))}
            </article>
          </>
        )}
        {id === "forge" && (
          <>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (title.trim() && (await run({ title, action: "create" })))
                  type("");
              }}
            >
              <select
                aria-label="Пользователь"
                value={actor}
                onChange={(e) => who(e.target.value)}
              >
                <option value="alex">Alex</option>
                <option value="mira">Mira</option>
              </select>
              {field}
              <button disabled={!title.trim()} className="primary">
                Создать запрос
              </button>
            </form>
            <div className="cols">
              <article>
                <h3>Изменения</h3>
                {s.forge.rows.map((r) => (
                  <div key={r.id} className="deal">
                    <small>
                      #{r.id} · {r.author} / {labels[r.status]}
                    </small>
                    <h3>{r.title}</h3>
                    {r.status === "open" && (
                      <button
                        disabled={r.author === actor}
                        onClick={() => run({ id: r.id, action: "approve" })}
                      >
                        Одобрить
                      </button>
                    )}
                    {r.status === "approved" && (
                      <button
                        disabled={r.author !== actor}
                        onClick={() => run({ id: r.id, action: "merge" })}
                      >
                        Объединить
                      </button>
                    )}
                  </div>
                ))}
              </article>
              <article>
                <h3>Журнал</h3>
                {s.forge.events.map((r, i) => (
                  <div className="line" key={i}>
                    <code>
                      #{r.review_id} · {r.actor}
                    </code>
                    {labels[r.status]}
                  </div>
                ))}
              </article>
            </div>
          </>
        )}
        {id === "watch" && <Monitor />}
      </fieldset>
      <footer>
        <a href={repo + info[2]}>Исходники ↗</a>
        <a href={repo.replace("/tree/", "/blob/") + "README.md"}>Запуск и тесты ↗</a>
        <a href="https://t.me/chunua4">Telegram ↗</a>
      </footer>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<Suite />);


