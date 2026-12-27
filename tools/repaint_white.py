"""The White Ranger of Mighty Morphin in his own suit, on the pixels of the sheet the game already has.

    python tools/repaint_white.py        then: python tools/pack_rangers.py

Nothing is redrawn or moved: poses, outline and shading stay the ones of the sheet of Tommy _ White Ranger, which wears the
shield of the Green Ranger. Markers found in every frame (the gem of the forehead, the visor, the shield) say where the head and
the chest are and how they are turned; from them the shield becomes black with a gold rim and a medallion, the helmet gets the
stripes of the tiger and the Dragon Dagger becomes a plain blade. Output: the _folha.png of the ranger, painted from the old sheet kept in the history
"""
import io, json, os, subprocess
import numpy as np
from PIL import Image

RANGER='art/Rangers/Mighty Morphin/Tommy _ White Ranger/'
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
MAP=json.load(open('art/Rangers/templates/Green/_mapa.json',encoding='utf-8'))['cells']
# the sheet he had before this suit, out of the history of the project
W=np.array(Image.open(io.BytesIO(subprocess.check_output(['git','show','3d5a0075:'+RANGER+'_folha.png']))).convert('RGBA'))
def cell(A,k):
    c=MAP[k];x0,y0,x1,y1=c['box'];return A[c['y']:c['y']+y1-y0,c['x']:c['x']+x1-x0]
KEYS=[k for k in MAP if k.count('/')==1 and 'teen' not in k or 'teen_morph' in k and int(k[-6:-4])>=9 or 'Boss/entrance_04' in k or 'Boss/entrance_05' in k]
hx=lambda h:np.array([int(h[i:i+2],16) for i in (1,3,5)])
GOLD=[hx(h) for h in ('#7a4007','#cf9700','#ead018','#ce9500','#794210','#e9cf1e')]
SUIT=[hx(h) for h in ('#b9b9b9','#dfdfdf','#ececec','#f2f2f2','#feffff')]
RED,BLK=hx('#e12222'),hx('#000000')
plain=lambda a:(a[...,3]>0)&(np.ptp(a[...,:3].astype(int),-1)<=9)&(a[...,:3].min(-1)>=150)  # white cloth, in any of its greys
blue=lambda a:(a[...,3]>0)&(a[...,2].astype(int)-a[...,0]>=9)&(a[...,2].astype(int)-a[...,1]>=4)&(a[...,2]>85)  # gloves and boots
isin=lambda a,cs:(a[...,3]>0)&np.any([(a[...,:3]==c).all(-1) for c in cs],0)
def comps(m,diag=False):
    m=m.copy();out=[];nb=[(0,1),(1,0),(0,-1),(-1,0)]+([(1,1),(1,-1),(-1,1),(-1,-1)] if diag else [])
    for y,x in zip(*np.nonzero(m)):
        if not m[y,x]:continue
        q=[(y,x)];m[y,x]=0
        for a,b in q:
            for i,j in nb:
                u,v=a+i,b+j
                if 0<=u<m.shape[0] and 0<=v<m.shape[1] and m[u,v]:m[u,v]=0;q.append((u,v))
        out.append(q)
    return sorted(out,key=len,reverse=True)
INK={'#':'#000000','n':'#7a4007','g':'#cf9700','G':'#ead018','W':'#f2f2f2','s':'#b9b9b9'}
# the helmet: gold mask with the stripes of the tiger and white eyes. '.' keeps the pixel, 'x' takes it away (the dome is round).
# Side view looking right (column 10.33, row 1.67 = the gem) and front view (column 6, row 3 = the gem)
SIDE=['xxx.....g#ggn','xx.....g###Ggn','x.....gGG#GGgn','.....gG####Ggn','.....gGWW#GWgn','....nggggGGggn','..........gg..','..............','..............','..............','.....WgW...g..','......gWg.g...']
FRONT=['.....g#g.....','....g###g....','...g#G#G#g...','..gGG###GGg..','.gWW#G#G#WWg.','ngggGGGGGgggn','.....ngn.....','.............','.............','.............','..W.g...g.W..','...Wg...gW...']
def markers(a):
    r=isin(a,[RED]);ys,xs=np.nonzero(r)
    if len(ys)<2:return None
    g=np.array([xs.mean(),ys.mean()])
    b=[np.array(c)[:,::-1] for c in comps(isin(a,[BLK]),True) if len(c)>=6]
    b=[c for c in b if np.abs(c-g).sum(1).min()<9]
    if not b:return dict(gem=g,vis=g+[-1.,6.],red=(xs,ys)) # the visor is covered
    v=max(b,key=len);v=v[np.hypot(*(v-g).T)<13].mean(0)
    return dict(gem=g,vis=v,red=(xs,ys))
DAGGER={'combo_5_01','combo_5_02','combo_5_04','combo_5_05','jump_attack_01','jump_attack_02','jump_attack_03','taunt_07','taunt_08','taunt_09','taunt_10-11','taunt_12','taunt_13','taunt_14','taunt_15-16','taunt_17','teen_morph_15','teen_morph_16','teen_morph_17','teen_morph_18-19','teen_morph_20','teen_morph_21','teen_morph_22','teen_morph_23-24','teen_morph_25','Boss/entrance_04'}
FACE={'pivot_02':(-4,0),'combo_4_03':(4,-20),'combo_4_04':(4,-20),'combo_4_05':(4,-20)}
# frames that show his back: the medallion is only on the chest
BACK={'backflip_02','backflip_03','backflip_04','backflip_05','combo_1_02','combo_1_03','combo_2_01','combo_3_03','combo_3_04','combo_3_05','combo_3_06','combo_5_02','combo_moving_04','downsmash_attack_08','downsmash_attack_09','jump_attack_01','jump_attack_02','jump_attack_03','jump_attack_04','run_05','run_06','run_07'}
def aura(o,name): # the special: green light becomes gold, the shield black under the light
    a=o.copy();c=o[...,:3].astype(int);R,G,B=c[...,0],c[...,1],c[...,2];on=o[...,3]>0
    glow=on&(G>R+4)&(G>B+10);y=on&(R>=G)&(G>B+25)|(on&(G>=R)&(G>B+70))
    gem=on&(R>G+25)&(R>B+25)&(np.abs(G-B)<30);a[gem,:3]=(np.stack([R,(R*2+G)//3,B],-1)[gem])
    for m,t in ((glow,'#fff2b0'),):
        l=(c.max(-1)/255.)[...,None];a[...,:3]=np.where(m[...,None],(hx(t)*np.clip(l*1.02,0,1)),a[...,:3])
    for q in comps(y):
        if len(q)<34 or max(np.ptp(np.array(q),0))>40:continue
        S0=set(q)
        for u,v in q:
            if all((u+i,v+j) in S0 for i,j in ((1,0),(2,0),(1,1),(1,-1))):a[u,v,:3]=(hx('#2c1e3f')*.55+c[u,v].max()*.45*np.array([1,1,1])).astype(int)
    if name[-2:] in ('02','03','06','07','08'):
        ys,xs=np.nonzero(gem)
        if len(ys):
            gx,gy=xs.mean(),ys.mean();T,cx,cy=(FRONT,6,3) if name[-2:]=='08' else (SIDE,10.33,1.67)
            for cv in range(6):
                for cu,t in enumerate(T[cv]):
                    y,x=int(round(gy+cv-cy)),int(round(gx+cu-cx))
                    if t in INK and 0<=y<a.shape[0] and 0<=x<a.shape[1] and on[y,x]:a[y,x,:3]=(hx(INK[t])*.5+127).astype(int)
            if name in HILT:byhand(a,(gx,gy),name)
    return a
PURPLE={'#150d1f':'#7a4007','#2c1e3f':'#cf9700','#493b5c':'#ead018','#c25421':'#7a4007'}
# crouched poses where a foot or a trace of light would pass for a glove
BARE={'getup_02','getup_03','downsmash_attack_08','downsmash_attack_09','grab_punch_05','throw_02','land_02','backflip_04','held_02','held_05','combo_5_03','run_01','run_04','downsmash_attack_10'}
def details(a,o,m,chest,down,name):
    H,Wd=o.shape[:2]
    for h,t in PURPLE.items():a[isin(o,[hx(h)]),:3]=hx(t) # holster
    pur=isin(o,[hx(h) for h in PURPLE]);gr=isin(o,[hx('#4d575e'),hx('#49535e')])
    for y,x in np.argwhere(gr):
        if pur[max(0,y-1):y+2,max(0,x-1):x+2].sum()>=4:a[y,x,:3]=hx('#ead018')
    nb=((0,1),(1,0),(0,-1),(-1,0));at=lambda M,y,x:0<=y<H and 0<=x<Wd and M[y,x]
    bl,wh=blue(o),plain(o);skin=bl|wh
    yel=isin(o,[hx('#ffc800')]);buck=[c for c in comps(yel,True) if 3<=len(c)<=6 and any(at(bl,y+i,x+j) for y,x in c for i,j in nb)]
    belt=set()
    for c in buck: # belt: the blue run beside the buckle
        ys=[y for y,_ in c]
        for y0 in range(min(ys),max(ys)+1):
            for s in (1,-1):
                x=(max if s>0 else min)(x for y,x in c if y==y0) if y0 in ys else None
                if x is None:continue
                y=y0;x+=s
                for _ in range(9):
                    if not (at(bl,y,x) or at(wh,y,x) and at(bl,y,x-s)):break
                    belt.add((y,x));x+=s
    for y,x in belt:a[y,x,:3]=hx('#ead018' if o[y,x,:3].min()>150 else '#cf9700')
    gold=isin(o,GOLD)
    for c in [] if name in BARE else comps(bl|(isin(o,[hx('#ececec')]))): # a glove: blue shape that starts at white cloth, without the gold ring of a boot
        S0=set(c)-belt
        if len(S0)<18:continue
        lum=lambda y,x:int(o[y,x,:3].min())
        seed=[(y,x) for y,x in S0 if lum(y,x)>100 and any(at(wh,y+i,x+j) and (y+i,x+j) not in S0 for i,j in nb)]
        blk=isin(o,[BLK]);sole=sum(1 for y,x in S0 if any(at(blk,y+i,x+j) for i,j in nb))
        if chest is not None:
            v=np.array(c).mean(0)[::-1]-chest
            if name.startswith(('idle','walk')) and v[0]<8:continue # the arm behind: the glove hides part of the time
            if np.dot(v,down)>21 or np.hypot(*v)>31 or sole>=4 and np.dot(v,down)>12:continue
            if len(seed)<2: # an outline between the sleeve and the glove
                seed=[(y,x) for y,x in S0 if lum(y,x)>100 and any(at(wh,y+2*i,x+2*j) and (y+2*i,x+2*j) not in S0 and at(o[...,3]>0,y+i,x+j) and lum(y+i,x+j)<=100 for i,j in nb)]
        ring=sum(1 for y,x in S0 if any(at(gold,y+i,x+j) for i,j in nb))
        if len(seed)<2 or ring>=4:continue
        seed=max(comps(np.array([[(y,x) in set(seed) for x in range(Wd)] for y in range(H)]),True),key=len)
        if not 2<=len(seed)<=9:continue
        D={p:0 for p in seed};q=list(seed)
        for y,x in q:
            if D[y,x]>=3:continue
            for i,j in nb:
                p=(y+i,x+j)
                if p in S0 and p not in D:D[p]=D[y,x]+1;q.append(p)
        for p,k in D.items():
            if k in(1,2,3):a[p][:3]=hx('#7a4007' if lum(*p)<110 else '#ead018' if lum(*p)>200 or k==2 else '#cf9700')
# frames where the dagger crosses the face or the glow: hilt from the gem, side it points to, how much light covers it
HILT={'taunt_12':(12.3,7.8,-1,0),'teen_morph_20':(12.3,7.8,-1,0),'desperation_03':(5.7,11.3,1,.5),'desperation_06':(4,11.5,1,.5),'desperation_07':(3.7,10.3,1,.5),'desperation_08':(-7.7,18.3,-1,.4)}
def byhand(a,g,name):
    x,y,d,mix=HILT[name];blade(a,np.array([g[0]+x,g[1]+y]),np.array([d,0.]),mix)
def saba(a,o,c):
    """the Saba (see part) along the axis of the dagger"""
    H,Wd=o.shape[:2];P=np.array(c)[:,::-1].astype(float);u=np.linalg.svd(P-P.mean(0))[2][0];t=(P-P.mean(0))@u
    g=np.argwhere(isin(o,[hx('#7a4007'),hx('#cf9700')]))[:,::-1];end=lambda k:(np.hypot(*(g-(P.mean(0)+u*k)).T)<4.5).sum()
    if end(t.max())>end(t.min()):u=-u;t=-t
    blade(a,P.mean(0)+u*t.min(),u)
SABA=28. # length from the guard to the point
def part(s,w):
    """colour of the Saba at s pixels from the guard and w from its axis (w>0 is the cutting edge, on the outside of the curve)"""
    k=s/SABA
    if -1.8<=s<=2: # guard: gold wings that lean to the point, white middle with the gold coin
        if abs(w)<=2.4:return '#ead018' if np.hypot(s-.1,w)<1.25 else '#feffff'
        lean=(abs(w)-2.4)*.45
        return None if abs(w)>5.6 or not -1.3+lean<=s<=1.3+lean else '#cf9700' if s>.2+lean else '#ead018'
    if s<=0 or k>1:return None
    w+=8.5*k*k-2.2*k # the curve
    if k<.56-.02*w: # white half: rings on the back, gold inlay that opens until it takes the whole width
        half=2.2+1.1*k/.56
        if abs(w)>half:return None
        g=half-.9-(2*half-1.2)*max(0,(k-.12)/.4)**1.3
        if k>.12 and w>g and w<half-.75:return '#7a4007' if k>.52-.02*w else '#ead018' if w<g+1.3 else '#cf9700'
        return '#abb6c3' if w>=half-.75 or int(s)%4==3 and w<-.4 else '#feffff'
    t=(k-.56)/.44 # steel half: a tooth on the back, dark cut-outs and a bright edge
    top=-1.6-1.9*t/.34 if t<.34 else -3.5+4.3*((t-.34)/.66)**.6
    low=2.7-1.8*max(t,0)**2.4
    if not top<=w<=low:return None
    if w<top+.9:return '#dfdfdf'
    if .06<t<.66 and w<low-2.7:return '#808e9e' if int(s+w)%4==0 else '#49535e'
    return '#feffff' if w>low-1.2 else '#abb6c3'
def blade(a,h,u,mix=0):
    H,Wd=a.shape[:2];tone=lambda c:[*(hx(c)*(1-mix)+255*mix).astype(int),255]
    n=np.array([-u[1],u[0]]);n=n if n[1]>0 or n[1]==0 and n[0]>0 else -n;S={};sub=(-.4,-.2,0,.2,.4)
    for y in range(H):
        for x in range(Wd):
            v=np.array([x,y])-h
            if not -4<v@u<SABA+2 or abs(v@n)>12:continue
            q=[part((v+[i,j])@u,(v+[i,j])@n) for i in sub for j in sub];f=[c for c in q if c]
            if len(f)>=12:S[y,x]=max(sorted(set(f)),key=f.count)
    for y,x in S:
        for i,j in ((0,1),(1,0),(0,-1),(-1,0)): # its outline, as the body has
            b,c=y+i,x+j
            if (b,c) not in S and 0<=b<H and 0<=c<Wd and (np.array([c,b])-h)@u>-1:a[b,c]=tone('#2b3138')
    for p,c in S.items():a[p]=tone(c)
def paint(k):
    name=k[13:-4]
    if name.startswith('desperation'):return aura(cell(W,k),name),'aura'
    a=cell(W,k).copy();o=a.copy();m=markers(a);info='';H,Wd=a.shape[:2]
    gold=isin(a,GOLD+([hx('#ffc800')] if name=='getup_05' else []));cs=comps(gold)
    down=np.array([0,1.]);head=None
    if m and m['vis'] is not None:
        d=m['vis']-m['gem'];d=d/np.hypot(*d);ang=np.degrees(np.arctan2(d[0],d[1]));head=(m['gem']+m['vis'])/2
    sh=[c for c in cs if len(c)>=34]
    if head is not None and sh:
        sh.sort(key=lambda c:np.hypot(*(np.array(c).mean(0)[::-1]-head)));c0=np.array(sh[0]).mean(0)[::-1]
        v=c0-head;v/=np.hypot(*v) or 1;down=v
        if down[1]>0.75:down=np.array([0,1.])
    side=np.array([-down[1],down[0]])
    def body(c):
        q=np.array(c)[:,::-1];w=q.max(0)-q.min(0)
        return max(w)<34 and (head is None or np.hypot(*(q-head).T).min()<14)
    sh=[c for c in sh if body(c)]
    if name in DAGGER:
        blades=[];yel=isin(o,[hx(h) for h in ('#ead018','#e9cf1e','#ffc800','#cf9700')]);bk=isin(o,[BLK])
        for c in comps(bk,True):
            q=np.array(c)
            if m and m.get('vis') is not None and np.hypot(*(q[:,::-1]-m['vis']).T).min()<4 and name not in ('taunt_10-11','taunt_09','teen_morph_18-19'):continue
            around={(y+i,x+j) for y,x in c for i in (-1,0,1) for j in (-1,0,1) if 0<=y+i<H and 0<=x+j<Wd and yel[y+i,x+j]}
            dots=[p for p in around if sum((p[0]+i,p[1]+j) in set(c) for i in (-1,0,1) for j in (-1,0,1))>=2]
            if len(c)<3 or len(dots)<2:continue
            blades.append(c+dots)
    for c in sh[:2]:
        reg=np.zeros((H+12,Wd+12),bool)
        for y,x in c:reg[y+6,x+6]=1
        at=lambda x,y:reg[int(round(y))+6,int(round(x))+6]
        dep={}
        for y,x in c:
            dep[y,x]=min(max(abs(i),abs(j)) for i in range(-6,7) for j in range(-6,7) if 0<=y+6+i<H+12 and 0<=x+6+j<Wd+12 and not reg[y+6+i,x+6+j]) if 1 else 0
        blk=[];top=max(dep.values());low=max((p for p in dep if dep[p]>=min(3,top)),key=lambda p:np.dot([p[1],p[0]],down))
        for y,x in c:
            v=np.array([x-low[1],y-low[0]]);t,u=np.dot(v,down),np.dot(v,side)
            if abs(u)>6.4 and t<-2.5:  # shoulder guards: gold plates
                if tuple(o[y,x,:3])!=(0x7a,0x40,0x07):a[y,x,:3]=hx('#ead018' if int(round(t))%3 else '#cf9700')
                continue
            trim=any(not at(*(np.array([x,y])+down*s+side*t)) for s,t in ((1,0),(2,0),(.7,.7),(.7,-.7)))
            if not trim:blk.append((y,x))
        for y,x in blk:
            l=int(o[y,x,:3].sum());a[y,x,:3]=hx('#000000' if l<230 else '#150d1f' if l<420 else '#2c1e3f')
        top=max(dep.values())
        if top>=3 and len(c)>70 and name not in BACK:
            M=[p for p in dep if dep[p]==top];p=max(M,key=lambda p:np.dot([p[1],p[0]],down));best=np.mean([q for q in M if abs(q[0]-p[0])+abs(q[1]-p[1])<4],0)
            for y,x in c:
                r=np.hypot(y-best[0],x-best[1])
                if r<=2.3:a[y,x,:3]=hx('#ead018' if r<1.3 else '#cf9700')
    details(a,o,m,np.array(sh[0]).mean(0)[::-1] if sh else None,down,name)
    if m:
        xs,ys=m['red'] if 'red' in m else (None,None)
        r=isin(a,[RED]);a[r,:3]=hx('#ffc800')
        if head is not None:
            near=np.zeros((H,Wd),bool);wh=plain(o)|r|isin(o,[BLK])|blue(o);q=[tuple(p) for p in np.argwhere(r)]
            for p in q:near[p]=1
            for y,x in q: # the helmet: what is joined to the gem
                for i,j in ((0,1),(1,0),(0,-1),(-1,0)):
                    u,v=y+i,x+j
                    if 0<=u<H and 0<=v<Wd and wh[u,v] and not near[u,v] and np.hypot(v-m['gem'][0],u-m['gem'][1])<13:near[u,v]=1;q.append((u,v))
            pts=np.array([(x,y) for y,x in q if plain(o)[y,x] and np.dot(np.array([x,y])-m['gem'],d)<5])
            face=np.dot(m['gem']-pts.mean(0),[d[1],-d[0]]) if len(pts) else 0
            if name in FACE:face,ang=FACE[name];d=np.array([np.sin(np.radians(ang)),np.cos(np.radians(ang))])
            elif abs(ang)<22:d=np.array([0,1.])
            prof=abs(face)>2.7;f=np.array([d[1],-d[0]])*(1 if face>0 or not prof else -1);T,cx,cy=(SIDE,10.33,1.67) if prof else (FRONT,6,3)
            edge=[(y+i,x+j) for y,x in q for i,j in ((0,1),(0,-1),(1,0),(-1,0)) if 0<=y+i<H and 0<=x+j<Wd and not near[y+i,x+j] and o[y+i,x+j,3]]
            for y,x in set(edge): # the outline beside the mask
                v=np.array([x,y])-m['gem'];cu,cv=np.dot(v,f)+cx,np.dot(v,d)+cy
                if .5<cv<5.5 and (cu>11 if prof else 4<abs(cu-6)<8) and int(o[y,x,:3].max())<110:a[y,x,:3]=hx('#7a4007')
            for y,x in q:
                v=np.array([x,y])-m['gem'];cu,cv=int(np.floor(np.dot(v,f)+cx+.5)),int(np.floor(np.dot(v,d)+cy+.5))
                t='x' if cv<0 and (not prof or cu<6) or prof and cu<0 and cv<3 else T[cv][cu] if 0<=cv<len(T) and 0<=cu<len(T[0]) else '.'
                if 0<=cv<6 and t=='.' and (prof and cu>=len(T[0]) or not prof and cu in (-1,13)):t='g' if cv<5 else 'n'
                if t=='x':
                    if any(not(0<=y+i<H and 0<=x+j<Wd) or not o[y+i,x+j,3] for i,j in ((0,1),(1,0),(0,-1),(-1,0))):a[y,x]=0
                elif t!='.' and (tuple(o[y,x,:3])!=(0,0,0) or cv<6):a[y,x,:3]=hx(INK[t])
            info='%.0f %.1f'%(ang,face)
    else:info='-'
    if name in HILT and m:byhand(a,m['gem'],name)
    elif name in DAGGER and blades:saba(a,o,max(blades,key=len))
    return a,info
if __name__=='__main__':
    out,n=W.copy(),0
    for k in KEYS:
        a,_=paint(k);o=cell(W,k);a[a[...,3]==0]=0;n+=int((a!=o).any(-1).sum());cell(out,k)[:]=a
    Image.fromarray(out).save(RANGER+'_folha.png',optimize=True)
    print('%d quadros, %d pixels repintados'%(len(KEYS),n))
