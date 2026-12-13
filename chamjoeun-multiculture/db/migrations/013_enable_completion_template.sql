-- Use the existing completion certificate template and retain administrator edits.
UPDATE document_templates
SET active = true, version = version + 1, updated_at = now()
WHERE kind = 'completion' AND active = false;
