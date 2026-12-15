-- Operator tools: member suspension, instructors, course/promotion images.
ALTER TABLE users ADD COLUMN IF NOT EXISTS suspended_at timestamptz;
ALTER TABLE users ADD COLUMN IF NOT EXISTS suspended_reason text NOT NULL DEFAULT '';
CREATE TABLE IF NOT EXISTS instructors (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 name text NOT NULL CHECK(length(name) BETWEEN 1 AND 60),
 title text NOT NULL DEFAULT '',
 bio text NOT NULL DEFAULT '',
 photo text NOT NULL DEFAULT '',
 active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE courses ADD COLUMN IF NOT EXISTS instructor_id uuid REFERENCES instructors ON DELETE SET NULL;
ALTER TABLE courses ADD COLUMN IF NOT EXISTS image text NOT NULL DEFAULT '';
ALTER TABLE site_promotions ADD COLUMN IF NOT EXISTS image text NOT NULL DEFAULT '';
-- Keep the existing course artwork after it moves from code to data.
UPDATE courses SET image='/images/korean-culture-course.svg' WHERE slug='korean-culture-reading' AND image='';
