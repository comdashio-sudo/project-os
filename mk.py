import random,csv,datetime,json
random.seed(7); D=['٠','١','٢','٣','٤','٥','٦','٧','٨','٩']; ar=lambda s:''.join(D[int(c)] if c.isdigit() else c for c in s)
B=['فرع العليا','فرع الملقا','فرع النسيم']; P=[('قهوة سوداء',12),('لاتيه',17),('كرواسون زعتر',9.5),('كيك تمر',21),('ماء',2)]
rows=[]; truth=dict(net=0,sales=0,refund=0,n=0,cancel=0,byB={},byM={},byP={},qty=0)
d=datetime.date(2026,8,1); i=1001; dup=None
while d<=datetime.date(2026,11,30):
    for _ in range(random.choice([1,1,2])):
        b=random.choice(B); p,pr=random.choice(P); q=random.randint(1,40); amt=round(q*pr,2); st='مكتمل'
        k=random.random(); 
        if k<.05: st='ملغي'
        elif k<.10: st='مرتجع'; q=-q; amt=-amt
        f=random.random(); ds=d.isoformat() if f<.4 else d.strftime('%d/%m/%Y') if f<.8 else ar(d.strftime('%Y-%m-%d'))
        bn=b if random.random()<.8 else random.choice([b+' ',b.replace('فرع ',''),b.replace('ا','أ',1) if 'ال' not in b else b])
        a=f'{amt:,.2f}' if random.random()<.6 else ar(f'{amt:.2f}').replace('.','٫') if random.random()<.5 else f'{amt:.2f} ر.س'
        r=[f'INV-{i}',ds,bn,p,q,pr,a,st]; rows.append(r); i+=1
        if st=='ملغي': truth['cancel']+=amt; continue
        truth['net']+=amt; truth['qty']+=q; truth['n']+=1
        if amt<0: truth['refund']+=amt
        else: truth['sales']+=amt
        for key,v in(('byB',b),('byM',d.strftime('%Y-%m')),('byP',p)): truth[key][v]=round(truth[key].get(v,0)+amt,2)
    d+=datetime.timedelta(days=2)
dupes=[rows[10],rows[40]]; rows=rows[:41]+[rows[40]]+rows[41:]; rows=rows[:11]+[rows[10]]+rows[11:]
# month sub total row + blank + grand
g=sum(1 for _ in rows)
truth['dupes']=[(x[0],x[6],x[7]) for x in dupes]
for k in('net','sales','refund','cancel'): truth[k]=round(truth[k],2)
out=[['مقهى الركن الهادئ (بيانات مختلقة)'],['تقرير المبيعات من 1/8/2026 إلى 30/11/2026'],[],['رقم الفاتورة','التاريخ','الفرع','الصنف','الكمية','سعر الوحدة','الإجمالي','الحالة']]
out+=rows[:60]+[[]]+rows[60:]+[['الإجمالي','','','','','',f"{truth['net']:,.2f}",'']]
with open('messy-sales.csv','w',encoding='utf-8-sig',newline='') as f: csv.writer(f).writerows(out)
json.dump(truth,open('messy-sales.truth.json','w'),ensure_ascii=False,indent=1); print(len(rows),json.dumps(truth,ensure_ascii=False))
