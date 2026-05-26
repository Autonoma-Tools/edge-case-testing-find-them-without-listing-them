-- Sentry / PostHog error grouping query for edge case test backlog.
--
-- Goal: group production error events by the dimensions that matter
-- for reproduction in a test (URL path, client/browser context, error
-- type) and rank the groups by occurrence count. The top groups are
-- your Tier 1 edge case test candidates.
--
-- ============================================================
-- Column name swaps for Sentry vs PostHog
-- ============================================================
-- This query is written against the PostHog `events` table where:
--   event              = '$exception'  (PostHog exception event)
--   properties.$pathname            -> URL path of the error
--   properties.$browser              -> browser/client name
--   properties.$exception_type       -> error class (e.g. TypeError)
--   properties.$exception_message    -> error message
--
-- For a Sentry export (e.g. via Sentry's CSV/Snowflake/BigQuery
-- integration), swap the columns as follows:
--   PostHog                          Sentry export
--   ---------------------------------------------------
--   properties.$pathname          -> transaction        (or url)
--   properties.$browser           -> contexts.browser.name
--   properties.$exception_type    -> type
--   properties.$exception_message -> message            (or title)
--   timestamp                     -> received           (or timestamp)
--   event = '$exception'          -> level = 'error'    (filter)
--
-- The aggregation shape stays identical; only the column references
-- change. Adapt the FROM clause to the table that holds your error
-- events in whichever warehouse you have configured.

SELECT
    properties.$pathname            AS url_path,
    properties.$browser             AS browser,
    properties.$exception_type      AS error_type,
    properties.$exception_message   AS error_message,
    COUNT(*)                        AS occurrence_count,
    COUNT(DISTINCT distinct_id)     AS affected_users,
    MIN(timestamp)                  AS first_seen,
    MAX(timestamp)                  AS last_seen
FROM events
WHERE event = '$exception'
  AND timestamp >= NOW() - INTERVAL 30 DAY
GROUP BY
    url_path,
    browser,
    error_type,
    error_message
ORDER BY occurrence_count DESC
LIMIT 100;
