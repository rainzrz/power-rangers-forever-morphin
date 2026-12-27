"""The White Ranger of Mighty Morphin in his own suit, on the pixels of the sheet the game already has.

    python tools/repaint_white.py        then: python tools/pack_rangers.py

Nothing is redrawn or moved: poses, outline and shading stay the ones of the sheet of Tommy _ White Ranger, which wears the
shield of the Green Ranger. Markers found in every frame (the gem of the forehead, the visor, the shield) say where the head and
the chest are and how they are turned; from them the shield becomes black with a gold rim and a medallion, the helmet gets the
stripes of the tiger and the Dragon Dagger becomes a plain blade. Output: skins/TIGRE BRANCO/_folha.png
"""
import json, os
import numpy as np
from PIL import Image

RANGER='art/Rangers/Mighty Morphin/Tommy _ White Ranger/'
SKIN=RANGER+'skins/TIGRE BRANCO/'
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
MAP=json.load(open('art/Rangers/templates/Green/_mapa.json',encoding='utf-8'))['cells']
W=np.array(Image.open(RANGER+'_folha.png').convert('RGBA'))
def cell(A,k):
    c=MAP[k];x0,y0,x1,y1=c['box'];return A[c['y']:c['y']+y1-y0,c['x']:c['x']+x1-x0]
KEYS=[k for k in MAP if k.count('/')==1 and 'teen' not in k or 'teen_morph' in k and int(k[-6:-4])>=9 or 'Boss/entrance_04' in k or 'Boss/entrance_05' in k]
hx=lambda h:np.array([int(h[i:i+2],16) for i in (1,3,5)])
GOLD=[hx(h) for h in ('#7a4007','#cf9700','#ead018','#ce9500','#794210','#e9cf1e')]
SUIT=[hx(h) for h in ('#b9b9b9','#dfdfdf','#ececec','#f2f2f2','#feffff')]
RED,BLK=hx('#e12222'),hx('#000000')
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
# helmet seen from the side, gem = (0,0), x to where it looks, y down
STRIPES=[((-6,-1),(-7,1)),((-9,0),(-9,2)),((-5,4),(-7,3))]
FRONT=[((-5,1),(-4,4)),((5,1),(4,4)),((-3,-2),(-3,-1)),((3,-2),(3,-1))]
def line(p,q):
    n=int(max(abs(p-q)))or 1;return [tuple(np.round(p+(q-p)*t/n).astype(int)) for t in range(n+1)]
def markers(a):
    r=isin(a,[RED]);ys,xs=np.nonzero(r)
    if len(ys)<2:return None
    g=np.array([xs.mean(),ys.mean()])
    b=[np.array(c)[:,::-1] for c in comps(isin(a,[BLK]),True) if len(c)>=6]
    b=[c for c in b if np.abs(c-g).sum(1).min()<9]
    if not b:return dict(gem=g,vis=None)
    v=max(b,key=len);v=v[np.hypot(*(v-g).T)<13].mean(0)
    return dict(gem=g,vis=v,red=(xs,ys))
DAGGER={'combo_5_01','combo_5_02','combo_5_04','combo_5_05','jump_attack_01','jump_attack_02','jump_attack_03','taunt_07','taunt_08','taunt_09','taunt_10-11','taunt_12','taunt_13','taunt_14','taunt_15-16','taunt_17','teen_morph_15','teen_morph_16','teen_morph_17','teen_morph_18-19','teen_morph_20','teen_morph_21','teen_morph_22','teen_morph_23-24','teen_morph_25','Boss/entrance_04'}
FACE={'combo_4_03':(4,-20),'combo_4_04':(4,-20),'combo_4_05':(4,-20)}
def aura(o): # the special: green light becomes gold, the shield black under the light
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
    return a
def paint(k):
    name=k[13:-4]
    if name.startswith('desperation'):return aura(cell(W,k)),'aura'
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
        yel=isin(o,[hx(h) for h in ('#ead018','#e9cf1e','#ffc800','#cf9700')]);bk=isin(o,[BLK])
        for c in comps(bk,True):
            q=np.array(c)
            if m and m.get('vis') is not None and np.hypot(*(q[:,::-1]-m['vis']).T).min()<4 and name not in ('taunt_10-11','taunt_09','teen_morph_18-19'):continue
            around={(y+i,x+j) for y,x in c for i in (-1,0,1) for j in (-1,0,1) if 0<=y+i<H and 0<=x+j<Wd and yel[y+i,x+j]}
            dots=[p for p in around if sum((p[0]+i,p[1]+j) in set(c) for i in (-1,0,1) for j in (-1,0,1))>=2]
            if len(c)<3 or len(dots)<2:continue
            for y,x in c:a[y,x,:3]=hx('#abb6c3')
            for y,x in dots:
                if tuple(o[y,x,:3])!=(0xcf,0x97,0):a[y,x,:3]=hx('#ececec')
    for c in sh[:2]:
        reg=np.zeros((H+12,Wd+12),bool)
        for y,x in c:reg[y+6,x+6]=1
        at=lambda x,y:reg[int(round(y))+6,int(round(x))+6]
        dep={}
        for y,x in c:
            dep[y,x]=min(max(abs(i),abs(j)) for i in range(-6,7) for j in range(-6,7) if 0<=y+6+i<H+12 and 0<=x+6+j<Wd+12 and not reg[y+6+i,x+6+j]) if 1 else 0
        blk=[]
        for y,x in c:
            trim=any(not at(*(np.array([x,y])+down*s+side*t)) for s,t in ((1,0),(2,0),(.7,.7),(.7,-.7)))
            if not trim:blk.append((y,x))
        for y,x in blk:
            l=int(o[y,x,:3].sum());a[y,x,:3]=hx('#000000' if l<230 else '#150d1f' if l<420 else '#2c1e3f')
        top=max(dep.values())
        if top>=3 and len(c)>70:
            M=[p for p in dep if dep[p]==top];p=max(M,key=lambda p:np.dot([p[1],p[0]],down));best=np.mean([q for q in M if abs(q[0]-p[0])+abs(q[1]-p[1])<4],0)
            for y,x in c:
                r=np.hypot(y-best[0],x-best[1])
                if r<=2.3:a[y,x,:3]=hx('#ead018' if r<1.3 else '#cf9700')
    if m:
        xs,ys=m['red'] if 'red' in m else (None,None)
        r=isin(a,[RED]);a[r,:3]=hx('#ffc800')
        if head is not None:
            hel=comps(isin(o,SUIT)|r|isin(o,[BLK]),False);near=[c for c in hel if min(abs(y-m['gem'][1])+abs(x-m['gem'][0]) for y,x in c)<2]
            pts=np.array([(x,y) for c in near for y,x in c if np.hypot(x-m['gem'][0],y-m['gem'][1])<10 and tuple(o[y,x,:3])!=(0,0,0)])
            face=np.dot(m['gem']-pts.mean(0),[d[1],-d[0]]) if len(pts) else 0
            if name in FACE:
                face,ang=FACE[name];d=np.array([np.sin(np.radians(ang)),np.cos(np.radians(ang))])
            elif abs(ang)<22:d=np.array([0,1.])
            f=np.array([d[1],-d[0]])*(1 if face>0 else -1);L=STRIPES if abs(face)>1.4 else FRONT
            ok=isin(o,SUIT)
            if L is FRONT and len(pts):m['gem']=np.array([np.round((pts[:,0].min()+pts[:,0].max())/2),m['gem'][1]])
            base=np.floor(m['gem']+.01) if ang==0 or abs(ang)<22 else m['gem']
            for j,i in [t for u,v in L for t in line(np.round(base+f*u[0]+d*u[1]),np.round(base+f*v[0]+d*v[1]))]:
                if 0<=i<H and 0<=j<Wd and ok[i,j]:a[i,j,:3]=hx('#150d1f')
            info='%.0f %.1f'%(ang,face)
    else:info='-'
    return a,info
if __name__=='__main__':
    out,n=W.copy(),0
    for k in KEYS:
        a,_=paint(k);o=cell(W,k);assert np.array_equal(a[...,3],o[...,3]),k;n+=int((a!=o).any(-1).sum());cell(out,k)[:]=a
    os.makedirs(SKIN,exist_ok=True);Image.fromarray(out).save(SKIN+'_folha.png',optimize=True)
    body=int((np.concatenate([cell(W,k)[...,3].ravel() for k in KEYS])>0).sum())
    print('%d quadros, silhueta igual em todos; %d de %d pixels repintados (%.1f%%)'%(len(KEYS),n,body,100*n/body))
