export type App = "bank" | "desk" | "shop" | "watch" | "forge";
export const names: Record<App, string> = {
  bank: "Vault",
  desk: "Orbit",
  shop: "Form",
  watch: "Signal",
  forge: "Branch",
};
export const id = location.pathname.split("/").pop()!.split(".")[0] as App;
export const live = document.documentElement.dataset.live === "yes";
export const key = "chop/v2/" + id;
export const products = [
  { id: 1, title: "Orbit Mini", price: 4900, stock: 12 },
  { id: 2, title: "Mono Stand", price: 3200, stock: 7 },
  { id: 3, title: "Flow Keys", price: 8900, stock: 4 },
];
export type Deal = {
  id: number;
  title: string;
  amount: number;
  version: number;
  stage: number;
};
export type Review = {
  id: number;
  title: string;
  author: string;
  status: string;
};
export type Metric = { cpu: number; ram: number; time: number };
export type Item = { id: number; qty: number };
export type State = {
  bank: {
    balances: number[];
    rows: { id: string; amount: number; sender: number; published: boolean }[];
  };
  desk: { rows: Deal[] };
  shop: {
    products: typeof products;
    rows: { id: string; total: number; items: Item[] }[];
  };
  forge: {
    rows: Review[];
    events: { review_id: number; actor: string; status: string }[];
  };
  watch: { rows: Metric[] };
};
export type Action = {
  action?: string;
  id?: number | string;
  amount?: number;
  title?: string;
  version?: number;
  stage?: number;
  sender?: number;
  product?: number;
  qty?: number;
  items?: Item[];
};
export function metric(time: number): Metric {
  return {
    time,
    cpu: Math.round(
      34 +
        17 * Math.sin(time * 0.28) +
        9 * Math.sin(time * 0.83) +
        (time % 23 < 3 ? 36 : 0),
    ),
    ram: Math.round(62 + 4 * Math.sin(time * 0.14)),
  };
}
export function seed(): State {
  return {
    bank: { balances: [125000, 35000], rows: [] },
    desk: {
      rows: ["Клен", "Маяк", "Атлас", "Гранит"].map((title, i) => ({
        title,
        amount: [89000, 152000, 235000, 44000][i],
        stage: i % 3,
        id: i + 1,
        version: 1,
      })),
    },
    shop: { products: structuredClone(products), rows: [] },
    forge: {
      rows: [
        {
          id: 1,
          title: "Проверка лимита на перевод",
          author: "mira",
          status: "open",
        },
      ],
      events: [{ review_id: 1, actor: "mira", status: "open" }],
    },
    watch: {
      rows: Array.from({ length: 60 }, (_, i) =>
        metric(Math.floor(Date.now() / 1000) - 59 + i),
      ),
    },
  };
}
export function initial(): State {
  const s = seed();
  if (live || id === "watch") return s;
  try {
    const data = localStorage.getItem(key);
    if (data) return { ...s, [id]: JSON.parse(data) };
  } catch {}
  return s;
}
const conflict = () => {
  throw Error("Действие недоступно. Проверьте статус и остаток.");
};
export function apply(old: State, a: Action, actor: string) {
  const s = structuredClone(old);
  if (id === "bank") {
    const { balances, rows } = s.bank;
    const from = a.sender! - 1;
    if (rows.some((r) => r.id === a.id)) return old;
    if (a.amount! > balances[from]) throw Error("Недостаточно средств");
    balances[from] -= a.amount!;
    balances[1 - from] += a.amount!;
    rows.unshift({
      id: String(a.id),
      amount: a.amount!,
      sender: a.sender!,
      published: false,
    });
  } else if (id === "desk") {
    const rows = s.desk.rows;
    if (!a.id)
      rows.unshift({
        id: rows.length + 1,
        title: a.title!,
        amount: a.amount!,
        stage: 0,
        version: 1,
      });
    else {
      const d = rows.find((r) => r.id === a.id)!;
      if (d.version !== a.version || Math.abs(d.stage - a.stage!) !== 1)
        conflict();
      d.stage = a.stage!;
      d.version++;
    }
  } else if (id === "shop") {
    if (a.action === "restock")
      s.shop.products.find((p) => p.id === a.product)!.stock += a.qty!;
    else {
      if (s.shop.rows.some((r) => r.id === a.id)) return old;
      let total = 0;
      for (const i of a.items!) {
        const p = s.shop.products.find((p) => p.id === i.id)!;
        if (i.qty > p.stock) conflict();
        p.stock -= i.qty;
        total += p.price * i.qty;
      }
      s.shop.rows.unshift({ id: String(a.id), total, items: a.items! });
    }
  } else if (id === "forge") {
    const { rows, events } = s.forge;
    let r = rows.find((r) => r.id === a.id)!;
    if (a.action === "create") {
      r = {
        id: rows.length + 1,
        title: a.title!,
        status: "open",
        author: actor,
      };
      rows.unshift(r);
    } else if (
      a.action === "approve" &&
      r.author !== actor &&
      r.status === "open"
    )
      r.status = "approved";
    else if (
      a.action === "merge" &&
      r.author === actor &&
      r.status === "approved"
    )
      r.status = "merged";
    else conflict();
    events.unshift({ review_id: r.id, actor, status: r.status });
  }
  return s;
}
