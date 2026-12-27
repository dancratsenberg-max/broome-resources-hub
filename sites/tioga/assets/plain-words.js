/* plain-words.js (GEM-2, Deeds ruling Dec 26; Scott's pattern accepted by the desk in early Dec): door names keep the words
   the services use, and a quiet plain-language line sits under the hard word. Headings and tile titles only, once each.
   General meanings only: no eligibility promises, no places, no phone numbers. */
(function(){
  var G=[
   ['Code Blue','Extra overnight shelter that opens on dangerously cold nights.'],
   ['Crisis respite','A short, calm stay away from home for an adult going through a mental health crisis, instead of the hospital.'],
   ['Respite','Short breaks for family caregivers while someone else looks after your loved one.'],
   ['Vital records','Official papers like birth, death and marriage certificates.'],
   ['Paratransit','A ride service for people whose disability makes the regular bus hard to use.'],
   ['Kinship care','When a grandparent, relative or family friend raises a child whose parents can\u2019t.'],
   ['Lactation','Help with breastfeeding and pumping.'],
   ['Supportive housing','Housing that comes with services, like a case manager, to help people stay housed.'],
   ['Harm reduction','Help that keeps people who use drugs safer, like naloxone and clean supplies, with no judgment.'],
   ['Medication-assisted treatment','Medicines like buprenorphine or methadone, with counseling, to treat opioid or alcohol addiction.'],
   ['Naloxone','A medicine, often called Narcan, that can reverse an opioid overdose.'],
   ['Peer advocates','People with lived experience who help you find your way through services.'],
   ['Care managers','Someone who helps you plan and connect your health and social services.'],
   ['Benefits navigators','People who help you find and apply for programs like SNAP, Medicaid or HEAP.'],
   ['Hospice','Comfort care at the end of life, at home or in a facility.'],
   ['Palliative care','Care that eases pain and symptoms of a serious illness, at any stage.'],
   ['Mold remediation','Finding and safely removing mold from a home.'],
   ['Weatherization','Fixes like insulation and sealing drafts that make a home warmer and cheaper to heat.'],
   ['Reentry','Help for people coming home from jail or prison.'],
   ['Detox','Medical help to stop drinking or using drugs safely.'],
   ['Withdrawal management','Medical help to stop drinking or using drugs safely.'],
   ['Sober living','Shared housing where everyone agrees to stay alcohol- and drug-free.'],
   ['Adult day care','A daytime program with activities and supervision for older adults or adults with disabilities.'],
   ['Congregate meals','Low-cost or free group meals for older adults at a community site.'],
   ['GED','A test that earns a New York high school equivalency diploma.'],
   ['ESL','English classes for people who speak another language.'],
   ['BOCES','A regional education agency that runs job training, adult classes and special programs.'],
   ['Early intervention','Free help for babies and toddlers with delays in talking, moving or learning.'],
   ['HEAP','New York\u2019s Home Energy Assistance Program, which helps with heating bills.'],
   ['SNAP','Food benefits on an EBT card, sometimes called food stamps.'],
   ['WIC','Food, formula and nutrition help for pregnant people, new parents and young kids.'],
   ['Medicaid','Free or low-cost health coverage from New York State.'],
   ['Fair hearing','Asking a judge to review a benefits decision you think is wrong.'],
   ['Order of protection','A court order that tells someone to stay away from you or stop hurting you.'],
   ['Guardianship','A court gives someone the right to make decisions for a person who can\u2019t make them alone.'],
   ['Sliding scale','Fees that go up or down based on your income.'],
   ['Eviction','When a landlord goes to court to make a tenant leave.'],
   ['Intake','The first meeting or paperwork where a program learns your situation.'],
   ['Referral','A formal send-off from one helper or agency to another program.'],
   ['Voucher','A program credit that pays part of a cost, like rent, directly to the provider.'],
   ['Subsidy','Program money that lowers what you pay for housing, child care or utilities.'],
   ['Appeal','Asking a program to look at your case again after a denial.'],
   ['Ostomy','A surgical opening for waste, with a pouch worn outside the body.'],
   ['Pre-K','Free school for 3- and 4-year-olds, offered through many school districts.'],
   ['Head Start','A free early-learning program for young kids from families with lower incomes.']
  ];
  G.sort(function(a,b){return b[0].length-a[0].length;});
  var css=document.createElement('style');css.textContent='.plainw{display:block;font-weight:400;font-size:.78em;opacity:.85;margin-top:2px;line-height:1.3}';document.head.appendChild(css);
  function run(){
    var els=document.querySelectorAll('main h1, main h2, main h3, h1, .tile h3, .tile b, .card h3, .sit-folder-btn span:first-child');
    var done={};
    for(var i=0;i<els.length;i++){var el=els[i];if(el.querySelector('.plainw')||el.closest('[data-county-line],nav,header .brand'))continue;
      var t=el.textContent;
      for(var j=0;j<G.length;j++){var w=G[j][0];var re=new RegExp('(^|[^A-Za-z])'+w.replace(/[.*+?^${}()|[\]\\-]/g,'\\$&')+'(?![A-Za-z])','i');
        if(re.test(t)){ if(done[w]&&el.tagName!=='H1')break; var s=document.createElement('small');s.className='plainw';s.textContent=G[j][1];el.appendChild(s);done[w]=1;break;}}
    }
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run);else run();
})();

/* tel-links (Sarge, Dec 26; Deeds ruling C-6: a number you can't tap is a broken door).
   Turns plain 10-digit US phone numbers in page text into tap-to-call links. Skips existing links,
   form fields, code and scripts. Only full 10-digit numbers match, so 3-digit lines are never touched. */
(function(){
  if(window.__telLinks)return;window.__telLinks=1;
  var RE=/(^|[^\d])(\(?([2-9]\d{2})\)?[ .\u2011-]?([2-9]\d{2})[.\u2011-](\d{4}))(?!\d)/g;
  var SKIP={A:1,SCRIPT:1,STYLE:1,TEXTAREA:1,INPUT:1,SELECT:1,OPTION:1,CODE:1,PRE:1,BUTTON:1,LABEL:1,TITLE:1};
  function ok(n){for(var p=n.parentNode;p&&p.nodeType===1;p=p.parentNode){if(SKIP[p.nodeName]||p.isContentEditable||(p.hasAttribute&&p.hasAttribute('data-no-tel')))return false;}return true;}
  function run(root){
    var w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,null),list=[],n;
    while((n=w.nextNode())){if(/\d{3}.?\d{4}/.test(n.nodeValue)&&ok(n))list.push(n);}
    list.forEach(function(t){
      var s=t.nodeValue,last=0,f=document.createDocumentFragment(),m,hit=false;RE.lastIndex=0;
      while((m=RE.exec(s))){
        var start=m.index+m[1].length;hit=true;
        f.appendChild(document.createTextNode(s.slice(last,start)));
        var a=document.createElement('a');a.href='tel:+1'+m[3]+m[4]+m[5];a.textContent=m[2];f.appendChild(a);
        last=start+m[2].length;
      }
      if(!hit)return;f.appendChild(document.createTextNode(s.slice(last)));t.parentNode.replaceChild(f,t);
    });
  }
  function go(){try{run(document.body);}catch(e){}}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go();
})();
