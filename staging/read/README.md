# Read lists

One web address per line. Push a `.txt` here and the "Read pages" job saves each page's text under `out/<list name>/`.

From Dec 30, 2026 (Dan's word through Deeds): **new lists start with the line `# engine: crawl4ai`.** That reader is free, open
source and runs inside the job, with no key and no 20-pages-a-minute cap. Limits: pages we have not tried only. A page that
failed, showed a robot check or refused the reader is not tried again another way. (`RETRY_FAILED=1` exists for our own
key failures only.)
