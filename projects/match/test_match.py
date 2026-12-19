import unittest
from reconcile import HERE, read, reconcile

class MatchTest(unittest.TestCase):
    def test_batch(self):
        rows = reconcile(read(HERE/"orders.csv"),read(HERE/"payments.csv"))
        self.assertEqual([r["status"] for r in rows],
            ["ok","duplicate","mismatch","missing","ok","ok","orphan"])
        self.assertEqual([r["delta"] for r in rows],[0,0,-29000,-158000,0,0,65000])
        self.assertEqual(rows[1]["repeats"],1)

    def test_conflict(self):
        p = dict(payment_id="P",order_id="A",cents=100)
        with self.assertRaises(ValueError):
            reconcile([], [p,dict(p,cents=101)])

    def test_empty(self):
        self.assertEqual(reconcile([],[]),[])

if __name__ == "__main__":
    unittest.main()
