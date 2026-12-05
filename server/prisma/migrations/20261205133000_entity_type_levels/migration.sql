-- `entity_type` rows moved from `preferences` without their level, so every
-- entity type rendered at level 0. The list order is the hierarchy, so the
-- level is the position in it; rows that already carry a level are untouched.
UPDATE "LookupItem"
SET level = ranked.position
FROM (
  SELECT id, row_number() OVER (ORDER BY "sortOrder", label) AS position
  FROM "LookupItem"
  WHERE domain = 'entity_type' AND level IS NULL
) AS ranked
WHERE "LookupItem".id = ranked.id;
