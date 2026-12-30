"""Maakt data/exercises.js uit de open dataset yuhonas/free-exercise-db (Unlicense, publiek domein).
Gebruik: python3 tools/build_exercises.py pad/naar/dist/exercises.json"""
import json,re,sys,collections
src=json.load(open(sys.argv[1]))
MUS={'abdominals':'Buik','biceps':'Biceps','quadriceps':'Quadriceps','shoulders':'Schouders','chest':'Borst','hamstrings':'Hamstrings','middle back':'Bovenrug','lower back':'Onderrug','calves':'Kuiten','lats':'Lats','adductors':'Adductoren','triceps':'Triceps','glutes':'Billen','traps':'Traps','forearms':'Onderarmen','neck':'Nek','abductors':'Abductoren'}
EQ={'body only':'Lichaamsgewicht','barbell':'Barbell','other':'Overig','dumbbell':'Dumbbell','cable':'Kabel','machine':'Machine','kettlebells':'Kettlebell','bands':'Band','medicine ball':'Medicine ball','exercise ball':'Gymbal','foam roll':'Foam roller','e-z curl bar':'EZ bar'}
# bekende oefeningen: komen bovenaan. Links de naam in de dataset, rechts een nettere naam (of leeg)
POP='''Barbell Bench Press - Medium Grip=Barbell Bench Press
Barbell Incline Bench Press - Medium Grip=Barbell Incline Bench Press
Decline Barbell Bench Press
Dumbbell Bench Press
Incline Dumbbell Press
Dumbbell Flyes
Incline Dumbbell Flyes
Cable Crossover
Low Cable Crossover
Butterfly=Pec Deck (Machine Fly)
Machine Bench Press=Machine Chest Press
Smith Machine Bench Press
Smith Machine Incline Bench Press
Pushups=Push Up
Dips - Chest Version=Chest Dip
Dips - Triceps Version=Triceps Dip
Barbell Squat=Barbell Back Squat
Front Barbell Squat=Barbell Front Squat
Goblet Squat
Hack Squat=Hack Squat Machine
Smith Machine Squat
Leg Press
Leg Extensions=Leg Extension
Lying Leg Curls=Lying Leg Curl
Seated Leg Curl
Romanian Deadlift=Barbell Romanian Deadlift
Stiff-Legged Barbell Deadlift
Stiff-Legged Dumbbell Deadlift
Barbell Deadlift
Sumo Deadlift
Trap Bar Deadlift
Barbell Hip Thrust
Barbell Glute Bridge
Dumbbell Lunges=Dumbbell Lunge
Barbell Lunge
Barbell Walking Lunge
Dumbbell Step Ups=Dumbbell Step Up
Good Morning=Barbell Good Morning
Thigh Abductor=Hip Abduction Machine
Thigh Adductor=Hip Adduction Machine
Pull Through=Cable Pull Through
One-Legged Cable Kickback=Cable Glute Kickback
Standing Calf Raises=Standing Calf Raise Machine
Seated Calf Raise=Seated Calf Raise Machine
Calf Press On The Leg Press Machine=Leg Press Calf Raise
Smith Machine Calf Raise
Bent Over Barbell Row
One-Arm Dumbbell Row
Seated Cable Rows=Seated Cable Row
T-Bar Row with Handle=T-Bar Row
Inverted Row
Pullups=Pull Up
Chin-Up=Chin Up
Band Assisted Pull-Up=Band Assisted Pull Up
Wide-Grip Lat Pulldown
Close-Grip Front Lat Pulldown=Close-Grip Lat Pulldown
V-Bar Pulldown
Underhand Cable Pulldowns=Underhand Lat Pulldown
Straight-Arm Pulldown
Rope Straight-Arm Pulldown
Hyperextensions (Back Extensions)=Back Extension
Rack Pulls=Rack Pull
Barbell Shrug
Dumbbell Shrug
Face Pull=Cable Face Pull
Barbell Shoulder Press
Standing Military Press=Standing Overhead Press
Seated Dumbbell Press=Seated Dumbbell Shoulder Press
Arnold Dumbbell Press=Arnold Press
Machine Shoulder (Military) Press=Machine Shoulder Press
Smith Machine Overhead Shoulder Press=Smith Machine Shoulder Press
Side Lateral Raise=Dumbbell Lateral Raise
Cable Seated Lateral Raise=Seated Cable Lateral Raise
Front Dumbbell Raise=Dumbbell Front Raise
Reverse Machine Flyes=Reverse Pec Deck
Reverse Flyes=Dumbbell Reverse Fly
Cable Rear Delt Fly
Upright Barbell Row=Barbell Upright Row
Barbell Curl
EZ-Bar Curl=EZ Bar Curl
Dumbbell Bicep Curl=Dumbbell Curl
Incline Dumbbell Curl
Hammer Curls=Hammer Curl
Cable Hammer Curls - Rope Attachment=Cable Rope Hammer Curl
Concentration Curls=Concentration Curl
Preacher Curl=EZ Bar Preacher Curl
Machine Preacher Curls=Machine Preacher Curl
Standing Biceps Cable Curl=Cable Curl
Spider Curl
Reverse Barbell Curl
Triceps Pushdown=Triceps Pushdown (Bar)
Triceps Pushdown - Rope Attachment=Triceps Pushdown (Rope)
Cable Rope Overhead Triceps Extension=Overhead Cable Triceps Extension
EZ-Bar Skullcrusher=EZ Bar Skull Crusher
Standing Dumbbell Triceps Extension=Overhead Dumbbell Triceps Extension
Close-Grip Barbell Bench Press=Close-Grip Bench Press
Bench Dips=Bench Dip
Tricep Dumbbell Kickback=Dumbbell Triceps Kickback
Palms-Up Barbell Wrist Curl Over A Bench=Barbell Wrist Curl
Palms-Down Wrist Curl Over A Bench=Barbell Reverse Wrist Curl
Wrist Roller
Plate Pinch
Farmer's Walk=Farmers Walk
Yoke Walk
Sled Push
Tire Flip
Cable Crunch=Kneeling Cable Crunch
Ab Crunch Machine
Ab Roller=Ab Wheel Rollout
Hanging Leg Raise
Hanging Pike
Crunches=Crunch
Decline Crunch
Russian Twist
Pallof Press
Plank
Side Bridge=Side Plank
Dead Bug
Standing Cable Wood Chop=Cable Wood Chop
Lying Face Down Plate Neck Resistance=Neck Extension (Plate)
Lying Face Up Plate Neck Resistance=Neck Flexion (Plate)
One-Arm Kettlebell Swings=One-Arm Kettlebell Swing
Power Clean
Front Box Jump=Box Jump
Rope Jumping=Jump Rope
Running, Outdoor=Running (Outdoor)
Running, Treadmill=Running (Treadmill)
Walking, Treadmill=Walking (Treadmill)
Walking, Outdoor=Walking (Outdoor)
Bicycling=Cycling (Outdoor)
Bicycling, Stationary=Stationary Bike
Fan Bike=Assault Bike
Rowing, Stationary=Rowing Machine
Elliptical Trainer=Elliptical
Stairmaster=Stair Climber
Swimming, Freestyle=Swimming (Freestyle)
Rucking
Burpees=Burpee
Battling Ropes=Battle Ropes'''
POP=dict((l.split('=')+[l])[:2] for l in POP.splitlines())
# zelf toegevoegd: naam|spier|materiaal|type|c of i|ook geraakt
EXTRA='''Dumbbell Farmers Walk|forearms|dumbbell|wd|c|traps,abdominals
Trap Bar Farmers Walk|forearms|barbell|wd|c|traps,abdominals
Suitcase Carry|abdominals|dumbbell|wd|c|forearms,traps
Overhead Carry|shoulders|dumbbell|wd|c|abdominals,traps
Front Rack Carry|abdominals|kettlebells|wd|c|quadriceps,shoulders
Zercher Carry|abdominals|barbell|wd|c|middle back,biceps
Sandbag Carry|abdominals|other|wd|c|quadriceps,forearms
Sled Pull|quadriceps|other|wd|c|hamstrings,middle back
Dead Hang|forearms|body only|wt|i|lats,shoulders
Weighted Plank|abdominals|other|wt|i|shoulders
Wall Sit|quadriceps|body only|wt|i|glutes
Copenhagen Plank|adductors|body only|tm|i|abdominals
Hollow Body Hold|abdominals|body only|tm|i|
L-Sit|abdominals|body only|tm|i|forearms,triceps
Hanging Knee Raise|abdominals|body only|bw|i|forearms
Assisted Pull Up Machine|lats|machine|as|c|biceps,middle back
Assisted Chin Up Machine|lats|machine|as|c|biceps,middle back
Assisted Dip Machine|triceps|machine|as|c|chest,shoulders
Neutral-Grip Pull Up|lats|body only|bw|c|biceps,middle back
Single-Arm Lat Pulldown|lats|cable|wr|c|biceps
Lat Pulldown (Neutral Grip)|lats|cable|wr|c|biceps,middle back
Machine Lat Pulldown|lats|machine|wr|c|biceps
Cable Pullover|lats|cable|wr|i|chest
Machine Pullover|lats|machine|wr|i|chest
Chest-Supported Dumbbell Row|middle back|dumbbell|wr|c|lats,biceps
Chest-Supported Machine Row|middle back|machine|wr|c|lats,biceps
Seated Machine Row|middle back|machine|wr|c|lats,biceps
Pendlay Row|middle back|barbell|wr|c|lats,biceps
Meadows Row|middle back|barbell|wr|c|lats,biceps
Seal Row|middle back|barbell|wr|c|lats,biceps
Landmine Row|middle back|barbell|wr|c|lats,biceps
Pendulum Squat|quadriceps|machine|wr|c|glutes
Belt Squat|quadriceps|machine|wr|c|glutes
V-Squat Machine|quadriceps|machine|wr|c|glutes
Safety Bar Squat|quadriceps|barbell|wr|c|glutes,lower back
Bulgarian Split Squat (Dumbbell)|quadriceps|dumbbell|wr|c|glutes,hamstrings
Bulgarian Split Squat (Barbell)|quadriceps|barbell|wr|c|glutes,hamstrings
Bulgarian Split Squat (Bodyweight)|quadriceps|body only|bw|c|glutes,hamstrings
Dumbbell Walking Lunge|quadriceps|dumbbell|wr|c|glutes,hamstrings
Reverse Lunge (Dumbbell)|quadriceps|dumbbell|wr|c|glutes,hamstrings
Single-Leg Press|quadriceps|machine|wr|c|glutes
Sissy Squat|quadriceps|body only|bw|i|
Dumbbell Romanian Deadlift|hamstrings|dumbbell|wr|c|glutes,lower back
Single-Leg Romanian Deadlift|hamstrings|dumbbell|wr|c|glutes,lower back
Nordic Hamstring Curl|hamstrings|body only|bw|i|calves
Paused Deadlift|hamstrings|barbell|wr|c|glutes,lower back
Hip Thrust Machine|glutes|machine|wr|c|hamstrings
Dumbbell Hip Thrust|glutes|dumbbell|wr|c|hamstrings
Single-Leg Hip Thrust|glutes|body only|bw|c|hamstrings
Kettlebell Swing|glutes|kettlebells|wr|c|hamstrings,lower back
45 Degree Back Extension (Weighted)|lower back|other|wr|c|glutes,hamstrings
Standing Dumbbell Calf Raise (Single Leg)|calves|dumbbell|wr|i|
Bodyweight Calf Raise|calves|body only|bw|i|
Tibialis Raise|calves|body only|bw|i|
Incline Machine Chest Press|chest|machine|wr|c|shoulders,triceps
Plate-Loaded Chest Press|chest|machine|wr|c|shoulders,triceps
Cable Fly (High to Low)|chest|cable|wr|i|shoulders
Cable Fly (Low to High)|chest|cable|wr|i|shoulders
Diamond Push Up|triceps|body only|bw|c|chest
Landmine Press|shoulders|barbell|wr|c|chest,triceps
Z Press|shoulders|barbell|wr|c|triceps,abdominals
Pike Push Up|shoulders|body only|bw|c|triceps
Cable Lateral Raise|shoulders|cable|wr|i|
Machine Lateral Raise|shoulders|machine|wr|i|
Cable Y Raise|shoulders|cable|wr|i|traps
Band Face Pull|shoulders|bands|wr|i|middle back,traps
Chest-Supported Rear Delt Raise|shoulders|dumbbell|wr|i|middle back
Bayesian Cable Curl|biceps|cable|wr|i|
Cable Curl (Rope)|biceps|cable|wr|i|forearms
Bicep Curl Machine|biceps|machine|wr|i|
Overhead EZ Bar Triceps Extension|triceps|e-z curl bar|wr|i|
Single-Arm Cable Pushdown|triceps|cable|wr|i|
Cross-Body Cable Triceps Extension|triceps|cable|wr|i|
Smith Machine Hip Thrust|glutes|machine|wr|c|hamstrings
Gripper|forearms|other|wr|i|
Dumbbell Wrist Curl|forearms|dumbbell|wr|i|
Neck Curl Machine|neck|machine|wr|i|
SkiErg|lats|machine|cd|c|triceps,abdominals
Incline Walking (Treadmill)|glutes|machine|cd|c|calves
Air Squat|quadriceps|body only|bw|c|glutes
Deep Sumo Squat with Twist|adductors|body only|tm|i|glutes
Half-Kneeling Hip Flexor Stretch|quadriceps|body only|tm|i|
Reverse Tabletop Hold|shoulders|body only|tm|i|glutes
Founder Pose|lower back|body only|tm|i|hamstrings,glutes'''
CARRY={"Farmer's Walk",'Yoke Walk','Rickshaw Carry',"Conan's Wheel",'Sled Push','Sled Drag - Harness','Bear Crawl Sled Drags','Backward Drag','Forward Drag with Press','Prowler Sprint','Sled Overhead Backward Walk'}
HOLD={'Plank','Side Bridge','Battling Ropes','Jumping Jacks','Mountain Climbers','High Knees','Butt Kicks','Shadow Boxing','Isometric Chest Squeezes','Isometric Neck Exercise - Front And Back','Isometric Neck Exercise - Sides','Flutter Kicks','Balance Board','Rope Jumping'}
CARDIOREPS={'Burpees'}
KEEPPLYO={'Front Box Jump','Plyo Push-up','Knee Tuck Jump','Freehand Jump Squat','Star Jump','Standing Long Jump','Burpees','Scissors Jump','Weighted Jump Squat','Lateral Box Jump','Bench Jump','Alternating Split Squat Jumps','Split Jump','One-Arm Medicine Ball Slam','Overhead Slam','Medicine Ball Chest Pass','Hurdle Hops'}
HOLDW={'Plate Pinch'}
SKIP=re.compile(r'SMR|Foam Roll|Drill|Start Technique|Moving Claw|London Bridges|Car Drivers|Butt-Ups|Manual|Backward Medicine|Rack Delivery|Return Push|Neck-SMR',re.I)
MECHFIX={'Butterfly':'i','Hyperextensions (Back Extensions)':'c','Barbell Hip Thrust':'c','Barbell Glute Bridge':'c','Pull Through':'c','Face Pull':'i','Barbell Shrug':'i','Dumbbell Shrug':'i'}
out=[];seen=set();miss=set(POP)-{x['name'] for x in src}
assert not miss,miss
def slug(n): return re.sub(r'[^a-z0-9]+','_',n.lower()).strip('_')
order=list(POP)
for x in src:
    n=x['name'];cat=x['category']
    if n not in POP and (SKIP.search(n) or x['equipment']=='foam roll'): continue
    if cat=='plyometrics' and n not in KEEPPLYO and n not in POP and n not in HOLD: continue
    eq=x['equipment'] or 'body only'
    if n in CARRY: t='wd'
    elif n in HOLDW: t='wt'
    elif n in CARDIOREPS: t='bw'
    elif n in HOLD or cat=='stretching': t='tm'
    elif cat=='cardio': t='cd'
    elif cat=='plyometrics': t='wr' if eq in('medicine ball','barbell','dumbbell') else 'rp'
    elif eq=='body only' or re.search(r'pull-?ups?$|\bchins?\b|muscle up|^(parallel bar|ring) dip|dips -|^weighted (pull ups|bench dip|crunches)|^(inverted|bodyweight|suspended) |ab roller|^hyperext|glute.ham',n,re.I): t='bw'
    elif eq in('exercise ball',): t='bw'
    else: t='wr'
    e=EQ[eq]
    if 'Smith' in n: e='Smith machine'
    if n.startswith(('Suspended','Ring ')): t='bw'
    name=POP.get(n,n)
    name=name.replace(' - With Bands',' (Band)').replace(' With Bands',' (Band)')
    m='c' if x['mechanic']=='compound' else 'i'
    if re.search(r'fl(y|ye|yes)\b|raise|curl|triceps? extension|pushdown|kickback|shrug|crunch|pullover',n,re.I): m='i'
    m=MECHFIX.get(n,m)
    mus=[MUS[a] for a in x['primaryMuscles']] or ['Overig']
    o={'id':slug(n),'n':name,'m':mus[0],'s':[MUS[a] for a in x['secondaryMuscles'] if MUS[a] not in mus],'e':e,'t':t,'c':1 if m=='c' else 0}
    if cat=='cardio' and t=='cd': o['m']='Cardio';o['s']=[]
    if cat=='stretching': o['m2']=o['m'];o['m']='Stretch'
    if n in POP: o['p']=order.index(n)+1
    out.append(o);seen.add(name.lower())
for i,l in enumerate(EXTRA.splitlines()):
    n,m,e,t,c,s=l.split('|')
    assert n.lower() not in seen,n
    seen.add(n.lower())
    o={'id':'x_'+slug(n),'n':n,'m':MUS[m] if t!='cd' else 'Cardio','s':[MUS[a] for a in s.split(',') if a] if t!='cd' else [],'e':'Smith machine' if 'Smith' in n else EQ[e],'t':t,'c':1 if c=='c' else 0,'p':200+i}
    out.append(o)
ids=[o['id'] for o in out]; assert len(ids)==len(set(ids)),[k for k,v in collections.Counter(ids).items() if v>1]
nm=[k for k,v in collections.Counter(o['n'].lower() for o in out).items() if v>1]
print('dubbele namen',nm)
out=[o for i,o in enumerate(out) if o['n'].lower() not in {p['n'].lower() for p in out[:i]}]
out.sort(key=lambda o:o['n'].lower())
open('data/exercises.js','w').write('// Gemaakt met tools/build_exercises.py. Bron: yuhonas/free-exercise-db (publiek domein) plus eigen aanvullingen.\nexport const EXERCISES=[\n'+',\n'.join(json.dumps(o,ensure_ascii=False,separators=(',',':')) for o in out)+'\n]\n')
print(len(out),collections.Counter(o['t'] for o in out),collections.Counter(o['m'] for o in out))
for t in('cd','wd','tm','wt','rp','as'):
    print(t,[o['n'] for o in out if o['t']==t and o['m']!='Stretch'])
print('pop-compound?',[(o['n'],o['c'],o['t']) for o in out if o.get('p',999)<200])
