"""Parse annual Scopi exports into reviewable history patches (never writes the database)."""
import argparse, hashlib, json, re
from pathlib import Path
from decimal import Decimal
import openpyxl
CODE_MAP={64:'64',93:'P2',77:'P3',96:'P4',104:'P5',107:'P6',108:'P7',121:'P8',134:'P9',101:'P10',94:'P11',95:'P12',102:'P13',105:'P14',132:'P15',135:'P16',127:'P17',128:'P18',129:'P19',130:'P20',106:'P21',92:'P22',97:'P23',109:'P24',98:'P25',99:'P26',100:'P27',122:'P28',123:'P29',124:'P30'}
def number(value):
    if value is None or str(value).strip() in ('','—','-'):return None
    if isinstance(value,(float,int)):return float(value)
    text=str(value).strip()
    if not re.fullmatch(r'-?(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d+)?',text):raise ValueError('Unrecognized number: '+text)
    return float(Decimal(text.replace('.','').replace(',','.')))
def parse(path):
    sheet=openpyxl.load_workbook(path,data_only=True).active
    rows=list(sheet.values);year=int(rows[2][28]);out=[]
    for i in range(3,len(rows),2):
        actual=rows[i];target=rows[i+1]
        if actual[15]!='Realizado' or target[15]!='Meta' or int(actual[14])!=year:raise ValueError('Unexpected Scopi row pair')
        code=int(actual[0]);indicator=CODE_MAP[code]
        pairs=[[number(target[c]),number(actual[c])] for c in range(16,28)]
        warnings=[]
        for c in range(16,29):
            for kind,row in [('meta',target),('realizado',actual)]:
                v=number(row[c])
                if actual[5]=='R$' and v is not None and abs(v)>1e10:warnings.append({'column':c+1,'month':c-16 if c<28 else None,'kind':kind,'raw':str(row[c]),'message':'Valor atípico no relatório de origem; validar no Scopi.'})
        entry={'pairs':pairs,'annual':[number(target[28]),number(actual[28])],'source':Path(path).name,'sha256':hashlib.sha256(Path(path).read_bytes()).hexdigest(),'sheet':sheet.title,'sourceRows':[i+1,i+2],'sourceCode':code,'sourceName':actual[1],'unit':actual[5] or '', 'objective':actual[3] or '', 'division':actual[4] or '', 'description':actual[2] or '', 'polarity':actual[11], 'rawAnnual':[target[28],actual[28]],'warnings':warnings}
        out.append({'id':indicator,'year':str(year),'entry':entry})
    return out
if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('files',nargs='+');ap.add_argument('--output',required=True);args=ap.parse_args()
    result=[item for file in args.files for item in parse(file)]
    keys=[(r['id'],r['year']) for r in result]
    if len(keys)!=len(set(keys)):raise ValueError('Duplicate indicator/year')
    Path(args.output).write_text(json.dumps(result,ensure_ascii=False))
    print(json.dumps({'years':{y:sum(r['year']==y for r in result) for y in sorted(set(r['year'] for r in result))},'warnings':sum(len(r['entry']['warnings']) for r in result)}))
