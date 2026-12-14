#!/usr/bin/env python3
"""make_r71.py signin <in> <out> | hubdata <in> <out> <toolpics.json> | topic <in> <out>     (idempotent)
Dan's Medication & Coverage / Safety header ruling, universal:
- signin: Sign in (or your name + Sign out) moves to the LEFT corner; Support the Hub stays top RIGHT; the duplicate Support pills
  (shell pill row .sh-support, topic header .tr-top .sup) are removed once the bar is up. Quick Exit untouched.
- hubdata: every tool on a topic's "Tools for this section" rail gets a picture (existing Hub pictures only; map in toolpics-r71.json).
- topic: the "Find a doctor" style boxes (.brh-r26-box) become compact dark-glass panels with readable links; the river header uses the
  homepage's brighter treatment and fades into the page (no seam); the breadcrumb no longer repeats the page title."""
import sys, json
kind = sys.argv[1]
def rw(src, out, fn):
    s = open(src, encoding='utf-8').read()
    if 'r71' not in s: s = fn(s)
    open(out, 'w', encoding='utf-8').write(s)
def signin(s):
    A = "var left = document.createElement('span');\n    if (!isHome && !document.querySelector('.sh-btns #speakBtn') && !document.querySelector('a.home')) left.innerHTML = '<a href=\"/\" style=\"' + SUPPORTPILL + '\">&#8962; Home</a>';\n    bar.appendChild(left);\n    var right = document.createElement('span');\n    if (user && user.username) {\n      right.innerHTML = '<a href=\"/account/\" style=\"' + GOLD + '\">&#128100; ' + esc(user.username) + '</a> <button type=\"button\" id=\"brh-signout\" style=\"' + PLAIN + '\">Sign out</button> <a href=\"/support.html\" style=\"' + SUPPORTPILL + '\">&#10084; Support the Hub</a>';\n    } else {\n      right.innerHTML = '<a href=\"/account/\" style=\"' + GOLD + '\">Sign in</a> <a href=\"/support.html\" style=\"' + SUPPORTPILL + '\">&#10084; Support the Hub</a>';\n    }\n    bar.appendChild(right);"
    assert s.count(A) == 1, 'signin anchor'
    B = ("/* r71 (Dan, Dec 14): Sign in LEFT corner, Support top RIGHT, one Support only. */\n    var left = document.createElement('span');\n    left.setAttribute('style', 'display:inline-flex;gap:8px;align-items:center;flex-wrap:wrap');\n"
         "    var home = (!isHome && !document.querySelector('.sh-btns #speakBtn') && !document.querySelector('a.home')) ? '<a href=\"/\" style=\"' + SUPPORTPILL + '\">&#8962; Home</a> ' : '';\n"
         "    if (user && user.username) {\n      left.innerHTML = home + '<a href=\"/account/\" style=\"' + GOLD + '\">&#128100; ' + esc(user.username) + '</a> <button type=\"button\" id=\"brh-signout\" style=\"' + PLAIN + '\">Sign out</button>';\n"
         "    } else {\n      left.innerHTML = home + '<a href=\"/account/\" style=\"' + GOLD + '\">Sign in</a>';\n    }\n    bar.appendChild(left);\n"
         "    var right = document.createElement('span');\n    right.innerHTML = '<a href=\"/support.html\" style=\"' + SUPPORTPILL + '\">&#10084; Support the Hub</a>';\n    bar.appendChild(right);\n"
         "    try { document.querySelectorAll('.sh-btns a.sh-support, .tr-top a.sup').forEach(function (e) { e.remove(); }); } catch (e) {}")
    return s.replace(A, B, 1)
def hubdata(pics):
    def f(s):
        A = "DEFAULT_TOOLS.forEach(function(x){if(t.length<6&&!seen[x.link||x.id]){seen[x.link||x.id]=1;t.push(x)}});C.tools=t}"
        assert s.count(A) == 1, 'hubdata anchor'
        return s.replace(A, A + "/*r71 pictures on the tools rail (existing Hub pictures only)*/(C.tools||[]).forEach(function(x){if(x&&!x.img){var k=x.link||('#'+x.id);if(TOOLPIC71[k])x.img=TOOLPIC71[k]}});", 1).replace(
            "function enrich(d,slug){", "var TOOLPIC71=" + json.dumps(pics, separators=(',', ':')) + ";/*r71*/\nfunction enrich(d,slug){", 1)
    return f
CSS = ("<style id=\"topic-r71\">/*r71 Dan Dec 14: Medication & Coverage critique, universal on topic pages*/"
       "body[data-page=topic] .brh-r26-box{width:fit-content;max-width:min(100%,760px);margin:10px 0;padding:10px 14px;border:1px solid rgba(185,220,248,.30);border-radius:14px;"
       "background:rgba(1,30,120,.78);color:#fff3dc;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);box-shadow:0 6px 18px rgba(0,10,40,.35)}"
       "body[data-page=topic] .brh-r26-box h2{margin:0 0 4px;font-size:1.05rem;color:#fff3dc}body[data-page=topic] .brh-r26-box p{margin:0 0 6px;font-size:15px;line-height:1.45;color:#fff3dc}"
       "body[data-page=topic] .brh-r26-box ul{margin:4px 0 0 1.1em;padding:0}body[data-page=topic] .brh-r26-box li{margin:2px 0}"
       "body[data-page=topic] .brh-r26-box a{color:#f6dca8;text-decoration:underline;font-weight:700}body[data-page=topic] .brh-r26-box .brh-ext{color:#cfe6fb;opacity:1}"
       "body[data-page=topic] .top .river::before{background-position:center 45%}"
       "body[data-page=topic] .top .river::after{background:linear-gradient(180deg,rgba(9,22,44,.30) 0%,rgba(9,22,44,.42) 55%,rgba(9,22,44,.55) 100%)}"
       "body[data-page=topic] .top .river{-webkit-mask-image:linear-gradient(180deg,#000 78%,transparent 100%);mask-image:linear-gradient(180deg,#000 78%,transparent 100%)}"
       "body[data-page=topic] .crumb{font-size:0}body[data-page=topic] .crumb a{font-size:14px}body[data-page=topic] .crumb a::before{content:\"\\2190\\00a0\"}"
       "html.a-plain body[data-page=topic] .brh-r26-box,html.a-night body[data-page=topic] .brh-r26-box{background:inherit;color:inherit;box-shadow:none}"
       "@media (forced-colors:active){body[data-page=topic] .brh-r26-box{background:Canvas;color:CanvasText}}</style>")
def topic(s):
    import re
    m = list(re.finditer(r'</head\s*>', s, re.I)); assert m, 'no head'
    return s[:m[0].start()] + CSS + s[m[0].start():]
if kind == 'signin': rw(sys.argv[2], sys.argv[3], signin)
elif kind == 'hubdata': rw(sys.argv[2], sys.argv[3], hubdata(json.load(open(sys.argv[4]))))
elif kind == 'topic': rw(sys.argv[2], sys.argv[3], topic)
