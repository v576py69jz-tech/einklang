# Baut zeichen.js (Umrisse der Notenzeichen aus Bravura), die Textschriften als kleine TTF-Dateien und ihre Masse (schriftmass.js).
# Aufruf: python3 werkzeug/notenschrift.py <Ordner mit Bravura.otf, sc-AlegreyaSC-Regular.ttf> <Ordner mit LiberationSerif-*.ttf>
import sys,json
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools import subset
A,L=sys.argv[1:3];Z={'G':0xE050,'G8':0xE052,'F':0xE062,'C':0xE05C,'voll':0xE0A4,'halb':0xE0A3,'ganz':0xE0A2,'x':0xE262,'b':0xE260,'n':0xE261,'xx':0xE263,'bb':0xE264,
 'r0':0xE4E3,'r0l':0xE4F4,'r1':0xE4E4,'r2':0xE4E5,'r3':0xE4E6,'r4':0xE4E7,'r5':0xE4E8,'r6':0xE4E9,'fa3':0xE240,'fu3':0xE241,'fa4':0xE242,'fu4':0xE243,'fa5':0xE244,'fu5':0xE245,'fa6':0xE246,'fu6':0xE247,
 'brace':0xE000,'ko':0xE003,'ku':0xE004,'fermate':0xE4C0,'punkt':0xE1E7,'wp':0xE044,'mv':0xE1D5,'ma':0xE1D7,'mh':0xE1D3,'dp':0xE520,'dm':0xE521,'df':0xE522,'ds':0xE524,'dz':0xE525,'zc':0xE08A,'zs':0xE08B,**{f'z{i}':0xE080+i for i in range(10)},**{f't{i}':0xE880+i for i in range(10)}}
t=TTFont(f'{A}/Bravura.otf');cm=t.getBestCmap();gs=t.getGlyphSet();aus={}
for k,c in Z.items():
    g=gs[cm[c]];p=SVGPathPen(gs,ntos=lambda v:('%.2f'%v).rstrip('0').rstrip('.').replace('-0.','-.').lstrip('0') if abs(v)>=.005 and not str(v).startswith('0.') else (('%.2f'%v).rstrip('0').rstrip('.') or '0'));g.draw(TransformPen(p,(.04,0,0,-.04,0,0)));b=BoundsPen(gs);g.draw(TransformPen(b,(.04,0,0,-.04,0,0)));aus[k]=dict(d=p.getCommands(),b=[round(v,2) for v in b.bounds],w=round(g.width*.04,2))
open('zeichen.js','w').write('/* Notenzeichen: Umrisse aus Bravura (Steinberg, SIL Open Font License 1.1). Einheit: ein Linienabstand = 10.\n   d = Umriss, b = Kasten, w = Breite. Erzeugt mit werkzeug/notenschrift.py */\nexport const ZEICHEN = {\n'+',\n'.join(f'  {json.dumps(k)}: '+'{ d: '+json.dumps(v['d'])+f", b: {v['b']}, w: {v['w']}"+' }' for k,v in aus.items())+'\n};\n')
U=list(range(0x20,0x7f))+list(range(0xa0,0x180))+list(range(0x400,0x460))+[0x2010,0x2013,0x2014,0x2018,0x2019,0x201a,0x201c,0x201d,0x201e,0x2026,0x2022,0x20ac,0x2039,0x203a]
M={}
for s,f,fam,sub,datei in [('r',f'{L}/LiberationSerif-Regular.ttf','Notentext','Regular','notentext'),('b',f'{L}/LiberationSerif-Bold.ttf','Notentext','Bold','notentext-fett'),('i',f'{L}/LiberationSerif-Italic.ttf','Notentext','Italic','notentext-kursiv'),('bi',f'{L}/LiberationSerif-BoldItalic.ttf','Notentext','Bold Italic','notentext-fettkursiv'),('t',f'{A}/sc-AlegreyaSC-Regular.ttf','Notentitel','Regular','notentitel')]:
    o=subset.Options();o.hinting=False;o.layout_features=[];o.name_IDs=[0,13,14];o.notdef_outline=True;o.drop_tables+=['GSUB','GPOS','GDEF','kern','DSIG','PfEd','FFTM'];F=subset.load_font(f,o);q=subset.Subsetter(o);q.populate(unicodes=U);q.subset(F)
    n=F['name']
    for i,v in ((1,fam),(2,sub),(3,f'Einklang {fam} {sub}'),(4,f'{fam} {sub}'),(5,'Version 1.0'),(6,f'{fam}-{sub}'.replace(' ',''))): n.setName(v,i,3,1,0x409)
    F.save(f'schrift/{datei}.ttf');c=F.getBestCmap();e=1000/F['head'].unitsPerEm;h=F['head'];z=sorted(c);r=F['hhea'];M[s]=dict(name=f'{fam}-{sub}'.replace(' ',''),datei=f'schrift/{datei}.ttf',z=''.join(map(chr,z)),b=[round(F['hmtx'][c[k]][0]*e) for k in z],g=[F.getGlyphID(c[k]) for k in z],auf=round(r.ascent*e),ab=round(r.descent*e),kasten=[round(v*e) for v in (h.xMin,h.yMin,h.xMax,h.yMax)],winkel=round(F['post'].italicAngle,1))
open('schriftmass.js','w').write('/* Breiten der Textschriften in Tausendstel der Schriftgröße, damit Bildschirm und PDF gleich aussehen. Erzeugt mit werkzeug/notenschrift.py */\nexport const MASS = '+json.dumps(M,ensure_ascii=False,separators=(',',':'))+';\n')
