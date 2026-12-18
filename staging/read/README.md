# Read pages (Jina Reader)

For anyone on the crew who needs the text of web pages.

1. Make a file here named for the job, for example `tioga-pantry-hours.txt`.
2. Put one web address per line. Lines starting with `#` are notes.
3. Push it. The "Read pages" job runs by itself and saves each page's clean text to `out/<job name>/`, with `index.md` listing what worked and what failed. It reads PDFs too.

Add more addresses to the same file later and push again. Pages already read are skipped.
Up to 300 pages per run; a longer list finishes on the next push or a hand run (Actions > Read pages > Run workflow).

NEVER put the Jina key (or any key) in this repo. The repo is public. The job gets the key from GitHub's secrets vault (JINA_API_KEY).
