import re,os,json
UTIL={'broome':('NYSEG','NYSEG customer service: <a href="tel:+18005722111">1-800-572-1111</a>, or the number on your bill'),
      'tioga':('NYSEG','NYSEG customer service: <a href="tel:+18005722111">1-800-572-1111</a>, or the number on your bill'),
      'jefferson':('your electric or gas company (National Grid or NYSEG)','The customer service number printed on your bill')}
N={'broome':'Broome','tioga':'Tioga','jefferson':'Jefferson'}
def ext(u,t): return f'<a href="{u}" target="_blank" rel="noopener">{t}</a> <span class="sc-ext">(opens another website)</span>'
for c,n in N.items():
    uname,ucall=UTIL[c]
    cards=[
     ('📱','Text about an unpaid toll or E-ZPass bill','"Your vehicle has an unpaid toll. Pay now to avoid late fees." It comes from a strange number with a link.',
      ['Do not tap the link.','Real E-ZPass texts come from 39769 and start with "EZPNY." E-ZPass and Tolls By Mail never ask for card numbers or passwords by text or email.',
       'To check, call E-ZPass at <a href="tel:+18003338655">1-800-333-8655</a> or Tolls By Mail at <a href="tel:+18448268400">1-844-826-8400</a>.'],
      [ext('https://www.governor.ny.gov/news/governor-hochul-warns-consumers-e-zpass-text-message-scam','NY State warning about E-ZPass texts')]),
     ('🚗','Text about a traffic ticket or DMV fine','A text says you owe a ticket or DMV fee and links to a site that looks official.',
      ['Do not tap the link or type in personal information.','Look up any ticket yourself on the real DMV or court website, or call the court.'],
      [ext('https://www.governor.ny.gov/news/governor-hochul-warns-new-yorkers-about-scam-texts-and-imitation-websites-seeking-personal','NY State warning about ticket and fee texts')]),
     ('💡',f'Call saying your power or heat gets shut off today',f'Someone says they are from {uname}: pay right now or your service is cut off, often with a prepaid card.',
      ['Hang up. Do not use the call-back number they give you.',f'Call your utility yourself. {ucall}.','Real utilities send notices before a shutoff and do not take prepaid debit cards. They do not come to your door to sign you up for savings.'],
      [ext('https://www.nyseg.com/w/nyseg-and-rge-warn-customers-of-new-scam-attempts','NYSEG scam warning')]),
     ('💳','Someone stealing SNAP or cash benefits off your EBT card','Thieves put card readers ("skimmers") over store machines and copy your card and PIN, then drain your benefits.',
      ['Freeze your EBT card in the ebtEDGE app when you are not using it, and change your PIN often.','Cover the keypad when you type your PIN. If a card reader looks loose or bulky, tell the store and don\'t swipe.',
       'If benefits go missing, call the EBT helpline at <a href="tel:+18883286399">1-888-328-6399</a> for a new card and PIN, and tell your county Social Services office.'],
      [ext('https://otda.ny.gov/cardfreeze','NY OTDA: freeze your EBT card'),ext('https://otda.ny.gov/workingfamilies/EBT-scam-alert.asp','NY OTDA: EBT scam alert')]),
     ('🏛️','Caller says they are from the government','Social Security, the IRS, Medicare, police or a court calls and says something bad happens unless you pay or give your information.',
      ['Hang up. Government agencies do not call to demand payment right away.','Never pay with gift cards, wire transfers, crypto or a payment app. Medicare sends its cards free; you never pay for one.'],
      [ext('https://consumer.ftc.gov/articles/how-avoid-government-impersonation-scam','FTC: government impersonation scams')]),
     ('🎁','Anyone who asks you to pay with gift cards','A caller or message tells you to buy gift cards and read them the numbers or send a photo of the back.',
      ['Stop. Anyone who asks to be paid with gift cards is a scammer.','If you already did, call the gift card company right away with your receipt, then report it.'],
      [ext('https://consumer.ftc.gov/articles/avoiding-and-reporting-gift-card-scams','FTC: gift card scams')]),
    ]
    if c=='broome':
        cards.append(('🏠','Someone trying to steal your house (deed theft)','A fake deed or mortgage is filed in your name, often against older or inherited homes.',
          ['Sign up for the Broome County Clerk\'s free Fraud Alert. It emails you when anything is recorded in your name.'],
          [ext('https://searchiqs.com/fraudalert/?CC=NYBRO','Sign up for Fraud Alert'),ext('https://ag.ny.gov/publications/deed-theft','NY Attorney General: deed theft guide')]))
    body=''.join(f'<article class="sc-card"><h2><span aria-hidden="true">{i}</span> {t}</h2><p class="sc-what"><b>What it looks like:</b> {w}</p><ul>'+''.join(f'<li>{d}</li>' for d in do)+'</ul><p class="sc-src">'+' · '.join(src)+'</p></article>' for i,t,w,do,src in cards)
    report=('<section class="sc-report"><h2>Got scammed, or almost?</h2><ul>'
            '<li>Report it to the Federal Trade Commission: '+ext('https://reportfraud.ftc.gov','ReportFraud.ftc.gov')+'</li>'
            '<li>Report it to New York State: '+ext('https://dos.ny.gov/consumer-protection','NYS Division of Consumer Protection')+' (helpline <a href="tel:+18006971220">1-800-697-1220</a>) or the '+ext('https://ag.ny.gov/consumer-frauds/filing-a-consumer-complaint','NY Attorney General')+' (help line <a href="tel:+18007717755">1-800-771-7755</a>)</li>'
            '<li>If you lost money or someone threatened you, call your local police (use 911 only for an emergency).</li>'
            '<li>Call your bank or card company right away if you gave out a card or account number.</li></ul>'
            '<p class="sc-small">Not sure if something is real? Hang up and call the company or agency yourself, using a number from your bill, the back of your card, or their official website. Never use a number or link the caller or message gives you.</p></section>')
    src=open(f'{c}/today/index.html',encoding='utf-8').read()
    s=src.replace('<title>Food &amp; Basics Today · ','<title>Scam Alerts · ')
    s=re.sub(r'<meta name="description" content="[^"]*">',f'<meta name="description" content="Scams going around in {n} County, NY: fake toll and ticket texts, utility shutoff calls, EBT skimming, government impostors and gift card scams. What to do and where to report.">',s,count=1)
    s=re.sub(r'<link rel="stylesheet" href="../assets/today-basics.css[^"]*">','<link rel="stylesheet" href="../assets/scams.css?v=20261216c">',s)
    main=(f'<main class="wrap pg" id="main">\n <p class="crumb"><a href="../index.html">Home</a> › Scam Alerts</p>\n <h1 class="brhg-h">Scam Alerts</h1>\n'
          f' <p class="lead brhg-on-backdrop">Scams going around {n} County right now, how to spot them, and what to do. One rule beats them all: hang up and call back yourself, using a number you know is real.</p>\n'
          f' <div class="sc-grid">{body}</div>\n {report}\n <p class="sc-small brhg-on-backdrop">Checked against official warnings Dec 16, 2026. Scams change fast; if you see a new one, <a href="/tools/contact.html">tell us</a>.</p>\n</main>')
    s,k=re.subn(r'<main class="wrap pg" id="main">.*?</main>',lambda m: main,s,count=1,flags=re.S); assert k==1
    s=re.sub(r'<script src="../assets/today-basics.js[^"]*" defer></script>\n?','',s)
    os.makedirs(f'{c}/scams',exist_ok=True); open(f'{c}/scams/index.html','w',encoding='utf-8').write(s)
    # homepage card
    ip=f'{c}/index.html'; h=open(ip,encoding='utf-8').read()
    m=re.search(r'window\.BRH_PHONE=(\{.*?\});</script>',h); cfg=json.loads(m.group(1))
    if not any(x['t']=='Scam Alerts' for x in cfg['cards']):
        cfg['cards'].append({'icon':'🛡️','t':'Scam Alerts','s':'Fake toll texts, shutoff calls','u':'/scams/'})
        h=h.replace(m.group(1),json.dumps(cfg,ensure_ascii=False)); open(ip,'w',encoding='utf-8').write(h)
    print(c,len(cards))
