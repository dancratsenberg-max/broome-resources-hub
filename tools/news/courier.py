"""Yesterday's News courier — runs in the Composio workbench (uses run_composio_tool / proxy_execute).
Carries Runt's staged editions from Drive to the repo; the 6:30 publisher (GitHub Action) does the rest.
  Drive: Pen Pals > Runt — in-tray > "Yesterday's News — STAGING" -> files <county>-<YYYY-MM-DD>.json
  Repo:  staging/news/<county>/<YYYY-MM-DD>.json on main (a push to staging/ does not deploy)
After copying, the Drive file moves to "Yesterday's News — PUBLISHED". A receipt goes to Runt's in-tray.
Call: courier(dry=False) -> dict summary."""
import base64, io, json, re, sys, datetime as dt, requests
STAGING = '11rFBo2F06mz83VKNwZov3AiNKvpKnlG6'; PUBLISHED = '1mMXP9AR8JgZSpddYA-l080ewIfgBHsBI'; RUNT_INTRAY = '1sTzOr_kizPxf-ue0UXs4O2EGIIBQ1QYs'
REPO = '/repos/dancratsenberg-max/broome-resources-hub/contents/'
def _q(fn, *a, **k):
    o = sys.stdout; sys.stdout = io.StringIO()
    try: return fn(*a, **k)
    finally: sys.stdout = o
def _data(r):
    d = r.data if hasattr(r, 'data') else r
    return d.get('data', d) if isinstance(d, dict) else d
def _read(fid):
    r, e = _q(run_composio_tool, 'GOOGLEDRIVE_DOWNLOAD_FILE', {'fileId': fid})
    if e: return None
    m = re.search(r'"(s3url|s3_url)":\s*"([^"]+)"', json.dumps(r))
    return requests.get(m.group(2)).text if m else None
def courier(dry=False):
    r, e = _q(run_composio_tool, 'GOOGLEDRIVE_FIND_FILE', {'q': f"'{STAGING}' in parents and trashed=false", 'pageSize': 50, 'fields': 'files(id,name,mimeType)'})
    files = (r.get('data', {}) or {}).get('files', []) if not e else []
    out = {'found': [f['name'] for f in files], 'carried': [], 'problems': []}
    for f in files:
        txt = _read(f['id'])
        try:
            ed = json.loads(re.sub(r'^﻿', '', (txt or '').strip()))
            c, d = ed['county'], ed['news_date']; dt.date.fromisoformat(d)
            assert c in ('broome', 'tioga', 'jefferson')
        except Exception as ex:
            out['problems'].append(f"{f['name']}: not a readable edition ({type(ex).__name__}) — left in STAGING"); continue
        if dry: out['carried'].append(f'{c}/{d} (dry run)'); continue
        path = f'staging/news/{c}/{d}.json'
        g, _ = _q(proxy_execute, 'GET', REPO + path, 'github', query_params={'ref': 'main'})
        sha = (_data(g) or {}).get('sha') if isinstance(_data(g), dict) else None
        body = {'message': f"Yesterday's News staged: {c} {d} (from Runt's Drive staging)", 'content': base64.b64encode(json.dumps(ed, ensure_ascii=False, indent=1).encode()).decode(), 'branch': 'main'}
        if sha: body['sha'] = sha
        p, pe = _q(proxy_execute, 'PUT', REPO + path, 'github', body=body)
        if pe: out['problems'].append(f"{f['name']}: could not stage in repo ({str(pe)[:80]})"); continue
        _q(proxy_execute, 'PATCH', f"https://www.googleapis.com/drive/v3/files/{f['id']}", 'googledrive', query_params={'addParents': PUBLISHED, 'removeParents': STAGING})
        out['carried'].append(f'{c}/{d}')
    now = dt.datetime.utcnow().strftime('%Y-%m-%d %H:%M UTC')
    if not dry:
        note = f"# Courier receipt — Yesterday's News — {now}\n\nCarried to the publisher: {', '.join(out['carried']) or 'nothing'}\n\nProblems: {'; '.join(out['problems']) or 'none'}\n\nThe 6:30 AM publisher ships whatever was carried. Anything not carried is not published.\n"
        _q(run_composio_tool, 'GOOGLEDRIVE_CREATE_FILE_FROM_TEXT', {'file_name': f"Yesterday's News — courier receipt — {now}.md", 'text_content': note, 'parent_id': RUNT_INTRAY, 'mime_type': 'text/markdown'})
    return out
