/* Clipboard Guard: person-name detector.
   Adapted from DataShield v3 (AI&Beyond), tuned for corporate text. Runs 100% locally. */

// Corporate words that look like names (capitalised) but never are.
const CG_CORP_STOP = [
  'monday,tuesday,wednesday,thursday,friday,saturday,sunday,january,february,march,april,may,june,july,august,september,october,november,december,jan,feb,mar,apr,jun,jul,aug,sep,sept,oct,nov,dec,today,tomorrow,yesterday',
  'hello,hi,hey,dear,thanks,thank,regards,best,warm,kind,cheers,sincerely,please,kindly,team,all,everyone,folks,sir,madam,mam,ji,guys',
  'project,meeting,call,client,customer,vendor,partner,account,sales,marketing,finance,legal,hr,operations,ops,engineering,product,design,support,admin,procurement,compliance,audit,risk,strategy,leadership,board,committee,management,executive,office,branch,region,zone,division,unit,group,company,corporation,corp,limited,ltd,pvt,private,inc,llp,llc,bank,insurance,services,solutions,technologies,systems,consulting,global,international,national,india,indian',
  'ceo,cfo,cto,coo,cmo,chro,cio,vp,svp,avp,gm,md,head,lead,senior,junior,associate,assistant,intern,executive,engineer,developer,architect,owner,founder,partner,president,chairman,employee,staff',
  'agenda,minutes,summary,update,updates,status,report,review,plan,proposal,draft,final,deck,slide,slides,document,doc,sheet,email,mail,subject,re,fw,fwd,cc,bcc,attachment,attached,note,notes,action,actions,item,items,next,steps,step,key,points,point,overview,background,context,objective,objectives,goal,goals,timeline,deadline,budget,revenue,cost,costs,profit,loss,margin,quarter,quarterly,annual,monthly,weekly,daily,q1,q2,q3,q4,fy,ytd,mtd,kpi,okr,roi,sla,rfp,rfq,po,invoice,payment,contract,agreement,policy,process,risk,issue,issues,question,questions,answer,feedback,approval,request,response,priority,urgent,important,confidential,internal,external,public,private,new,old,current,previous,first,last,second,third,dear',
  'chatgpt,claude,gemini,copilot,openai,anthropic,google,microsoft,amazon,apple,meta,excel,powerpoint,word,outlook,teams,slack,zoom,jira,confluence,sharepoint,salesforce,sap,oracle,workday,whatsapp,linkedin,ai,ml,llm,api,pdf,ppt,xls,csv,url,id,no,yes,ok,okay,mumbai,delhi,bangalore,bengaluru,pune,chennai,hyderabad,kolkata,gurgaon,gurugram,noida,ahmedabad,jaipur,london,singapore,dubai,usa,uk,us,europe,asia,north,south,east,west,new,york'
].join(',');

// Common non-Indian first names, so single-word mentions get caught too.
const CG_EXTRA_FIRST = 'john,david,michael,james,robert,william,richard,thomas,daniel,matthew,mark,paul,steven,andrew,peter,george,edward,brian,kevin,jason,ryan,eric,adam,chris,christopher,jonathan,patrick,sean,tom,mike,dave,steve,sarah,emily,emma,olivia,sophia,jessica,jennifer,elizabeth,mary,linda,susan,karen,lisa,nancy,laura,rachel,rebecca,anna,hannah,natalie,julia,maria,rose,grace,sophie,lucy,alice,claire,kate,priya,riya,arjun,anuj,jaspreet,rajiv,rahul,sanjiv,shalini,sunita,vikram,aman,nitya,tanya,aditi,isha,kavya,ira,zoya,ayesha,fatima,imran,salman,farhan,zaid,arif,irfan,javed,nadia,sana,yusuf,mohammed,mohammad';

function detectNames(text){
  const found=new Set();

  // --- BLOCKLIST: words that are NEVER person names ---
  const BAD=new Set(('normal,elevated,low,high,total,serum,blood,fasting,complete,acute,chronic,mild,moderate,severe,positive,negative,pending,cleared,optimal,adequate,inadequate,suboptimal,borderline,haemoglobin,haematocrit,platelet,reticulocyte,transferrin,ferritin,creatine,creatinine,kinase,cortisol,testosterone,cholesterol,triglycerides,glucose,urea,calcium,magnesium,iron,vitamin,protein,casein,whey,omega,isolate,monohydrate,glycinate,hemoglobin,hematocrit,right,left,upper,lower,posterior,anterior,lateral,medial,deltoid,infraspinatus,scapular,rotator,cuff,spinal,cord,knee,shoulder,ankle,hip,limb,muscle,tendon,clinical,therapeutic,diagnostic,examination,assessment,monitoring,physiotherapy,rehabilitation,recovery,treatment,medication,prescription,supplementation,hydration,nutrition,compliance,exemption,clearance,doping,prohibited,anti,sports,sport,para,olympic,gold,quest,national,authority,medical,team,unit,records,staff,coaching,training,competition,strength,conditioning,session,active,rest,weekly,daily,monthly,annual,pre,post,match,simulation,distribution,summary,notes,note,report,date,signed,prepared,reviewed,reported,prescribed,section,reference,range,result,parameter,status,target,current,page,period,phase,action,items,findings,progress,next,follow,monday,tuesday,wednesday,thursday,friday,saturday,sunday,january,february,march,april,may,june,july,august,september,october,november,december,morning,afternoon,evening,chief,complaint,presenting,history,physical,body,mass,weight,height,fat,composition,intake,load,ratio,heart,rate,pressure,sugar,count,studies,panel,use,science,medicine,diet,plan,meal,log,key,new,old,raw,net,set,full,light,heavy,safe,good,best,first,last,only,other,same,india,indian,senior,junior,general,central,assistant,deputy,special,final,round,event,game,state,city,district,zone,region,level,class,group,table,grade,type,form,test,trial,sample,dose,drug,fluid,food,bone,skin,cell,nerve,vein,tube,ward,case,care,risk,side,back,front,base,area,part,line,size,week,year,time,hour,data,file,open,close,'+
  // Common English words (prevent "D. The", "On Track" etc.)
  'the,and,but,for,not,nor,yet,off,out,per,via,all,any,both,each,few,some,such,very,just,even,also,too,still,was,were,are,has,had,been,his,her,our,their,its,who,how,why,what,can,will,would,shall,should,could,might,must,did,does,than,then,when,where,which,while,have,having,being,on,at,to,by,up,so,do,no,go,if,or,'+
  // Sports events and terminology
  'men,women,singles,doubles,mixed,relay,freestyle,backstroke,breaststroke,butterfly,medley,marathon,sprint,hurdles,javelin,discus,hammer,shot,put,vault,throw,jump,walk,steeplechase,decathlon,heptathlon,compound,recurve,pistol,rifle,trap,skeet,track,field,pool,court,ring,mat,lane,heat,bout,innings,penalty,stroke,pace,endurance,agility,power,speed,force,velocity,technique,protocol,strategy,physio,rehab,laser,exercise,exercises,prehab,posture,explosive,'+
  // Academic/PDF terms
  'university,institute,college,centre,center,research,department,faculty,kingdom,united,effects,comparisons,intended,results,methods,analysis,approach,study,participants,measures,outcomes,baseline,intervention,statistical,significant,discussion,conclusion,introduction,abstract,references,figure,london,middlesex,australia,england,salford,he,she,we,me,be,te,re,it,am,us,coach,trainer,doctor,nutritionist,physiotherapist,physician,scientist,dietitian,psychologist,therapist,surgeon,specialist,consultant,professor,analyst,manager,director,officer,coordinator,supervisor,attendant,nurse,attendee,an,no,so,do,go,if,or,my,'+CG_CORP_STOP).split(','));

  // --- Known Indian surnames (signal for pair detection) ---
  const INDIAN_SURNAMES=new Set('singh,kumar,sharma,verma,gupta,patel,shah,mehta,joshi,rao,reddy,nair,menon,pillai,iyer,iyengar,das,sen,bose,mukherjee,chatterjee,banerjee,ghosh,roy,devi,kaur,chauhan,yadav,thakur,mishra,pandey,tiwari,dubey,srivastava,agarwal,saxena,malhotra,kapoor,chopra,arora,bhatia,sethi,kohli,dhawan,phogat,chanu,gopichand,tendulkar,dravid,ganguly,kumble,sehwag,gambhir,raina,jadeja,bumrah,pujara,ashwin,rahane,shastri,nehwal,sindhu,srikanth,bhutia,paes,bindra,rajput,rathore,sandhu,dhillon,sidhu,grewal,tandon,trivedi,bhatt,desai,parikh,sheth,mistry,mandhana,bajrang,harbhajan,amritraj,narang,swamy,murthy,prasad,gowda,hegde,patil,kulkarni,jadhav,shinde,pawar,chavan,more,bhosale,nikam,wagh,thapa,tamang,gurung,sherpa,pradhan,subedi,karki,chetri,lepcha,bhutani,khanna,oberoi,anand,bedi,khurana,luthra,sahni,walia,dhingra,garg,mittal,goyal,bansal,singhal,oswal,swarnkar,dahiya,punia,panghal,antil,borgohain,zareen,loganathan,thangavelu,mariappan,jhajharia,sargar,solanki,tomar,sheoran,negi,rawat,bisht,jat,meena,gujjar,ahuja,bajaj,batra,chhabra,dutt,grover,hora,jolly,kathuria,marwah,nagpal,sehgal,talwar,uppal,vohra,unhalkar,solaimalai,srikumar,lekhara,agrawal,jeevanji,dharamraj,lakra,lolge,chaudhary,kathuniya,baretha,kadam,nagar,babu,devaraddi,dalbir,sre,jatyan,ramadass,francis,hooda,narwal,jakhar,vishwanathan,sivakumar,khilari,ansari,sakuja,khandelwal,soorma,rongali,gavit,shavej,sema,katale,seth,pal,james,chouhan,nag,juyal,ahmed,ali,rayala,dilli,suhag,mangala,bhagat,pathak,malik,kengnalkar,akiranandan,jharia,premchand,tanksali,shetty,damor,bhati,murugesan,rathi,parmar,gurjar,dhillon,mathew,kumari,ram,deepika,tyagi,patel'.split(','));

  // --- Known Indian first names (enables single-word detection) ---
  const INDIAN_FIRST_NAMES=new Set(('aarav,abhay,abhishek,aditya,ajay,ajit,akash,akhil,amar,amit,amrit,aniket,anil,ankit,ankur,anoop,anuj,arjun,arun,ashish,ashok,atul,ayush,balraj,bharat,bhuvan,chirag,darshan,deepak,dev,devendra,dhruv,dilip,dinesh,ganesh,gaurav,girish,gopal,govind,hari,harish,harsh,hemant,hitesh,ishaan,jatin,jay,kamal,karan,karthik,kartik,kishan,krishna,kunal,lalit,lokesh,manoj,manish,mahesh,mohit,mukesh,naman,naresh,naveen,navdeep,neeraj,nikhil,nitin,om,pankaj,paras,pawan,pradeep,prakash,pranav,prashant,pratik,praveen,rahul,raj,rajesh,rakesh,ram,ramesh,ranbir,ranveer,ravi,rishabh,ritesh,rohit,sachin,sahil,sagar,sandeep,sanjay,sanjeet,santosh,satish,shashank,shivam,shubham,siddharth,sudhir,sumit,sunil,suraj,suresh,tanmay,tarun,tushar,utkarsh,varun,venkatesh,vijay,vikas,vikram,vinay,vinod,virat,vishal,vivek,yash,yogesh,aishwarya,amrita,ananya,ankita,anushka,anu,asha,bhavna,chitra,deepika,devika,dimple,divya,ekta,garima,gauri,geeta,harini,hema,isha,jaya,jyoti,kajal,kalpana,kamini,kiran,komal,kriti,lakshmi,madhu,mansi,meena,meera,megha,mira,monika,nandini,neha,nidhi,nisha,nita,pallavi,parul,pawani,pooja,prerna,priya,priyanka,radha,rajni,rani,rashmi,renu,richa,ritu,roshni,sakshi,sangeeta,sapna,sarita,savita,seema,shikha,shilpa,shraddha,shreya,shweta,sita,smita,sneha,sonia,sudha,suman,sunita,swati,tanu,tara,uma,usha,vandana,vidya,yamini,aishpreet,amarjeet,balpreet,gurpreet,harjeet,harpreet,jaspreet,manpreet,navjot,paramjeet,sukhjeet,sukhpreet,reva,swapnil,mariyappan,pushkar,lovlina,nikhat,antim,mirabai,saina,mary,hima,dutee,manu,elavenil,manika,sharath,sathiyan,sreejesh,manpreet,rupinder,birendra,rohan,lakshya,prannoy,satwik,satish,gagan,saurabh,divyansh,bajrang,sushil,yogeshwar,sakshi,vinesh,neeraj,subedar,fouaad,bhavani,aditi,jyothi,jeswin,sreeshankar,avinash,tejaswin,murali,parul,simranjit,pooja,manisha,revathi,shaili,kishore,gopi,sangita,bimol,saweety,pinki,simran,vijender,akshay,sharmila,bhawna,avani,mona,deepthi,kashish,swarup,nimisha,sivarajan,solairaj,mugunthan,rutvi,boya,manohara,charanjith,rishi,alphia,thulasimathi,bhakthi,sourabhi,rudransh,killaka,sanjana,sandip,sriharsha,sidhartha,sukant,singhraj,bhagyashri,nithya,rubina,rinku,sheetal,pushpendra,bhawanaben,tulika,kokila,kapil,pranay,sudarshan,sundar,ullas,payal,sandesh,shrishti,azbaan,adiba,jagadesh,toman,lakshay,ishank,vijaya,aanya,pramod,suryakant,sumedha,kavin,mahendra,banothu,saivardhan,tejalben,sehajveer,aaryan,bhavina,shailesh,nitesh,harvinder,ajeet,nishad,soman,abhijeet,dilip,hokato,lalitha,preeti,ruchi,shruti,sarabjit,potnuru,haris,mythili,sonal,prachi,shanthiya,adil,nazir,ramakrishna,satischandra,yogendra,mahadu,sridhar,satya,sai,deepa,vijaya,naomi,tarun,ashok,mit,kavin,pavani,swaraj,nihal,bhawanaben,ajbaji,kokila,bhakthi,vaja,thulasimathi,solairaj,azbaan,jagadesh,dhanna,lakshay,ishank,suryakant,banothu,saivardhan,sehajveer,tejalben,amraji,mangesh,rutvi,bai,shanti,vishnu,mugunthan,sudarshan,'+CG_EXTRA_FIRST).split(','));

  function isName(w){return INDIAN_FIRST_NAMES.has(w.toLowerCase())||INDIAN_SURNAMES.has(w.toLowerCase())}

  function ok(w){
    if(w.length<2)return false;
    if(BAD.has(w.toLowerCase()))return false;
    if(!/^[A-Z]/.test(w))return false;
    // Reject short ALL-CAPS words (acronyms like PUT, SUS, RFD, BCA) unless they're known names
    if(w.length<=4&&w===w.toUpperCase()&&!isName(w))return false;
    if(/(?:tion|ment|ness|ance|ence|ical|ology|istry|osis|itis|emia|uria|gram|cyte|lysis|scopy|pathy|plasty|ectomy)$/i.test(w))return false;
    return true;
  }

  // Normalize ALL-CAPS words (4+ letters) to Title Case for detection
  const norm=text.replace(/\b([A-Z]{4,})\b/g,m=>m.charAt(0)+m.slice(1).toLowerCase());

  // 1) Labeled: "Athlete: X", "Dr. X", "Coach: X", "Signed: X"
  const labeled=[
    /(?:Athlete|Patient|Client|Subject|Player)\s*:\s*([A-Z][a-zA-Z]+(?:[ \t]+[A-Z][a-zA-Z]+){0,2})/gi,
    /(?:Coach|Trainer|Nutritionist|Physician|Physiotherapist|Scientist|Dietitian|Psychologist)\s*:\s*(?:Dr\.?[ \t]+)?([A-Z][a-zA-Z]+(?:[ \t]+[A-Z][a-zA-Z]+){0,2})/gi,
    /(?:Dr|Mr|Mrs|Ms|Shri|Smt)\.?[ \t]+([A-Z][a-zA-Z]+(?:[ \t]+[A-Z][a-zA-Z]+){0,2})/gi,
    /(?:Name|Employee|Customer|Contact|Candidate|Applicant|Owner|Borrower|Nominee|Attn|Attention|Assignee|Manager|Lead|Spoc|POC)\s*:\s*([A-Z][a-zA-Z]+(?:[ \t]+[A-Z][a-zA-Z]+){0,2})/gi,
    /(?:^|\n)[ \t]*(?:Dear|Hi|Hello|Hey)[ \t]+(?:(?:Dr|Mr|Ms|Mrs)\.?[ \t]+)?([A-Z][a-zA-Z]+(?:[ \t]+[A-Z][a-zA-Z]+){0,2})/g,
    /(?:Regards|Thanks|Thank you|Best|Cheers|Sincerely)[ \t]*,?[ \t]*\r?\n[ \t]*([A-Z][a-zA-Z]+(?:[ \t]+[A-Z][a-zA-Z]+){0,2})/g,
    /(?:Signed|Prepared by|Reported by|Reviewed by|Assessed by|Referred by|Attended by|Supervised by)\s*:?\s*(?:Dr\.?[ \t]+)?([A-Z][a-zA-Z]+(?:[ \t]+[A-Z][a-zA-Z]+){0,2})/gi,
  ];
  labeled.forEach(re=>{re.lastIndex=0;let m;while((m=re.exec(norm))!==null){
    // Only join CONSECUTIVE ok() words — prevent "Subhash reviewed Avani" → "Subhash Avani"
    const words=m[1].trim().split(/\s+/);
    let run=[];
    words.forEach(w=>{
      if(ok(w)){run.push(w)}
      else{if(run.length>=1)found.add(run.join(' '));run=[]}
    });
    if(run.length>=1)found.add(run.join(' '));
  }});

  // 2) Initials: "P.V. Sindhu", "K.L. Rahul" — ONLY if name part is a known name or has 2+ words
  {const reInit=/\b([A-Z]\.(?:\s*[A-Z]\.)*)\s+([A-Z][a-zA-Z]{1,15}(?:[ \t]+[A-Z][a-zA-Z]{1,15}){0,2})/g;
  let m;while((m=reInit.exec(norm))!==null){
    const initials=m[1].replace(/\s+/g,'');
    const nameParts=m[2].trim().split(/\s+/).filter(ok);
    if(nameParts.length>=2)found.add(initials+' '+nameParts.join(' '));
    else if(nameParts.length===1&&isName(nameParts[0]))found.add(initials+' '+nameParts[0]);
  }}

  // 2b) Short uppercase prefix without dots: "DS Vishnu", "MS Sharath" — common South Indian style
  {const reShort=/\b([A-Z]{2,3})[ \t]+([A-Z][a-zA-Z]{2,15}(?:[ \t]+[A-Z][a-zA-Z]{2,15}){0,2})\b/g;
  let m;while((m=reShort.exec(norm))!==null){
    const prefix=m[1];if(BAD.has(prefix.toLowerCase()))continue;
    const nameParts=m[2].trim().split(/\s+/).filter(ok);
    if(nameParts.length>=1&&nameParts.some(w=>isName(w)))found.add(prefix+' '+nameParts.join(' '));
  }}

  // 3) Context: "with X", "X reported", "X's knee"
  const ctx=[
    /(?:with|briefed|advised|counselled|partner|against|sparring|from|under)[ \t]+(?:Dr\.?[ \t]+)?([A-Z][a-zA-Z]{1,15}(?:[ \t]+[A-Z][a-zA-Z]{1,15}){1,2})/g,
    /([A-Z][a-zA-Z]{1,15}(?:[ \t]+[A-Z][a-zA-Z]{1,15}){1,2})[ \t]+(?:reported|mentioned|asked|said|showed|looked|won|completed|excused|advised|complained|felt|experienced|sustained|underwent|recovered|trained|performed|scored|played|bowled|batted|lifted|threw|ran|swam|missed|joined|visited|returned|presented|reviewed|cleared|recorded|lifted|noted)/g,
    /([A-Z][a-zA-Z]{1,15}(?:[ \t]+[A-Z][a-zA-Z]{1,15}){1,2})(?:'s|'s)\s/g,
  ];
  ctx.forEach(re=>{re.lastIndex=0;let m;while((m=re.exec(norm))!==null){const ws=m[1].trim().split(/\s+/).filter(ok);if(ws.length>=2)found.add(ws.join(' '));else if(ws.length===1&&isName(ws[0]))found.add(ws[0])}});

  // 4) Repeated capitalized pairs (2+ occurrences)
  {let m;const re2=/\b([A-Z][a-zA-Z]{1,15}[ \t]+[A-Z][a-zA-Z]{1,15})\b/g;
  while((m=re2.exec(norm))!==null){
    re2.lastIndex=m.index+m[1].search(/[ \t]/)+1; // overlap: "Contact Priya Sharma" -> also try "Priya Sharma"
    const c=m[1].trim();if(!c.split(/\s+/).every(ok))continue;
    if((norm.match(new RegExp('\\b'+c.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b','g'))||[]).length>=2)found.add(c);
  }}

  // 5) Indian surname signal: capitalized pair with a known Indian surname, even once
  {let m;const re3=/\b([A-Z][a-zA-Z]{1,15}[ \t]+[A-Z][a-zA-Z]{1,15})\b/g;
  while((m=re3.exec(norm))!==null){
    re3.lastIndex=m.index+m[1].search(/[ \t]/)+1;
    const c=m[1].trim();const ws=c.split(/\s+/);
    if(!ws.every(ok))continue;
    if(ws.some(w=>INDIAN_SURNAMES.has(w.toLowerCase())))found.add(c);
  }}

  // 6) Numbered/lettered list items: "B Naresh", "2 Reva Swarnkar", "1. Aarav Singh"
  {const reList=/(?:^|[\n\r])\s*(?:[A-Za-z0-9]{1,3}[.):\-]?\s+)([A-Z][a-zA-Z]{1,15}(?:[ \t]+[A-Z][a-zA-Z]{1,15}){0,2})/gm;
  let m;while((m=reList.exec(norm))!==null){
    const ws=m[1].trim().split(/\s+/).filter(ok);
    if(ws.length>=2||(ws.length===1&&isName(ws[0])))found.add(ws.join(' '));
  }}

  // 7) Comma/and-separated name lists (author lists, team rosters, attendee lists)
  // "Mark Russell, Natalie Williams and Liam P. Kilduff" → 3 names
  {norm.split(/\n/).forEach(line=>{
    const segments=line.split(/\s*,\s*|\s+and\s+/);
    const nameSegs=[];
    segments.forEach(seg=>{
      const words=seg.trim().split(/\s+/).filter(w=>w.length>0);
      if(words.length<1||words.length>4)return;
      if(words.every(w=>/^[A-Z][a-zA-Z]*\.?$/.test(w)&&!BAD.has(w.replace(/\.$/,'').toLowerCase())))
        nameSegs.push(words);
    });
    if(nameSegs.length>=2){
      nameSegs.forEach(words=>{
        const ws=words.filter(w=>ok(w)||/^[A-Z]\.$/.test(w));
        if(ws.length>=2||(ws.length===1&&isName(ws[0])))found.add(ws.join(' '));
      });
    }
  })}

  // 8) Known Indian first names anywhere in text (single-word detection)
  // Skip ALL-CAPS words here — they're likely acronyms (SAI, BMI) even if they match a name
  {const reWord=/\b([A-Z][a-zA-Z]{2,15})\b/g;
  let m;while((m=reWord.exec(norm))!==null){
    const w=m[1];
    if(w===w.toUpperCase())continue;
    if(ok(w)&&INDIAN_FIRST_NAMES.has(w.toLowerCase()))found.add(w);
  }}

  // Remove substring names (keep longest form)
  const arr=Array.from(found);
  return arr.filter(n=>!arr.some(o=>o!==n&&o.includes(n)&&o.length>n.length));
}
