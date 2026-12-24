"""Vinny, Dec 23 2026. Dan's go-ahead 10:05 PM ET. Card fixes from HUB INTAKE BENNY-WO2-116 to 214."""
import json,re
F={
'P-2899':dict(phone="607-655-1462"),
'P-5094':dict(phone="800-433-3243"),
'P-20339':dict(address="252 Robinson St, Binghamton, NY 13904"),'P-20348':dict(address="252 Robinson St, Binghamton, NY 13904"),
'P-26198':dict(phone="800-695-4645"),
'P-15375':dict(name="Guthrie Binghamton Pharmacy (was Hope Dispensary)"),
'P-1186':dict(replace=("0.375%","0.40%")),
'P-1480':dict(phone="",address="255 Main St, Kirkwood, NY 13795",what="A community potluck supper on the 4th Wednesday of the month, starting at 5 PM.",hours="4th Wednesday of the month, 5 PM"),
'P-848':dict(phone=""),
'P-26069':dict(name="League of Women Voters of Broome and Tioga Counties",phone="607-444-2583",what="Information about elections, voting and local government. The League doesn't back any party or candidate."),
'P-25690':dict(website=""),
'P-23059':dict(address="709 Conklin Rd, Binghamton, and 1 Clubhouse Rd, Endicott",website="https://www.rocksteadysoutherntierny.com",what="No-contact boxing classes made for people with Parkinson's disease. Call to ask about class times and cost, and about support for caregivers."),
'P-27042':dict(name="Breakthrough T1D (was JDRF)",address="200 Vesey St, 28th Floor, New York, NY"),
'P-2101':dict(address="1500 Vestal Pkwy E, Suite 105, Vestal, NY 13850"),
'P-4305':dict(phone="607-744-8330; 509-474-1812"),
'P-1089':dict(addwhat=" In Broome County, it's run by the Children's Home of Wyoming Conference in Binghamton, 607-788-4237, for ages 11 to 17.",phone="607-788-4237"),
'P-103':dict(phone="518-487-4395",address="1529 Western Ave, Albany, NY"),'P-876':dict(phone="800-669-9777"),'P-300':dict(phone="877-464-4772"),
'P-1123':dict(what="A state tax credit for putting in a geothermal heating system. You may get it as a refund. The limit is $10,000 for systems started July 1, 2025 or later."),
'P-154':dict(phone="866-932-7740"),
'P-162':dict(website="https://www.mercymedical.org",phone="800-296-3797",what="Help getting to a doctor 50 miles away or more if you can't afford the trip: gas cards, bus or train tickets, and flights. Apply on the website. Going in the next 10 days? Call."),
'P-27661':dict(name="Guthrie Binghamton Mental Health (was Lourdes Center for Mental Health)",phone="607-584-4465",address="184 Court St, Binghamton, and 415 E Main St, Endicott"),
'P-25980':dict(phone="315-423-1104",address="300 S State St, Suite 350, Syracuse, NY 13202"),
'P-5093':dict(phone="855-696-2934",website="https://www.militarychildcare.com",what="Help paying for child care near home when there's no room on base. Start at MilitaryChildCare.com. Army families still apply through Child Care Aware, 800-424-2246."),
'P-21302':dict(phone="",address=""),'P-7589':dict(phone="877-715-7817"),
'P-1307':dict(phone="800-221-4792"),'P-390':dict(address="93 Oak St, Binghamton, NY 13905"),'P-26937':dict(address="290 Turnpike Rd, Westborough, MA"),'P-7591':dict(phone="866-805-0990"),'P-1185':dict(phone="888-209-8124"),
'P-5056':dict(phone="844-337-6301",what="Workers' comp help for Broome County. The Binghamton office is closed to the public for construction. You can meet by phone or video. Call to set it up."),
'P-5067':dict(phone="888-525-2267",address="Mail claims to: Building 12, Room 185B, Albany, NY 12226"),
'P-1158':dict(phone="888-527-2567"),
'P-26942':dict(name="EyeCare America (was National Eye Care Project)",phone="877-887-6327",website="https://www.aao.org/eyecareamerica",what="Free eye exams from volunteer eye doctors, for adults 18 and older who qualify."),
'P-1069':dict(phone="844-212-7823"),
'P-28761':dict(name="NYS DOL Public Employee Safety and Health (PESH), Binghamton office",phone="607-721-8211",address="44 Hawley St, Room 901, Binghamton, NY 13901"),
'P-737':dict(phone="800-503-6897",hours="Mon–Fri 9 AM–5 PM"),
'P-18524':dict(phone="607-778-2451"),
'P-6564':dict(name="Children and Youth with Special Health Care Needs (was Physically Handicapped Children's Program)",phone="607-778-2851"),
'P-1208':dict(phone="800-552-6435"),
'P-5081':dict(addwhat=" They answer by email, not by phone."),
'P-2166':dict(phone="607-722-0421",replace=(" [meeting contact removed]. OA Southern Tier Intergroup: 607-722-0421. (An older Wednesday listing for this church is no longer in OA's finder — OA lists the Saturday meeting only.)"," OA Southern Tier Intergroup: 607-722-0421.")),
'P-7486':dict(phone="607-692-3405",what="A club for older adults in the Whitney Point area. It meets at the Northern Broome Senior Center, 12 Strongs Place, Whitney Point. Call the center for the next meeting and trips."),
'P-2794':dict(replace=("17 official DEC launches","18 official DEC launches")),
'P-5135':dict(phone="800-355-7714; 917-661-4500"),'P-9067':dict(phone="800-237-5055; 844-289-0878"),
'P-25827':dict(name="Ogden Hillcrest United Methodist rummage sales",what="The church holds a rummage sale now and then, with cheap clothes and household things. Call for the next date. The church office is open Mon to Thu, 9 AM to 2 PM."),
'P-1201':dict(replace=("217 Main St, Owego","110 Central Ave, rear entrance, Owego"),replace2=("Mondays 2:00 PM and Thursdays 5:00 PM","Thursdays 5:00 PM")),
'P-789':dict(hours="School year: Mon–Thu 10 AM–8 PM, Fri 10 AM–6 PM. Breaks and summer: Mon–Fri 9 AM–5 PM"),
'P-25926':dict(phone="800-599-4327"),'P-222':dict(phone="888-796-1234; 314-222-0472"),'P-793':dict(phone="315-882-6781 (Central New York); 518-382-1454"),
'P-418':dict(what="Free soccer for kids with special needs, run by Binghamton University students. Email topsoccer@binghamtonsa.org to join.",email="topsoccer@binghamtonsa.org"),
'P-821':dict(phone="607-754-3368",address="Field: 320 Vestal Pkwy E, Vestal, NY 13850"),
'P-248':dict(phone="833-452-0096"),
'P-1059':dict(phone="518-485-1597"),'P-574':dict(phone="800-382-4663"),'P-1386':dict(phone="607-778-6543"),'P-232':dict(phone="607-366-0833"),
'P-7574':dict(addwhat=" They deliver in the Hudson Valley and New York City, so call before you count on them here."),
'P-681':dict(phone=""),'P-682':dict(phone=""),
'P-7765':dict(name="VA-covered urgent care, no referral needed",phone="800-698-2411",what="Signed up for VA health care? You can go to an urgent care clinic in the VA's network for small injuries and illnesses, with no referral. Call first to find one, and press 1, 3, 1."),
'P-7704':dict(phone="877-827-3702 (option 6)",what="Behind on a VA home loan? A VA loan technician will help you try to keep your home. It's free. Call as soon as you miss a payment."),
'P-25958':dict(phone="607-843-3100; admissions 607-843-3121"),
'P-7505':dict(name="Widow and widowers support group, Johnson City Senior Center",phone="607-797-3145",address="30 Brocton St, Johnson City, NY 13790",hours="January 5 and 19, 2027, 10 to 11:30 AM. Call for later dates",what="A support group for people whose husband or wife has died. It meets at the Johnson City Senior Center."),
'P-845':dict(phone="",email="nyalawfa@gmail.com"),
'P-14723':dict(what="At the Bundy Museum. The museum has been closed for now since August 22, 2026. Call before you go."),
'P-2157':dict(address="31 Front St, Binghamton, NY 13905"),
'P-5439':dict(what="A battery recycling startup with a lab on Hawley Street. It isn't a drop-off place for the public."),
'P-2784':dict(phone="607-778-5423"),
'P-1377':dict(name="Free Fishing Days and fishing rod lending (New York State DEC)",hours="2027: February 13 and 14, June 26 and 27, September 25, November 11",what="Six days a year, anybody can fish in fresh water in New York with no license: February 13 and 14, June 26 and 27, September 25 and November 11, 2027. All the other fishing rules still count. Kids under 16 never need a license. You can borrow a fishing rod free, too."),
'P-16541':dict(name="Every Cat's Dream (was Every Dog's Dream Rescue)",what="A cat rescue in Vestal."),
'P-4994':dict(phone="",email="w2ow@arrl.org"),
'P-2334':dict(what="Free online chats for people whose pet has died, or is dying. Trained volunteers run them. Pet loss chats are Sunday, 2 to 4 PM and 8 to 10 PM, and Monday, Tuesday and Thursday, 8 to 10 PM Eastern."),
'P-1832':dict(name="Phelps Mansion Museum",hours="Friday to Sunday, 11 AM–3 PM",address="191 Court St, Binghamton, NY 13901",what="A grand old house from 1870 you can tour. Call for ticket prices and events."),
'P-23340':dict(address="5995 County Route 20, Bainbridge, NY 13733"),
'P-2658':dict(phone="",hours="1st, 3rd and 5th Fridays, 7–8 AM"),
'P-1529':dict(name="Swing dancing at the Polish Community Center",hours="Tuesdays, 7–9:30 PM",what="Swing dancing every Tuesday with the Southern Tier Swing Dance Society. A beginner lesson starts at 7 PM and open dancing at 7:45. $5, cash. You don't need a partner."),
'P-468':dict(phone="607-797-3757",hours="After school: Tue and Thu, 4–6 PM, when school's in",what="A neighborhood center in downtown Johnson City. The free after-school program is for ages 4 to 18, with games, cooking, dance, art, science and dinner."),
'P-9114':dict(name="VFW National Home",phone="800-424-8360",hours="Mon–Fri 8 AM–4 PM",what="Free housing in Michigan for military and veteran families with kids, plus child care and help planning what's next. They also help families in every state by phone, free. You don't have to be in the VFW."),
'P-28024':dict(name="Free movies, music and books with your library card (Hoopla and Libby)",phone="607-778-6400",address="Broome County Public Library, 185 Court St, Binghamton, NY 13901",website="https://www.thebcpl.org/ebooks-and-audiobooks",what="Stream movies and music on Hoopla, and borrow ebooks and audiobooks on Libby. It's free with your library card, and there are no late fees."),
'P-13260':dict(what="Puts in court-ordered car breathalyzers (ignition interlocks)."),'P-13261':dict(what="Puts in court-ordered car breathalyzers (ignition interlocks)."),
'P-12579':dict(what="Fixes stoves, fridges, washers and other appliances."),
'P-13771':dict(phone="877-472-6915",website="https://www.identogo.com",what="Fingerprints for jobs and licenses. Call IdentoGO first to make an appointment and ask which place is closest."),
'P-24403':dict(name="BC Laundry, Main Street",phone="607-304-2772",hours="Daily 6 AM–10 PM",what="Laundromat. Takes cash, cards and phone pay. BC Laundry has four more: 1367 Upper Front St, Binghamton, and 96 Martha Rd, Vestal, both open 24 hours, and 56 N Kelly Ave and 120 Vestal Ave, Endicott."),
'P-4276':dict(name="BC Laundry, Vestal Avenue (was Super-X)",phone="607-304-2772",website="https://bclaundry.com/locations",hours="Daily 6 AM–10 PM",what="Laundromat. Takes cash and quarters."),
'P-2001':dict(phone="607-217-4115"),
'P-368':dict(addwhat=" For 2026-2027, it opened October 1, 2026, for homeowners of any age."),'P-369':dict(addwhat=" For 2026-2027, it opened October 1, 2026, for homeowners of any age."),
'P-377':dict(addwhat=" The 2026 cooling season ended June 5, 2026. Ask in the spring about the next one."),
}
PULL={}
def P(ids,why):
    for i in re.findall(r'P-\d+',ids): PULL[i]=why+" (Vinny, Dec 23 2026; Dan's go-ahead)"
P('P-23881','Closed: SAGE closed its Endicott campus in March 2025')
P('P-15050 P-21721','Closed: the fund ended in early 2026 (Fire Engineering, Sept 10, 2026)')
P('P-965','Not offered here: NYS Health Department says New York City and Long Island only')
P('P-18500','Sample listing, not a real group')
P('P-24172',"Closed: not on WellNow's own New York list")
P('P-7529','Wrong county: Indera covers Onondaga, Oswego and Cayuga')
P('P-7677','Closed May 11, 2025: replaced by P-7679 housingsearch.hcr.ny.gov')
for ids,keep in [('P-7844','P-1106'),('P-23569','P-972'),('P-1240','P-9544'),('P-25856','P-273'),('P-21245','P-279'),('P-25069 P-27611 P-25070','P-25071'),('P-7597','P-27911'),('P-2195','P-14718'),('P-24402','P-24403'),('P-25281 P-25282','P-4276'),('P-17577 P-18671 P-11491','P-1962'),('P-21483','P-2536'),('P-22928 P-25273','P-9266'),('P-11493','P-1963'),('P-23724','P-27589'),('P-23116 P-23723','P-10096'),('P-10095','P-2000'),('P-10094','P-2001'),('P-23527','P-2002'),('P-15789','P-2032')]:
    P(ids,'duplicate of '+keep)
OTHER={'tioga':'TI-S1926','jefferson':'JE-S1931'}
OV={'P-2166','P-2334','P-418','P-1832','P-28024','P-9114','P-1377','P-1529','P-468','P-7765','P-1186'}
if __name__=='__main__':
    for c in('broome','tioga','jefferson'):
        p=f'masters/{c}.json'; raw=open(p,encoding='utf-8').read(); M=json.loads(raw); by={r['id']:r for r in M}; n=[0,0,[]]
        if c=='broome':
            for i,ch in F.items():
                r=by[i]
                if r.get('pulled'): n[2].append(i); continue
                ch=dict(ch); w=r.get('what') or r.get('description') or ''
                a=ch.pop('addwhat',None)
                if a and a.strip() not in w: ch['what']=w.rstrip()+a
                for k in('replace','replace2'):
                    x=ch.pop(k,None)
                    if x:
                        w2=ch.get('what',w); assert x[0] in w2,(i,x[0],w2[:400]); ch['what']=w2.replace(*x)
                if 'what' in ch: ch['description']=ch['what']
                for k,v in ch.items():
                    if k in('phone','address','website','hours','name') and r.get(k) and r.get(k)!=v: r[k+'_was']=r[k]
                    r[k]=v
                    if k=='name': r['title']=v
                if 'hours' in ch: r['schedule']=None
                if 'website' in ch: r.pop('website_status',None)
                if i in OV: r.pop('overview',None)
                r['refresh_card']=True; r['search_refresh']=True; r['date_checked']='2026-12-23'; n[0]+=1
            for i,w in PULL.items():
                if not by[i].get('pulled'): by[i]['pulled']=w; n[1]+=1
        else:
            r=by[OTHER[c]]
            if not r.get('pulled'): r['pulled']=PULL['P-965']; n[1]+=1
        json.dump(M,open(p,'w',encoding='utf-8'),ensure_ascii=False,indent=0)
        if raw.endswith('\n'): open(p,'a').write('\n')
        print(c,n)
