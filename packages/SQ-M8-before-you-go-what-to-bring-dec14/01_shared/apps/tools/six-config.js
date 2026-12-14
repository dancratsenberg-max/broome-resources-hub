// Six Universal Tools — shared category configuration (one file for all tools)
window.SIXCFG = {
  laneFile: {'Food':'place-food.html','Housing/Shelter':'place-housing.html','Health':'place-health.html','Mental Health':'place-mental-health.html','Money & Bills':'place-money.html','Transportation':'place-transportation.html','Seniors':'place-seniors.html','Veterans':'place-veterans.html','Legal':'place-legal.html','Recovery':'place-recovery.html','Disability':'place-disability.html','Childcare & Youth':'place-childcare.html','Work & Education':'place-work.html','Support Groups':'place-support-groups.html','Holiday Help':'place-holiday.html','Vouchers & Discounts':'place-vouchers.html','Housing Vouchers':'place-housing-vouchers.html','Clothing':'place-clothing.html','Funeral & Burial Help':'place-funeral.html','Recreation, Fitness & Outdoors':'place-recreation.html','Hobbies & Shared Interests':'place-hobbies.html','Community Organizations & Connections':'place-community-organizations.html','Local Businesses & Services':'place-businesses.html','Volunteer':'place-volunteer.html'},
  related: {
    'Food':['Money & Bills','Transportation','Health','Childcare & Youth'],
    'Housing/Shelter':['Money & Bills','Legal','Food','Transportation'],
    'Housing Vouchers':['Housing/Shelter','Money & Bills','Legal'],
    'Health':['Mental Health','Money & Bills','Transportation','Seniors','Disability'],
    'Mental Health':['Recovery','Support Groups','Health','Housing/Shelter'],
    'Recovery':['Support Groups','Mental Health','Housing/Shelter','Work & Education'],
    'Money & Bills':['Food','Housing/Shelter','Legal','Work & Education'],
    'Legal':['Housing/Shelter','Money & Bills','Community Organizations & Connections'],
    'Transportation':['Food','Health','Work & Education'],
    'Seniors':['Health','Transportation','Food','Money & Bills'],
    'Veterans':['Health','Mental Health','Housing/Shelter','Work & Education'],
    'Disability':['Health','Transportation','Money & Bills','Legal'],
    'Childcare & Youth':['Food','Work & Education','Recreation, Fitness & Outdoors','Money & Bills'],
    'Work & Education':['Transportation','Money & Bills','Childcare & Youth','Clothing'],
    'Clothing':['Food','Work & Education','Money & Bills','Housing/Shelter'],
    'Support Groups':['Mental Health','Recovery','Health'],
    'Holiday Help':['Food','Childcare & Youth','Money & Bills'],
    'Vouchers & Discounts':['Housing Vouchers','Housing/Shelter','Money & Bills','Food'],
    'Funeral & Burial Help':['Money & Bills','Legal','Community Organizations & Connections'],
    'Recreation, Fitness & Outdoors':['Hobbies & Shared Interests','Transportation','Health'],
    'Hobbies & Shared Interests':['Recreation, Fitness & Outdoors','Community Organizations & Connections','Support Groups'],
    'Community Organizations & Connections':['Seniors','Veterans','Support Groups','Food'],
    'Local Businesses & Services':['Money & Bills','Transportation']
  },
  relatedDefault: ['Money & Bills','Transportation','Community Organizations & Connections'],
  byg: [
    /*r76 Maxine "What to Bring": shelters, hotlines and safety come first, and never ask for papers before the call*/
    {keys:['shelter','hotline','crisis','domestic','violence','abuse','safe dwelling','safe house','homeless','after-hours','after hours','emergency housing','code blue','warming'], items:['Call first. You do not need papers to ask for help.','If you already have an ID or papers with you, bring them. Do not wait to gather them.','Ask what happens next and where to go.']},
    {keys:['librar','story time','storytime','meeting room'], items:['Ask what the library needs for a card. Rules differ by library.','If you need a room, ask how to book it.','Check the hours before you go.']},
    {keys:['childcare','child care','preschool','daycare','after-school','after school','before & after'], items:['Ask what they need from you to enroll. Shot records are often asked for.','Ask about help paying. Subsidies exist.','Ask about hours and late pickup','Ask what your child should bring each day']},
    {keys:['public & private schools','school district','schools (k'], items:['Ask the school district for its registration list before you go.','Ask which school your address is zoned for.','Check the office hours before you go.']},
    {keys:['pantr','food','meal','grocer','snap','wic','market'], items:['Bring photo ID if you have one','Bring your own bags or a box','Check the hours before you go — pantry hours change','Ask how often you can come back','Ask if any paperwork or form is needed']},
    {keys:['job','employment','career','training','college'], items:['Bring photo ID if you have one','Bring a resume if you have one','Ask what it costs','Ask about help paying — training and college help exist','Ask what to bring next time']},
    {keys:['mental','doctor','clinic','dental','health','medical','pharmacy','vision','hospital','counsel'], items:['If you have insurance or Medicaid, bring the card. If you do not, ask about free or sliding-fee care before you book.','Bring a list of your medicines if you take any','Write down your questions before you go','Ask if they are taking new patients']},
    {keys:['dmv','dss','clerk','court','government','benefit','social security','passport','license','vital'], items:['Bring photo ID if you have one, and ask what else they accept','Bring any letters they mailed you','Ask if they need proof of your address','Ask about fees before you go','Ask if you need an appointment']},
    {keys:['plumb','electric','repair','contractor','hvac','roof','mechanic','auto','appliance'], items:['Get the estimate in writing','Ask if they are licensed and insured','Ask what the warranty covers','Do not pay the full amount up front']},
    {keys:['apartment','rent','landlord','lease','housing','voucher'], items:['Ask what is included in the rent','Ask about deposits and every fee','Ask about the pet policy','Get the lease in writing before money changes hands','Ask which utilities you pay for']},
    {keys:['hik','park','trail','camp','fish','hunt','outdoor','recreation'], items:['Check the weather before you go','Bring water','Tell someone where you are going','Check if there are restrooms','Check if the paths are accessible']}
  ],
  bygGeneric: ['Check the hours before you go','Bring photo ID if you have one','Write down your questions before you go','Ask what it costs','Ask what to bring next time']
};
