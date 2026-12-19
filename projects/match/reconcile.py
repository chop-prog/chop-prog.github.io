import csv
import json
import sqlite3
import sys
from pathlib import Path
from contextlib import closing

HERE = Path(__file__).resolve().parent

def read(path):
    with path.open(encoding="utf-8-sig", newline="") as stream:
        yield from csv.DictReader(stream)

def reconcile(orders, payments):
    with closing(sqlite3.connect(":memory:")) as db:
        db.row_factory = sqlite3.Row
        db.executescript("""
          CREATE TABLE orders(order_id TEXT PRIMARY KEY CHECK(length(order_id)>0),
                              cents INTEGER NOT NULL CHECK(cents>=0)) STRICT;
          CREATE TABLE payments(payment_id TEXT PRIMARY KEY CHECK(length(payment_id)>0),
            order_id TEXT NOT NULL CHECK(length(order_id)>0),
            cents INTEGER NOT NULL CHECK(cents>=0), copies INTEGER DEFAULT 1) STRICT;
        """)
        db.executemany("INSERT INTO orders VALUES (:order_id,:cents)", orders)
        for row in payments:
            updated = db.execute("""
              INSERT INTO payments(payment_id,order_id,cents)
              VALUES (:payment_id,:order_id,:cents)
              ON CONFLICT(payment_id) DO UPDATE SET copies=copies+1
              WHERE order_id=excluded.order_id AND cents=excluded.cents
            """, row)
            if updated.rowcount != 1:
                raise ValueError("Conflicting payment: "+row["payment_id"])
        return [dict(row) for row in db.execute((HERE/"report.sql").read_text())]

if __name__ == "__main__":
    folder = Path(sys.argv[1]) if len(sys.argv)>1 else HERE
    report = reconcile(read(folder/"orders.csv"), read(folder/"payments.csv"))
    print(json.dumps(report, indent=2))
