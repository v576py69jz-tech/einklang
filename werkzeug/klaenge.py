# Schneidet die Instrumente aus TimGM6mb.sf2 heraus: je Instrument eine WAV-Datei plus Angaben in klang/klaenge.json
import struct,json,wave,array
d=open('/usr/share/sounds/sf2/TimGM6mb.sf2','rb').read()
def ch(id):
    i=d.find(id,d.find(b'pdta') if id!=b'smpl' else 0);n=struct.unpack('<I',d[i+4:i+8])[0];return d[i+8:i+8+n]
i=d.find(b'smpl');n=struct.unpack('<I',d[i+4:i+8])[0];S=array.array('h',d[i+8:i+8+n])
rec=lambda b,f:[struct.unpack(f,b[k:k+struct.calcsize(f)]) for k in range(0,len(b),struct.calcsize(f))]
ph=rec(ch(b'phdr'),'<20sHHHIII');pb=rec(ch(b'pbag'),'<HH');pg=rec(ch(b'pgen'),'<HH')
ih=rec(ch(b'inst'),'<20sH');ib=rec(ch(b'ibag'),'<HH');ig=rec(ch(b'igen'),'<HH');sh=rec(ch(b'shdr'),'<20sIIIIIBbHH')
sg=lambda v:v-65536 if v>32767 else v
def zones(a,b,bag,gen):
    g0={};out=[]
    for z in range(a,b):
        g=dict(gen[bag[z][0]:bag[z+1][0]])
        yield g
W={0:'klavier',4:'epiano',6:'cembalo',8:'celesta',9:'glockenspiel',11:'vibraphon',12:'marimba',13:'xylophon',19:'orgel',22:'mundharmonika',24:'gitarre',27:'egitarre',32:'bass',40:'geige',41:'bratsche',42:'cello',43:'kontrabass',46:'harfe',48:'streicher',52:'chora',53:'choru',56:'trompete',57:'posaune',58:'tuba',60:'horn',65:'altsax',66:'tenorsax',68:'oboe',70:'fagott',71:'klarinette',73:'querfloete',74:'blockfloete',105:'banjo',109:'dudelsack'}
aus={};ges=0
for k,p in enumerate(ph[:-1]):
    if p[2]!=0 or p[1] not in W: continue
    Z=[];pglob={}
    for q in zones(p[3],ph[k+1][3],pb,pg):
        if 41 not in q: pglob=q;continue
        q={**pglob,**q};iglob={}
        for g in zones(ih[q[41]][1],ih[q[41]+1][1],ib,ig):
            if 53 not in g: iglob=g;continue
            g={**iglob,**g}
            kr=g.get(43,127<<8);lo,hi=kr&255,kr>>8;vr=g.get(44,127<<8);
            pk=q.get(43,127<<8);lo=max(lo,pk&255);hi=min(hi,pk>>8);pv=q.get(44,127<<8)
            if lo>hi or not((vr&255)<=90<=(vr>>8)) or not((pv&255)<=90<=(pv>>8)): continue
            s=sh[g[53]];t=lambda x,df:2**((sg(g.get(x,df&65535))+sg(q.get(x,0)))/1200)
            wurzel=g.get(58,65535);wurzel=s[6] if wurzel>127 else wurzel
            a=s[1]+sg(g.get(0,0));e=s[2]+sg(g.get(1,0));ls=s[3]+sg(g.get(2,0));le=s[4]+sg(g.get(3,0));loop=g.get(54,0)&1
            Z.append(dict(lo=lo,hi=hi,w=round(wurzel-(sg(g.get(51,0))+sg(q.get(51,0)))-(sg(g.get(52,0))+sg(q.get(52,0))+s[7])/100,3),r=s[5],a=a,e=min(e,le+8) if loop else e,l=[ls-a,le-a] if loop else None,an=round(min(t(34,-12000),1),4),h=round(t(35,-12000),4),ab=round(t(36,-12000),3),s=round(10**(-(sg(g.get(37,0))+sg(q.get(37,0)))/200),4),aus=round(min(t(38,-12000),2.5),3),g=round(10**(-(sg(g.get(48,0))+sg(q.get(48,0)))*.4/200),4),f=sg(g.get(8,13500))+sg(q.get(8,0)),skala=g.get(56,100)))
    # Kurze Schleifen klingen genau so hoch, wie sie lang sind. Danach wird die Grundtonhöhe gestimmt.
    import math
    for z in Z:
        if z['l'] and z['skala']==100:
            f=440*2**((z['w']-69)/12);L=z['l'][1]-z['l'][0];k=round(L*f/z['r'])
            if 1<=k<=12:
                c=1200*math.log2(k*z['r']/L/f)
                if 4<abs(c)<60: print('  stimme',W[p[1]],z['lo'],round(c));z['w']=round(z['w']+c/100,3)
    # gleiche Taste nur einmal (Stereopaare)
    R=[]
    for z in Z:
        if not any(r['lo']==z['lo'] and r['hi']==z['hi'] for r in R): R.append(z)
    R.sort(key=lambda z:z['lo']); buf=array.array('h');seen={}
    for z in R:
        key=(z['a'],z['e'])
        if key not in seen: seen[key]=len(buf);buf.extend(S[z['a']:z['e']])
        z['n']=z['e']-z['a'];z['a']=seen[key];del z['e']
    nm=W[p[1]];w=wave.open(f'klang/{nm}.wav','wb');w.setnchannels(1);w.setsampwidth(2);w.setframerate(22050);w.writeframes(buf.tobytes());w.close()
    aus[nm]=R;ges+=len(buf)*2;print(nm,len(R),len(buf)*2//1024,'KB',R[0]['lo'],R[-1]['hi'],[z['skala'] for z in R if z['skala']!=100])
print(ges//1024,'KB');json.dump(aus,open('klang/klaenge.json','w'),separators=(',',':'))
