"""Conservative extraction of the supplied workbook; never rewrites it.
Usage: python scripts/extract_workbook.py /path/to/workbook.xlsx
Only the explicitly mapped 2026 monthly ledgers are accepted. All other sheets
remain in the original workbook. Ambiguous dates are quarantined, never fixed.
"""
from pathlib import Path
from datetime import datetime
from collections import Counter
import hashlib, json, sys
from openpyxl import load_workbook

ROOT = Path(__file__).resolve().parents[1]
SHEETS = {'OUTUBRO 102026':10, 'NOVEMBRO 112026':11, ' DEZEMBRO 122026':12}
NAMES = ['Caixa n\u00ba 1','Caixa n\u00ba 1B','Caixa n\u00ba 02',
         'Caixa n\u00ba 02 refor\u00e7ada','Caixa n\u00ba 03',
         'Pl\u00e1stico bolha','Bobina de stretch','Fita CCR','M\u00e1q. de bolhas']

def extract(path: Path):
    book = load_workbook(path, data_only=True)
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    # Preserve existing catalog; do not read the cost worksheet.
    products = json.loads((ROOT/'data'/'seed.json').read_text(encoding='utf-8'))['products']
    rows, issues, summaries = [], [], []
    for title, month in SHEETS.items():
        sheet=book[title]; accepted=0; excluded=0; dates=[]
        for r in range(6,37):
            d=sheet.cell(r,1).value
            # Only dated detail rows, never TOTAL/SALDO/formula carry-forwards.
            if not isinstance(d,datetime):
                continue
            valid=(d.year==2026 and d.month==month)
            if not valid:
                issues.append({'sheet':title,'cell':f'A{r}','kind':'data_divergente',
                    'value':d.date().isoformat(),'expected':f'2026-{month:02}',
                    'message':'Data diferente do m\u00eas esperado; linha n\u00e3o importada.'})
            for i,c in enumerate(range(2,35,4)):
                for offset,kind in [(0,'entrada'),(1,'saida')]:
                    cell=sheet.cell(r,c+offset); value=cell.value
                    if value in (None,'',0,0.0): continue
                    if not isinstance(value,(int,float)) or value < 0:
                        issues.append({'sheet':title,'cell':cell.coordinate,
                            'kind':'valor_invalido','value':str(value),
                            'message':'Quantidade n\u00e3o num\u00e9rica ou negativa; c\u00e9lula n\u00e3o importada.'})
                        excluded+=1; continue
                    if not valid:
                        excluded+=1; continue
                    rows.append({'id':hashlib.sha256(f'{digest}|{title}|{cell.coordinate}'.encode()).hexdigest()[:32],
                        'date':d.date().isoformat(),'product_id':products[i]['id'],
                        'kind':kind,'quantity':float(value),'price':products[i]['price'],
                        'sector':'N\u00e3o informado','responsible':'Planilha',
                        'sheet':title,'cell':cell.coordinate,'source':'historico'})
                    accepted+=1; dates.append(d.date().isoformat())
        summaries.append({'sheet':title,'month':f'2026-{month:02}',
            'accepted':accepted,'excluded':excluded,
            'status':'revisar' if excluded or any(x['sheet']==title for x in issues) else 'importado',
            'last_movement':max(dates) if dates else None})
    rows.sort(key=lambda r:(r['date'],r['id']))
    report={'filename':path.name,'sha256':digest,'sheets_total':len(book.sheetnames),
            'mapped_sheets':summaries,'imported_records':len(rows),
            'excluded_records':sum(s['excluded'] for s in summaries),
            'issue_count':len(issues),'issues':issues,
            'not_imported_sheets':[s for s in book.sheetnames if s not in SHEETS],
            'notes':[
             'Hist\u00f3rico de 2026 separado da opera\u00e7\u00e3o atual; n\u00e3o estabelece estoque inicial.',
             'Saldos calculados, totais, abas antigas e c\u00f3pias n\u00e3o foram somados como movimenta\u00e7\u00f5es.',
             'Valores importados s\u00e3o os valores armazenados no arquivo; f\u00f3rmulas n\u00e3o foram recalculadas.',
             'Preços de referência preservados do cadastro original; nenhuma aba de custos foi consultada.',
             'Fatores *25, *15 e *72 s\u00e3o informativos. N\u00e3o houve multiplica\u00e7\u00e3o autom\u00e1tica.',
             'Unidades dos materiais que n\u00e3o s\u00e3o caixas precisam ser confirmadas no cadastro.',
             'N\u00e3o foi inferido reuso a partir do t\u00edtulo da planilha; faltam registros expl\u00edcitos nas abas mapeadas.'
            ]}
    seed={'products':products,'history':rows,'report':report,
          'default_month':max(r['date'][:7] for r in rows)}
    (ROOT/'data'/'seed.json').write_text(json.dumps(seed,ensure_ascii=False,indent=2),encoding='utf-8')
    (ROOT/'docs'/'auditoria-importacao.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    print(json.dumps({'records':len(rows),'issues':len(issues),'excluded':report['excluded_records'],'sheets':summaries},ensure_ascii=False,indent=2))

if __name__=='__main__':
    extract(Path(sys.argv[1]))
