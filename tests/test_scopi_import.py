import importlib.util, unittest, tempfile
from pathlib import Path
import openpyxl
spec=importlib.util.spec_from_file_location('scopi',Path(__file__).parents[1]/'scripts/import_scopi_history.py')
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
class ScopiImportTest(unittest.TestCase):
 def test_numbers(self):
  self.assertIsNone(m.number(None));self.assertIsNone(m.number(''))
  self.assertEqual(m.number('0,00'),0);self.assertEqual(m.number('1.234,56'),1234.56)
  with self.assertRaises(ValueError):m.number('1,2,3')
 def test_source_pair_and_annual_are_preserved(self):
  w=openpyxl.Workbook();s=w.active;s.cell(3,29,2025)
  for row,kind in [(4,'Realizado'),(5,'Meta')]:s.cell(row,16,kind)
  for col,value in {1:64,2:'Receita',6:'R$',15:2025,17:'0,00',29:'7,00'}.items():s.cell(4,col,value)
  s.cell(5,17,'10,00');s.cell(5,29,'100,00')
  with tempfile.TemporaryDirectory() as d:
   p=Path(d)/'source.xlsx';w.save(p);r=m.parse(p)[0]
   self.assertEqual(r['id'],'64');self.assertEqual(r['year'],'2025')
   self.assertEqual(r['entry']['pairs'][0],[10,0]);self.assertEqual(r['entry']['pairs'][1],[None,None])
   self.assertEqual(r['entry']['annual'],[100,7]);self.assertEqual(r['entry']['sourceRows'],[4,5])
if __name__=='__main__':unittest.main()
