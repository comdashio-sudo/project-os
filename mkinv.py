import base64,os,re,uuid
from decimal import Decimal as D, ROUND_HALF_UP as U
q=lambda x:D(x).quantize(D('0.01'),U)
A=('مؤسسة سهم التجريبية','399912345600003');B=('شركة نورس التجريبية','311198765400003');BUY=('مقهى الركن الهادئ','399900011100003')
def tlv(*v): 
    b=b''
    for i,x in enumerate(v,1): e=x.encode(); b+=bytes([i,len(e)])+e
    return base64.b64encode(b).decode()
def inv(no,date,sup,lines,kind='388',sub='0100000',cur='SAR',disc=0,prepaid=0,ref=None,reason=None,buy=BUY,over={},rate_sar=None,sarfix=0,qr=None,exempt={},ns=False,buyer=True):
    L='';groups={}
    for i,l in enumerate(lines,1):
        n,qty,pr,cat,pc=l[:5];o=l[5] if len(l)>5 else {}
        base=D(str(o.get('base',1)));al=D(str(o.get('al',0)));amt=q(D(str(qty))*D(str(pr))/base-al)+D(str(o.get('err',0)))
        g=groups.setdefault((cat,str(pc)),D(0));groups[(cat,str(pc))]=g+amt;v=q(amt*D(str(pc))/100)
        acl=f'<cac:AllowanceCharge><cbc:ChargeIndicator>false</cbc:ChargeIndicator><cbc:AllowanceChargeReason>discount</cbc:AllowanceChargeReason><cbc:Amount currencyID="{cur}">{q(al)}</cbc:Amount></cac:AllowanceCharge>' if al else ''
        bq=f'<cbc:BaseQuantity unitCode="PCE">{base}</cbc:BaseQuantity>' if base!=1 else ''
        L+=f'<cac:InvoiceLine><cbc:ID>{i}</cbc:ID><cbc:InvoicedQuantity unitCode="PCE">{qty}</cbc:InvoicedQuantity><cbc:LineExtensionAmount currencyID="{cur}">{amt}</cbc:LineExtensionAmount>{acl}<cac:TaxTotal><cbc:TaxAmount currencyID="{cur}">{v}</cbc:TaxAmount><cbc:RoundingAmount currencyID="{cur}">{amt+v}</cbc:RoundingAmount></cac:TaxTotal><cac:Item><cbc:Name>{n}</cbc:Name><cac:ClassifiedTaxCategory><cbc:ID>{cat}</cbc:ID><cbc:Percent>{pc}</cbc:Percent><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:ClassifiedTaxCategory></cac:Item><cac:Price><cbc:PriceAmount currencyID="{cur}">{pr}</cbc:PriceAmount>{bq}</cac:Price></cac:InvoiceLine>'
    le=sum(groups.values());disc=D(str(disc));k0=list(groups)[0];groups[k0]-=disc;ex=le-disc;st='';vat=D(0)
    for (c,p),b in groups.items():
        t=q(b*D(p)/100);vat+=t;er=exempt.get(c);er=f'<cbc:TaxExemptionReasonCode>{er[0]}</cbc:TaxExemptionReasonCode><cbc:TaxExemptionReason>{er[1]}</cbc:TaxExemptionReason>' if er else ''
        tv=t+D(str(over.get('vat',0)));st+=f'<cac:TaxSubtotal><cbc:TaxableAmount currencyID="{cur}">{q(b)}</cbc:TaxableAmount><cbc:TaxAmount currencyID="{cur}">{tv if c=="S" else t}</cbc:TaxAmount><cac:TaxCategory><cbc:ID>{c}</cbc:ID><cbc:Percent>{p}</cbc:Percent>{er}<cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:TaxCategory></cac:TaxSubtotal>'
    vat+=D(str(over.get('vat',0)));inc=ex+vat+D(str(over.get('inc',0)));pre=q(D(str(prepaid)));pay=inc-pre+D(str(over.get('pay',0)))
    sar=q(vat*D(str(rate_sar)))+D(str(sarfix)) if rate_sar else vat
    dc=f'<cac:AllowanceCharge><cbc:ChargeIndicator>false</cbc:ChargeIndicator><cbc:AllowanceChargeReason>discount</cbc:AllowanceChargeReason><cbc:Amount currencyID="{cur}">{q(disc)}</cbc:Amount><cac:TaxCategory><cbc:ID>{k0[0]}</cbc:ID><cbc:Percent>{k0[1]}</cbc:Percent><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:TaxCategory></cac:AllowanceCharge>' if disc else ''
    Q=tlv(sup[0],sup[1],date+'T10:15:00',str((qr or inc)),str(vat))
    adr='<cac:PostalAddress><cbc:StreetName>King Road</cbc:StreetName><cbc:BuildingNumber>1234</cbc:BuildingNumber><cbc:CitySubdivisionName>Olaya</cbc:CitySubdivisionName><cbc:CityName>Riyadh</cbc:CityName><cbc:PostalZone>12345</cbc:PostalZone><cac:Country><cbc:IdentificationCode>SA</cbc:IdentificationCode></cac:Country></cac:PostalAddress>'
    pty=lambda p,crn:f'<cac:Party>{crn}{adr}<cac:PartyTaxScheme><cbc:CompanyID>{p[1]}</cbc:CompanyID><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme><cac:PartyLegalEntity><cbc:RegistrationName>{p[0]}</cbc:RegistrationName></cac:PartyLegalEntity></cac:Party>'
    x=f'''<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2" xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2" xmlns:ext="urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2"><cbc:ProfileID>reporting:1.0</cbc:ProfileID><cbc:ID>{no}</cbc:ID><cbc:UUID>{uuid.uuid5(uuid.NAMESPACE_DNS,no+sup[1]+str(inc))}</cbc:UUID><cbc:IssueDate>{date}</cbc:IssueDate><cbc:IssueTime>10:15:00</cbc:IssueTime><cbc:InvoiceTypeCode name="{sub}">{kind}</cbc:InvoiceTypeCode><cbc:DocumentCurrencyCode>{cur}</cbc:DocumentCurrencyCode><cbc:TaxCurrencyCode>SAR</cbc:TaxCurrencyCode>{f"<cac:BillingReference><cac:InvoiceDocumentReference><cbc:ID>{ref}</cbc:ID></cac:InvoiceDocumentReference></cac:BillingReference>" if ref else ""}<cac:AdditionalDocumentReference><cbc:ID>ICV</cbc:ID><cbc:UUID>{re.sub(r"[^0-9]","",no)}</cbc:UUID></cac:AdditionalDocumentReference><cac:AdditionalDocumentReference><cbc:ID>PIH</cbc:ID><cac:Attachment><cbc:EmbeddedDocumentBinaryObject mimeCode="text/plain">NWZlY2ViNjZmZmM4NmYzOGQ5NTI3ODZjNmQ2OTZjNzljMmRiYzIzOWRkNGU5MWI0NjcyOWQ3M2EyN2ZiNTdlOQ==</cbc:EmbeddedDocumentBinaryObject></cac:Attachment></cac:AdditionalDocumentReference><cac:AdditionalDocumentReference><cbc:ID>QR</cbc:ID><cac:Attachment><cbc:EmbeddedDocumentBinaryObject mimeCode="text/plain">{Q}</cbc:EmbeddedDocumentBinaryObject></cac:Attachment></cac:AdditionalDocumentReference><cac:Signature><cbc:ID>urn:oasis:names:specification:ubl:signature:Invoice</cbc:ID><cbc:SignatureMethod>urn:oasis:names:specification:ubl:dsig:enveloped:xades</cbc:SignatureMethod></cac:Signature><cac:AccountingSupplierParty>{pty(sup,'<cac:PartyIdentification><cbc:ID schemeID="CRN">1010000999</cbc:ID></cac:PartyIdentification>')}</cac:AccountingSupplierParty><cac:AccountingCustomerParty>{pty(buy,'') if buyer else ''}</cac:AccountingCustomerParty><cac:Delivery><cbc:ActualDeliveryDate>{date}</cbc:ActualDeliveryDate></cac:Delivery>{f'<cac:PaymentMeans><cbc:PaymentMeansCode>10</cbc:PaymentMeansCode><cbc:InstructionNote>{reason}</cbc:InstructionNote></cac:PaymentMeans>' if reason else ''}{dc}<cac:TaxTotal><cbc:TaxAmount currencyID="{cur}">{vat}</cbc:TaxAmount>{st}</cac:TaxTotal><cac:TaxTotal><cbc:TaxAmount currencyID="SAR">{sar}</cbc:TaxAmount></cac:TaxTotal><cac:LegalMonetaryTotal><cbc:LineExtensionAmount currencyID="{cur}">{le}</cbc:LineExtensionAmount><cbc:TaxExclusiveAmount currencyID="{cur}">{ex}</cbc:TaxExclusiveAmount><cbc:TaxInclusiveAmount currencyID="{cur}">{inc}</cbc:TaxInclusiveAmount><cbc:AllowanceTotalAmount currencyID="{cur}">{q(disc)}</cbc:AllowanceTotalAmount><cbc:PrepaidAmount currencyID="{cur}">{pre}</cbc:PrepaidAmount><cbc:PayableAmount currencyID="{cur}">{pay}</cbc:PayableAmount></cac:LegalMonetaryTotal>{L}</Invoice>'''
    if ns: x=x.replace('xmlns="urn','xmlns:ns2="urn').replace('<Invoice ','<ns2:Invoice ').replace('</Invoice>','</ns2:Invoice>').replace('cbc:','ns4:').replace('cac:','ns3:').replace('xmlns:ns4:','xmlns:ns4')
    if ns: x=x.replace('xmlns:cac=','xmlns:ns3=').replace('xmlns:cbc=','xmlns:ns4=')
    return x
c1=[('Beans',12,'86.5','S',15),('Cups 8oz',2000,'18.75','S',15,{'base':100}),('Milk',37,'6.35','S',15,{'al':'11.20'})];one=[('Beans',10,'86.5','S',15)]
F={'01-ok.xml':inv('S-501','2026-11-03',A,c1,disc=50),
'02-ok-mixed-zero.xml':inv('S-502','2026-11-04',A,[('Beans',3,'100','S',15),('Medicine',5,'40','Z',0)],exempt={'Z':('VATEX-SA-35','Medicines and medical equipment')}),
'03-BAD-vat-10-short.xml':inv('S-503','2026-11-05',A,c1,over={'vat':-10}),
'04-BAD-line-900.xml':inv('S-504','2026-11-06',A,[('Beans',10,'86.5','S',15,{'err':900}),('Lids',4,'20','S',15)]),
'05-BAD-prepaid-not-taken.xml':inv('S-505','2026-11-07',A,one,prepaid=400,over={'pay':400}),
'06-ok-prepaid.xml':inv('S-506','2026-11-08',A,one,prepaid=400),
'07-BAD-rate5.xml':inv('N-71','2026-11-09',B,[('Rent',1,'3000','S',5)]),
'08-BAD-vatno14.xml':inv('X-9','2026-11-09',('محل الواحة التجريبي','30009876540003'),one),
'09-DUP-of-01.xml':None,
'10-BAD-same-number-other-amount.xml':inv('S-506','2026-11-08',A,[('Beans',11,'86.5','S',15)]),
'11-ok-credit.xml':inv('SC-11','2026-11-12',A,[('Beans',2,'86.5','S',15)],kind='381',ref='S-501',reason='Returned goods'),
'12-BAD-credit-noref.xml':inv('SC-12','2026-11-13',A,[('Beans',1,'86.5','S',15)],kind='381'),
'13-ASK-october.xml':inv('S-480','2026-10-02',A,one),
'14-ok-usd.xml':inv('N-72','2026-11-15',B,[('Software',1,'200','S',15)],cur='USD',rate_sar='3.75'),
'15-BAD-usd-sar-vat.xml':inv('N-73','2026-11-16',B,[('Software',1,'200','S',15)],cur='USD',rate_sar='3.75',sarfix=-82.5),
'16-BAD-truncated.xml':None,
'17-ok-simplified.xml':inv('N-74','2026-11-17',B,one,sub='0200000',buyer=False),
'18-BAD-qr-total.xml':inv('N-75','2026-11-18',B,one,qr='1994.75'),
'19-ok-other-prefix.xml':inv('N-76','2026-11-19',B,one,ns=True),
'20-BAD-exempt-noreason.xml':inv('N-77','2026-11-20',B,[('Service',1,'900','E',0)]),
'22-ASK-other-buyer.xml':inv('N-78','2026-11-21',B,one,buy=('شركة أخرى التجريبية','300555511100003')),
'23-BAD-inclusive.xml':inv('N-79','2026-11-22',B,one,over={'inc':'45','pay':0})}
F['09-DUP-of-01.xml']=F['01-ok.xml'];F['16-BAD-truncated.xml']=F['06-ok-prepaid.xml'][:3000]
for k,v in F.items(): open('inv/'+k,'w',encoding='utf-8').write(v)
import xml.dom.minidom as m
for k in F:
    try: m.parse('inv/'+k)
    except Exception as e: print(k,e)
print(len(F))
