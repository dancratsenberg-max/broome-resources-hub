#!/usr/bin/env python3
"""Dec 29 Sarge (Deeds filing: IndexNow wiring). After a production deploy, tell IndexNow which pages changed.

    python3 tools/indexnow.py <county> <base_sha> <head_sha> [--dry-run]

Only HTML pages that changed in this publish are sent (data, assets and functions are not pages).
The key is public by design: IndexNow checks it against https://<host>/<key>.txt on each county host.
Never fails a deploy: any error is printed and the script exits 0.
"""
import json, subprocess, sys, urllib.request

KEY = 'c04b7afb6c3f4729ac795b7b6ff41f31'
SKIP_DIRS = ('assets/', 'data/', 'functions/', 'admin/', 'community/', 'alerts/', 'vendor/', 'img/', 'images/')

def urls(county, base, head):
    out = subprocess.run(['git', 'diff', '--name-only', '--diff-filter=AMR', base, head, '--', f'sites/{county}/'],
                         capture_output=True, text=True, check=True).stdout.split()
    host = f'https://{county}.resourcehubs.org/'
    res = []
    for f in out:
        rel = f[len(f'sites/{county}/'):]
        if not rel.endswith('.html') or rel.startswith(SKIP_DIRS) or rel in ('404.html',) or rel.startswith('place-view'):
            continue
        rel = rel[:-len('index.html')] if rel.endswith('index.html') else rel
        res.append(host + rel)
    return sorted(set(res))

def main():
    county, base, head = sys.argv[1:4]
    dry = '--dry-run' in sys.argv
    try:
        L = urls(county, base, head)
    except Exception as e:
        print('indexnow: could not list changes:', e); return
    print(f'indexnow: {county}: {len(L)} changed pages')
    host = f'{county}.resourcehubs.org'
    for i in range(0, len(L), 10000):
        body = {'host': host, 'key': KEY, 'keyLocation': f'https://{host}/{KEY}.txt', 'urlList': L[i:i + 10000]}
        if dry:
            print(json.dumps({**body, 'urlList': body['urlList'][:5], 'count': len(body['urlList'])})); continue
        try:
            req = urllib.request.Request('https://api.indexnow.org/indexnow', data=json.dumps(body).encode(),
                                         headers={'Content-Type': 'application/json; charset=utf-8'}, method='POST')
            with urllib.request.urlopen(req, timeout=30) as r:
                print('indexnow: sent', len(body['urlList']), 'status', r.status)
        except Exception as e:
            print('indexnow: submission error (deploy unaffected):', e)

if __name__ == '__main__':
    main()
