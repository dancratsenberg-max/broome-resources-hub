#!/usr/bin/env node
// Read-only. Builds the mini-apps registry (42 tools, from the desk's Dec 5 clickables audit) and
// compares it with a build's site/data/tools.json. Writes review files under out/ only.
// Usage: node tools/tools_registry.mjs --tools-json <site/data/tools.json> [--out out/tools_registry.json]
import fs from 'node:fs'; import path from 'node:path';
// [no, name, page, section, county availability, built-differently note]
const B='broome', ALL='all';
export const REGISTRY = [
[1,'Hub Apps & Tools','apps/index.html',ALL],[2,'Broome County Health Finder','apps/my-list/broome-county-health-finder.html',B],
[3,'Deadlines Tracker','apps/my-list/deadlines-tracker.html',ALL],[4,'Focus & Calm Timer','apps/my-list/focus-calm-timer.html',ALL],
[5,'Broome Help Finder','apps/my-list/help-finder.html',ALL,'Tioga/Jefferson copy: one fewer picker, one more typing field'],
[6,'Help Right Now','apps/my-list/help-right-now.html',B],[7,'Plain-English Letter Helper','apps/my-list/letter-helper.html',ALL],
[8,'My Day / My Path','apps/my-list/my-day-my-path.html',ALL],[9,'My List Workspace','apps/my-list/my-list-workspace.html',ALL],
[10,'Notion-Lite Notes','apps/my-list/notes.html',B],[11,'Paper-Photo Auto-Fill','apps/my-list/paper-photo-autofill.html',B],
[12,'Broome Radio','apps/my-list/radio-player.html',ALL],[13,'Today','apps/my-list/today-panel.html',B],
[14,'Before You Go','apps/tools/before-you-go.html',ALL],[15,'Caregiver & Benefit Navigator','apps/tools/caregiver-benefit-navigator.html',ALL],
[16,'Community Calendar','apps/tools/community-calendar-gemini-nov26.html',B],[17,'Compare Options','apps/tools/compare-options.html',B],
[18,'Mood & Trigger Check-In','apps/tools/mood-trigger-checkin.html',ALL],[19,'Move-In Money Calculator','apps/tools/move-in-money-calculator.html',ALL],
[20,'Needs / Wants / Musts / Shoulds','apps/tools/needs-wants-musts-shoulds.html',ALL],[21,'Open Right Now Pantry Finder','apps/tools/open-right-now-pantry-finder.html',B],
[22,'My Calendar','apps/tools/personal-calendar.html',ALL],[23,'Plan My Trip','apps/tools/plan-my-trip.html',B],
[24,'Resume Builder','apps/tools/resume-builder-paste-nov26.html',ALL],[25,'Symptom & Appointment Prep Pad','apps/tools/symptom-appointment-prep-pad.html',ALL],
[26,'Tenant Rights Checklist','apps/tools/tenant-rights-checklist.html',ALL],[27,'What Else Can Help?','apps/tools/what-else-can-help.html',B],
[28,'Bus Planner','bus-planner.html',ALL,'Tioga/Jefferson: thin copy (1 button, no route pickers)'],[29,'Weather','local-weather.html',ALL],
[30,'Offline Readiness','offline-readiness.html',ALL],[31,'Accessibility & Language','tools/access.html',ALL],[32,'Ayuda en español','tools/ayuda.html',ALL],
[33,'Community Tools','tools/community-tools.html',ALL],[34,'Contact & Corrections','tools/contact.html',ALL],[35,'County Info & Today','tools/county-info.html',ALL],
[36,'Explore & Discover','tools/explore.html',ALL],[37,'Step-by-Step Guides','tools/guides-index.html',ALL],[38,'My List','tools/my-list.html',ALL],
[39,'Pick Your Situation','tools/situations.html',ALL],[40,'Upcoming Events','tools/upcoming.html',B],
[41,'Volunteer Center','tools/volunteer.html',ALL,'Tioga/Jefferson carry their own 16-listing version (held page on Broome)'],[42,'Translator','translator.html',ALL]
].map(([no,name,page,counties,note])=>({no,name,page,counties,note:note||''}));
const norm=s=>String(s).toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
export function compare(reg, toolsJson){
  const items=(toolsJson.groups||[]).flatMap(g=>(g.tools||[]).map(t=>({...t,group:g.name})));
  const base=u=>String(u||'').replace(/^\/+/,'').replace(/[?#].*$/,'');
  return reg.map(r=>{
    const byPage=items.find(i=>base(i.u)===r.page);
    const byName=items.find(i=>norm(i.n)===norm(r.name));
    return {...r,in_drawer:!!(byPage||byName),matched_by:byPage?'page':byName?'name':'',drawer_name:(byPage||byName)?.n||'',drawer_group:(byPage||byName)?.group||''};
  });
}
if (process.argv[1]===new URL(import.meta.url).pathname){
  const a=process.argv.slice(2),f={}; for(let i=0;i<a.length;i+=2)f[a[i].slice(2)]=a[i+1];
  const out=path.resolve(f.out||'out/tools_registry.json');
  if(!out.startsWith(path.resolve('out')+path.sep)){console.error('output must be under out/');process.exit(2);}
  const tj=JSON.parse(fs.readFileSync(f['tools-json'],'utf8'));
  const rows=compare(REGISTRY,tj);
  const res={source:'Annabelle Dec 5 INVENTORY (Deeds clickables audit), 42 tools on Broome; 33 on Tioga and Jefferson',total:rows.length,
    broome_only:rows.filter(r=>r.counties===B).length,all_counties:rows.filter(r=>r.counties===ALL).length,
    in_drawer:rows.filter(r=>r.in_drawer).length,not_in_drawer:rows.filter(r=>!r.in_drawer).map(r=>`${r.no} ${r.name}`),drawer_items_total:(tj.groups||[]).reduce((n,g)=>n+(g.tools||[]).length,0),rows};
  fs.mkdirSync(path.dirname(out),{recursive:true}); fs.writeFileSync(out,JSON.stringify(res,null,1));
  console.log(JSON.stringify({total:res.total,broome_only:res.broome_only,all_counties:res.all_counties,in_drawer:res.in_drawer,not_in_drawer:res.not_in_drawer,drawer_items_total:res.drawer_items_total}));
}
