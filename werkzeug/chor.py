# Nach klaenge.py ausfuehren: Die Chorklaenge bestehen im SoundFont aus zwei Schichten.
# Einklang spielt je Ton nur eine, deshalb bleibt hier durchgehend dieselbe Schicht uebrig,
# Stimmung und Lautstaerke der Aufnahmen werden gemessen und angeglichen.
import json,wave,sys
import numpy as np
P='klang/klaenge.json';d=json.load(open(P))
def pcm(n):
    w=wave.open(f'klang/{n}.wav');return np.frombuffer(w.readframes(w.getnframes()),'<i2').astype(float)/32768
def lang(z,x,sek=3):
    a,b=z['l'];y=x[z['a']:z['a']+z['n']];o=list(y[:b]);k=y[a:b]
    while len(o)<sek*z['r']: o.extend(k)
    return np.array(o)
def grund(y,r,f):
    # Ein Chor hat keine einzelne Tonhoehe: Schwerpunkt der Teiltoene, in Cent zur Solltonhoehe
    n=len(y);Y=np.abs(np.fft.rfft(y*np.hanning(n),n*2))**2;q=np.fft.rfftfreq(n*2,1/r);m=0
    for _ in range(6):
        s=g=0
        for h in range(1,9):
            if f*h>r/2.2: break
            c=1200*np.log2(np.maximum(q,1)/(f*h));k=np.abs(c-m)<55;p=Y[k];s+=(p*c[k]).sum()/max(p.sum(),1e-12)*p.sum()**.5;g+=p.sum()**.5
        m=s/g
    return round(float(m),1)
for name,test in (('chora',lambda z:z['f']>13000),('choru',lambda z:z['f']>7900)):
    x=pcm(name);Z=sorted((z for z in d[name] if test(z)),key=lambda z:(z['lo'],z['hi']));aus=[]
    for z in Z:
        z=dict(z);y=lang(z,x);s=y[int(.8*z['r']):];mitte=max(36,min(84,(z['lo']+z['hi'])/2));f=440*2**((z['w']-69)/12);c=grund(s,z['r'],f)
        rms=np.sqrt((s**2).mean());st=int(z['r']*.06);h=[np.sqrt((s[i:i+st]**2).mean()) for i in range(0,len(s)-st,st)]
        print(name,z['lo'],z['hi'],'w',z['w'],'Abweichung',c,'Cent, Pegel %.3f'%(rms*z['g']*z['s']),'Schwankung %.2f'%(np.std(h)/np.mean(h)),'Naht %.3f'%abs(y[z['l'][1]]-y[z['l'][1]-1]))
        z['w']=round(z['w']+c/100,3);z['roh']=float(rms*z['s']);aus.append(z)
    # Aufnahmen glaetten: gleichmaessige Lautstaerke, nahtlose Schleife. Die Schichten kommen neu in die WAV-Datei.
    neu=[];pos=0;schon={}
    for z in aus:
        k=(z['a'],z['n'])
        if k in schon: z.update(schon[k]);continue
        y=x[z['a']:z['a']+z['n']].copy();r=z['r'];a0,b0=z['l'];alt=float(np.sqrt((y[a0:b0]**2).mean()))
        if b0-a0>.3*r:
            w=int(.11*r)|1;h=np.sqrt(np.convolve(np.pad(y**2,w//2,mode='reflect'),np.hanning(w)/np.hanning(w).sum(),'valid'));m=np.sqrt((y[a0:b0]**2).mean());an=np.clip(np.arange(len(y))/(.12*r),0,1);y*=1+an*((m/np.maximum(h,m*.25))**.85-1)
            u=min(int(.16*r),a0-1);f=np.linspace(0,1,u);vor=y[a0-u:a0];nach=y[b0-u:b0]
            # beste Phase fuer die Blende suchen
            best=max(range(0,int(r/40)),key=lambda s:float((y[b0-u-s:b0-s]*vor).sum()/np.sqrt((y[b0-u-s:b0-s]**2).sum()+1e-9)));b0-=best;nach=y[b0-u:b0]
            kor=float(np.clip((nach*vor).sum()/np.sqrt((nach**2).sum()*(vor**2).sum()+1e-9),0,1));g=np.sqrt(1/(f**2+(1-f)**2+2*kor*f*(1-f)));y[b0-u:b0]=(nach*(1-f)+vor*f)*g;y=np.concatenate([y[:b0],y[a0:a0+8]])
        e=dict(a=pos,n=len(y),l=[int(a0),int(b0)]);schon[k]=e;z.update(e);z['roh']*=float(np.sqrt((y[a0:b0]**2).mean()))/alt;neu.append(y);pos+=len(y)
    if '--schreib' in sys.argv:
        w=wave.open(f'klang/{name}.wav','wb');w.setnchannels(1);w.setsampwidth(2);w.setframerate(22050);w.writeframes((np.clip(np.concatenate(neu),-1,1)*32767).astype('<i2').tobytes());w.close()
    ziel=np.median([z['roh']*z['g'] for z in aus if z['lo']<84])
    for z in aus: z['g']=round(float(ziel/z.pop('roh')),4)
    aus[0]['lo']=0;aus[-1]['hi']=127
    for a,b in zip(aus,aus[1:]): a['hi']=b['lo']-1
    d[name]=aus
json.dump(d,open(P if '--schreib' in sys.argv else '/tmp/k.json','w'),separators=(',',':'))
