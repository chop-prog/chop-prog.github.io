WITH totals AS (
  SELECT order_id, sum(cents) paid, sum(copies-1) duplicates
  FROM payments GROUP BY order_id
)
SELECT order_id, coalesce(cents,0) expected, coalesce(paid,0) received,
       coalesce(paid,0)-coalesce(cents,0) delta, coalesce(duplicates,0) repeats,
       CASE WHEN cents IS NULL THEN 'orphan'
            WHEN paid IS NULL THEN 'missing'
            WHEN cents <> paid THEN 'mismatch'
            WHEN duplicates > 0 THEN 'duplicate'
            ELSE 'ok' END status
FROM orders FULL OUTER JOIN totals USING(order_id)
ORDER BY order_id;
