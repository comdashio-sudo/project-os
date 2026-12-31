# The CV's Arabic print font: IBM Plex Sans Arabic (OFL) with its joined pairs taken out and lam-alef drawn by the lam alone, the alef after it kept as an empty shape, so each letter keeps its own place in a PDF's text.
from fontTools.ttLib import TTFont
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from fontTools import subset
from fontTools.pens.ttGlyphPen import TTGlyphPen
import copy,sys
ADV=40  # the empty alef's own width, in thousandths: enough for a reader to put it after the lam
R='client/public/'  # run from the repository's root: python3 scripts/make-cv-font.py (needs fonttools and brotli)
def make(w):
    f=TTFont(R+f'fonts/ibm-plex-sans-arabic-arabic-{w}-normal.woff2');f.flavor=None
    cm=f.getBestCmap();g=f['GSUB'].table;L=g.LookupList.Lookup
    feat={}
    for r in g.FeatureList.FeatureRecord:
        feat.setdefault(r.FeatureTag,set()).update(r.Feature.LookupListIndex)
    def subs(tag):
        d={}
        for i in feat[tag]:
            for st in L[i].SubTable:
                st=getattr(st,'ExtSubTable',st); d.update(st.mapping)
        return d
    init,medi,fina=subs('init'),subs('medi'),subs('fina')
    lig={}
    for i in feat['rlig']:
        for st in L[i].SubTable:
            st=getattr(st,'ExtSubTable',st)
            for a,b in st.ligatures.items():
                for q in b: lig[(a,*q.Component)]=q.LigGlyph
    lam=cm[0x644];alefs=[0x627,0x623,0x625,0x622]
    order=f.getGlyphOrder();glyf=f['glyf'];hm=f['hmtx']
    void={}
    f.setGlyphOrder(order+[f'cvvoid{a:04X}' for a in alefs]+['cvalefan','cvalefan.fina','cvvoidan']);f['maxp'].numGlyphs=len(order)+len(alefs)+3
    hm.metrics.update({f'cvvoid{a:04X}':(ADV,0) for a in alefs});hm.metrics.update({'cvalefan':(0,0),'cvalefan.fina':(0,0),'cvvoidan':(0,0)})
    if hasattr(glyf,'_reverseGlyphOrder'): glyf._reverseGlyphOrder={}
    fea=['languagesystem DFLT dflt;','languagesystem arab dflt;']
    for tag,d in (('init',init),('medi',medi),('fina',fina)):
        fea.append('lookup L%s {\n'%tag+'\n'.join(f'sub {a} by {b};' for a,b in d.items())+f'\n}} L{tag};')
    # alef with its tanween is one drawing (the most common ending in a CV: «زبوناً»، «جداً»): two loose shapes come apart when a PDF is read
    tan=cm[0x64B];tans=[]
    def anchor(base,mark):
        for lk in f['GPOS'].table.LookupList.Lookup:
            for st in lk.SubTable:
                st=getattr(st,'ExtSubTable',st)
                if st.LookupType==4 and base in st.BaseCoverage.glyphs and mark in st.MarkCoverage.glyphs:
                    m=st.MarkArray.MarkRecord[st.MarkCoverage.glyphs.index(mark)];b=st.BaseArray.BaseRecord[st.BaseCoverage.glyphs.index(base)].BaseAnchor[m.Class]
                    if b: return b.XCoordinate-m.MarkAnchor.XCoordinate,b.YCoordinate-m.MarkAnchor.YCoordinate
    for src,name in ((cm[0x627],'cvalefan'),(fina[cm[0x627]],'cvalefan.fina')):
        dx,dy=anchor(src,tan);p=TTGlyphPen(f.getGlyphSet());p.addComponent(src,(1,0,0,1,0,0));p.addComponent(tan,(1,0,0,1,dx,dy));glyf[name]=p.glyph();hm[name]=hm[src];tans.append((src,name))
    pairs=[]
    for a in alefs:
        n=cm[a];v=f'cvvoid{a:04X}';void[a]=v
        p=TTGlyphPen(None);glyf[v]=p.glyph();hm[v]=(ADV,0)
        fa=fina[n]
        for lf in (init[lam],medi[lam]):
            assert (lf,fa) in lig,(w,hex(a),lf,fa,[k for k in lig if k[0]==lf][:5])
            pairs.append((lf,fa,lig[(lf,fa)],v))
    # «سؤالاً»: the tanween over a lam-alef's own alef, whose place the font gives in the joined drawing
    at=[]
    for lk in f['GPOS'].table.LookupList.Lookup:
        for st in lk.SubTable:
            st=getattr(st,'ExtSubTable',st)
            if st.LookupType==5 and tan in st.MarkCoverage.glyphs:
                m=st.MarkArray.MarkRecord[st.MarkCoverage.glyphs.index(tan)]
                for lf,fa,lg,v in pairs:
                    if fa==fina[cm[0x627]] and lg in st.LigatureCoverage.glyphs:
                        q=st.LigatureArray.LigatureAttach[st.LigatureCoverage.glyphs.index(lg)].ComponentRecord[-1].LigatureAnchor[m.Class]
                        if q: at.append((lg,q.XCoordinate-m.MarkAnchor.XCoordinate,q.YCoordinate-m.MarkAnchor.YCoordinate))
    print(w,'tanween over lam-alef',at)
    p=TTGlyphPen(f.getGlyphSet());p.addComponent(tan,(1,0,0,1,at[0][1]+ADV,at[0][2]));glyf['cvvoidan']=p.glyph();hm['cvvoidan']=(ADV,0);tans.append((void[0x627],'cvvoidan'))
    order=f.getGlyphOrder()
    # lam -> its lam-alef drawing for that alef; alef after such a drawing -> empty
    for i,(lf,fa,lg,v) in enumerate(pairs):
        fea.append(f'lookup A{i} {{ sub {lf} by {lg}; }} A{i};')
    done={}
    for (lf,fa,lg,v) in pairs:
        if fa not in done: done[fa]=v; fea.append(f'lookup V{v} {{ sub {fa} by {v}; }} V{v};')
    drawn=' '.join(sorted({p[2] for p in pairs}))
    fea.append('lookup LAMS {\nlookupflag IgnoreMarks;\n'+'\n'.join(f"sub {lf}' lookup A{i} {fa};" for i,(lf,fa,lg,v) in enumerate(pairs))+'\n} LAMS;')
    fea.append('lookup ALEFS {\nlookupflag IgnoreMarks;\n'+'\n'.join(f"sub [{drawn}] {fa}' lookup V{v};" for fa,v in done.items())+'\n} ALEFS;')
    for tag in ('init','medi','fina'): fea.append(f'feature {tag} {{ lookup L{tag}; }} {tag};')
    fea.append('lookup TAN { '+' '.join(f'sub {a} {tan} by {b};' for a,b in tans)+' } TAN;\nfeature rlig { lookup LAMS; lookup ALEFS; lookup TAN; } rlig;')
    # a tanween or a shadda after the empty alef sits where the drawing's alef would have it
    gpos=f['GPOS'].table
    f['GDEF'].table.GlyphClassDef.classDefs.update({v:1 for v in void.values()})
    del f['GSUB']
    addOpenTypeFeaturesFromString(f,'\n'.join(fea))
    ligpos={}
    for lk in gpos.LookupList.Lookup:
        for st in lk.SubTable:
            st=getattr(st,'ExtSubTable',st)
            if st.LookupType==5:
                for gl,la in zip(st.LigatureCoverage.glyphs,st.LigatureArray.LigatureAttach): ligpos[gl]=la
    added=0
    for lk in gpos.LookupList.Lookup:
        for st in lk.SubTable:
            st=getattr(st,'ExtSubTable',st)
            if st.LookupType==4 and cm[0x627] in st.BaseCoverage.glyphs:
                for a,v in void.items():
                    # the anchor over the plain final alef, moved to where the drawing holds its alef (its left part): the empty shape stands at the drawing's left edge
                    src=fina[cm[a]] if fina[cm[a]] in st.BaseCoverage.glyphs else cm[a]
                    rec=copy.deepcopy(st.BaseArray.BaseRecord[st.BaseCoverage.glyphs.index(src)])
                    st.BaseCoverage.glyphs.append(v);st.BaseArray.BaseRecord.append(rec);added+=1
                z=sorted(zip(st.BaseCoverage.glyphs,st.BaseArray.BaseRecord),key=lambda x:f.getGlyphID(x[0]))
                st.BaseCoverage.glyphs=[a for a,_ in z];st.BaseArray.BaseRecord=[b for _,b in z]
    print(w,'anchors',added,'ligpos',len(ligpos),'pairs',len(pairs))
    for n in f['name'].names:
        if n.nameID in (1,3,4,6,16,17,25): n.string={6:'DashioCvArabic-%s'%w}.get(n.nameID,'Dashio CV Arabic')
    f.flavor='woff2';f.save(R+f'free/cv/cv-arabic-{w}.woff2')
    f.flavor=None
for w in ('400','700'): make(w)
