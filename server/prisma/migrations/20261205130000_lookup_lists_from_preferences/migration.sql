-- Option lists are owned by `lookup_items` / `meeting_rooms`; `preferences` kept
-- a second copy that the settings screens wrote and every other screen ignored.
-- This migration moves the remaining values over and then removes the keys.
--
-- The lookup rows seeded earlier are the vocabulary records already reference,
-- so they stay authoritative: only colours, icons, descriptions, levels and
-- order are copied from `preferences` where the code matches. The single list
-- with no domain yet (`meetingPriorityStatuses`) is inserted whole, and the
-- rooms in `preferences` are copied into `meeting_rooms` (rooms carry their
-- facilities there instead of in JSON).

ALTER TABLE "MeetingRoom" ADD COLUMN IF NOT EXISTS "facilities" JSONB;

-- 1. meeting_priority: a list that never had a domain of its own.
INSERT INTO "LookupItem" (id, domain, code, label, color, icon, "sortOrder", "isActive")
SELECT
  gen_random_uuid(),
  'meeting_priority',
  COALESCE(x->>'id', 'priority-' || ord::text),
  COALESCE(x->>'label', x->>'id'),
  NULLIF(x->>'color', ''),
  NULLIF(x->>'icon', ''),
  ord - 1,
  true
FROM "SystemSettings" s,
     LATERAL jsonb_array_elements(COALESCE(s.preferences->'meetingPriorityStatuses', '[]'::jsonb))
       WITH ORDINALITY AS t(x, ord)
WHERE s.id = 1 AND COALESCE(x->>'id', '') <> ''
ON CONFLICT (domain, code) DO NOTHING;

-- 2. Copy the presentation fields of the matching options (code = id).
WITH mapping(domain, key) AS (
  VALUES
    ('corr_type', 'correspondenceTypes'),
    ('corr_priority', 'correspondencePriorities'),
    ('corr_status', 'correspondenceStatuses'),
    ('corr_confidentiality', 'correspondenceConfidentialities'),
    ('meeting_type', 'meetingTypes'),
    ('meeting_status', 'meetingStatuses'),
    ('meeting_action_status', 'meetingActionStatuses'),
    ('risk_category', 'riskCategories'),
    ('risk_status', 'riskStatuses'),
    ('risk_strategy', 'riskTreatmentStrategies'),
    ('employee_status', 'employeeStatuses')
), pref AS (
  SELECT m.domain, x, ord
  FROM mapping m
  JOIN "SystemSettings" s ON s.id = 1
  CROSS JOIN LATERAL jsonb_array_elements(COALESCE(s.preferences->m.key, '[]'::jsonb))
    WITH ORDINALITY AS t(x, ord)
  WHERE jsonb_typeof(x) = 'object'
)
UPDATE "LookupItem" l
SET color = COALESCE(NULLIF(l.color, ''), NULLIF(p.x->>'color', '')),
    icon = COALESCE(l.icon, NULLIF(p.x->>'icon', '')),
    description = COALESCE(l.description, NULLIF(p.x->>'description', '')),
    "sortOrder" = p.ord - 1
FROM pref p
WHERE l.domain = p.domain AND l.code = p.x->>'id';

-- 3. Rooms and their facilities belong to the row, not to a JSON blob. The
-- three rooms the seed inserted are placeholders for this very list, so the
-- list replaces them instead of adding a second, parallel set: insert the
-- rooms from `preferences`, point meetings that used a placeholder at the room
-- in the same position, then drop the placeholders.
INSERT INTO "MeetingRoom" (id, "legacyId", name, capacity, location, facilities, "isActive")
SELECT
  gen_random_uuid(),
  'pref-room-' || ord::text,
  btrim(x->>'name'),
  NULLIF(x->>'capacity', '')::int,
  NULLIF(x->>'location', ''),
  x->'facilities',
  true
FROM "SystemSettings" s,
     LATERAL jsonb_array_elements(COALESCE(s.preferences->'meetingRooms', '[]'::jsonb))
       WITH ORDINALITY AS t(x, ord)
WHERE s.id = 1 AND COALESCE(btrim(x->>'name'), '') <> ''
ON CONFLICT ("legacyId") DO NOTHING;

UPDATE "Meeting" m
SET "roomId" = pref.id
FROM (
  SELECT id, row_number() OVER (ORDER BY "legacyId") AS rn
  FROM "MeetingRoom" WHERE "legacyId" ~ '^pref-room-[0-9]+$'
) pref
JOIN (
  SELECT id, row_number() OVER (ORDER BY "legacyId") AS rn
  FROM "MeetingRoom" WHERE "legacyId" ~ '^room-[0-9]+$'
) seed ON seed.rn = pref.rn
WHERE m."roomId" = seed.id;

DELETE FROM "MeetingRoom"
WHERE "legacyId" ~ '^room-[0-9]+$'
  AND EXISTS (SELECT 1 FROM "MeetingRoom" WHERE "legacyId" ~ '^pref-room-[0-9]+$')
  AND NOT EXISTS (SELECT 1 FROM "Meeting" m WHERE m."roomId" = "MeetingRoom".id);

-- 4. The keys are no longer read or written by the app.
UPDATE "SystemSettings"
SET preferences = COALESCE(preferences, '{}'::jsonb)
  - 'correspondenceTypes'
  - 'correspondencePriorities'
  - 'correspondenceStatuses'
  - 'correspondenceConfidentialities'
  - 'meetingRooms'
  - 'meetingTypes'
  - 'meetingStatuses'
  - 'meetingActionStatuses'
  - 'meetingPriorityStatuses'
  - 'riskCategories'
  - 'riskStatuses'
  - 'riskTreatmentStrategies'
  - 'employeeStatuses'
  - 'employeeRoles'
  - 'entityTypes'
  - 'kpiCategories'
WHERE id = 1;
