"""Compile content/cards/*.txt into public/packs/let-pack-v1.json and per-part CSV files.
Format: '@ subject-id', '# Topic title', then 'front | back' lines (10 cards per level, in order).
Run: python3 scripts/build-pack.py"""
import glob, json, csv, random, re, os, io, collections
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC=os.path.join(ROOT,'content','cards')
OUT=os.environ.get('CSV_OUT',os.path.join(ROOT,'content','csv'))
REPO=os.path.join(ROOT,'public','packs')
PART={'eng':'genEd','fil':'genEd','math':'genEd','sci':'genEd','hist':'genEd','rizal':'genEd','cw':'genEd','art':'genEd','eth':'genEd','self':'genEd',
 'prof':'profEd','curr':'profEd','learn':'profEd','assess':'profEd','field':'profEd'}
NAMES={'eng':'Purposive Communication (English)','fil':'Komunikasyon sa Filipino','hist':'Philippine History','rizal':'Life and Works of Rizal','cw':'The Contemporary World','art':'Art Appreciation','sci':'Science and Technology','math':'Mathematics','eth':'Ethics','self':'Understanding the Self','prof':'The Teaching Profession','curr':'Curriculum, Methods and EdTech','learn':'Learners and Learning Principles','assess':'Assessment of Learning','field':'Field Study and Internship','tle-common':'Common Competencies (HE, IA, ICT, AFA)','tle-explore':'Teaching Exploratory Courses','tle-method':'Trainers’ Methodology','tle-assess':'TLE Assessment and Evaluation','tle-research':'TLE Research'}
topics=collections.OrderedDict(); seen=set(); dup=0
for f in sorted(glob.glob(SRC+'/*.txt')):
    subj=top=None
    for line in open(f,encoding='utf-8'):
        l=line.strip()
        if l.startswith('@'): subj=l[1:].strip(); top=None
        elif l.startswith('#'): top=l[1:].strip()
        elif ' | ' in l:
            a,b=l.split(' | ',1); a=a.strip(); b=b.strip()
            k=(subj,re.sub(r'\W+',' ',a.lower()).strip())
            if k in seen: dup+=1; continue
            seen.add(k)
            topics.setdefault((subj,top),[]).append([a,b])
# levels: 10 per level
pack={'version':1,'topics':[]}
rnd=random.Random(2026)
total=0; byPart=collections.Counter(); rows={'genEd':[],'profEd':[],'spec':[]}
H=['type','subject','lesson','text','choice_a','choice_b','choice_c','choice_d','answer','explanation_or_meaning','difficulty','topic','level']
qcount=0
for (subj,top),cards in topics.items():
    part=PART.get(subj,'spec')
    t={'subject':subj,'title':top,'cards':[]}
    for i,(a,b) in enumerate(cards):
        lv=i//10+1
        t['cards'].append([a,b,lv]); total+=1; byPart[part]+=1
        rows[part].append(['card',NAMES[subj],'',a,'','','','','',b,'',top,str(lv)])
    # questions
    pool=[c for c in cards]
    for i,(a,b) in enumerate(cards):
        if len(b)>140 or len(pool)<4: continue
        others=[c[1] for c in pool if c[1].lower()!=b.lower() and c[0]!=a]
        others=list(dict.fromkeys(others))
        if len(others)<3: continue
        others.sort(key=lambda x: abs(len(x)-len(b)))
        cand=others[:8]; rnd.shuffle(cand); ds=cand[:3]
        choices=ds+[b]; rnd.shuffle(choices)
        stem=a if (a.endswith('?') or '___' in a) else f'Which best matches “{a}”?'
        lv=i//10+1
        diff='easy' if lv<=2 else ('moderate' if lv<=4 else 'difficult')
        backs=[c[1] for c in cards]
        idx=[i if ch==b else backs.index(ch) for ch in choices]
        t.setdefault('q',[]).append([i,idx]); qcount+=1
        rows[part].append(['question',NAMES[subj],'',stem]+choices+['ABCD'[choices.index(b)],f'{a}: {b}',diff,top,''])
    pack['topics'].append(t)
os.makedirs(REPO,exist_ok=True); os.makedirs(OUT,exist_ok=True)
json.dump(pack,open(REPO+'/let-pack-v1.json','w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
fn={'genEd':'1-general-education','profEd':'2-professional-education','spec':'3-majorship-home-economics'}
allrows=[]
for p,r in rows.items():
    with open(f'{OUT}/let-{fn[p]}.csv','w',encoding='utf-8-sig',newline='') as fh:
        w=csv.writer(fh); w.writerow(H); w.writerows(r)
    allrows+=r
print('dup removed',dup,'cards',total,dict(byPart),'topics',len(pack['topics']),'questions',qcount)
print('json bytes',os.path.getsize(REPO+'/let-pack-v1.json'))
