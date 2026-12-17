# Groups and volunteer requests for Tioga + Jefferson (Sarge, Dec 17), parked for Dan's OK

All three Hubs already share one database (D1 `brh-community`). The backend code ran only on Broome.
Copying it as-is would put Broome's groups on the Tioga and Jefferson sites, so this patch:
- tags each group and post with its county (taken from the site's address), and lists only that county's;
- gives Tioga and Jefferson their own town lists;
- makes hub-send record the county in its own column (it already writes the county inside each form);
- copies the backend routes to Tioga and Jefferson (the reviewer queue still shows all three counties, with the county on each item).

It needs one database change first. It only ADDS columns; nothing is removed or rewritten except copying the county already stored inside old Tioga/Jefferson form rows into the new column:

    ALTER TABLE groups ADD COLUMN county TEXT NOT NULL DEFAULT 'broome';
    ALTER TABLE submissions ADD COLUMN county TEXT NOT NULL DEFAULT 'broome';
    UPDATE submissions SET county = json_extract(payload,'$.county')
      WHERE json_valid(payload) AND json_extract(payload,'$.county') IN ('tioga','jefferson');
    CREATE INDEX IF NOT EXISTS groups_county ON groups(county, status);
    CREATE INDEX IF NOT EXISTS submissions_county ON submissions(county, kind, status);

Order: database change → `git apply staging/community-backend/county-backend.patch` → guards → push. Pushing the code before the database change would break group and post saving.
After that: copy /community pages to Tioga/Jefferson (county name, towns), then wire Johnny's volunteer patch.
