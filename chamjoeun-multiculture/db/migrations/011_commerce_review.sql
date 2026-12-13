ALTER TABLE courses ADD COLUMN commerce jsonb NOT NULL DEFAULT '{}';
ALTER TABLE orders ADD COLUMN consent_snapshot jsonb NOT NULL DEFAULT '{}';
ALTER TABLE orders ADD COLUMN payment_mode text NOT NULL DEFAULT 'live' CHECK(payment_mode IN ('test','live'));
ALTER TABLE orders ADD COLUMN refunded_amount integer NOT NULL DEFAULT 0 CHECK(refunded_amount>=0);
ALTER TABLE orders ADD COLUMN receipt_url text;
ALTER TABLE refunds ADD COLUMN amount integer;
CREATE TABLE refund_requests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 order_id uuid UNIQUE NOT NULL REFERENCES orders,
 user_id uuid NOT NULL REFERENCES users,
 reason text NOT NULL,
 status text NOT NULL DEFAULT 'requested' CHECK(status IN ('requested','reviewing','completed','rejected')),
 started_lessons integer NOT NULL DEFAULT 0,
 total_lessons integer NOT NULL DEFAULT 0,
 estimated_amount integer NOT NULL DEFAULT 0,
 response text NOT NULL DEFAULT '',
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX refund_requests_status_idx ON refund_requests(status,created_at);
CREATE TABLE lesson_starts(user_id uuid NOT NULL REFERENCES users,lesson_id uuid NOT NULL REFERENCES lessons,started_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(user_id,lesson_id));
