import test from 'node:test';
import assert from 'node:assert/strict';
import {historicalYears,historicalEntry,historicalAchievement} from '../kpis/scopi-history.mjs';
test('history separates imported years from current series and keeps inactive indicators',()=>{
 const entry={pairs:[[10,0],[null,null]],annual:[100,20]};
 const record={active:false,years:{2027:[[70,80]]},scopiHistory:{2024:entry,2026:entry}};
 assert.deepEqual(historicalYears([record]),[2026,2024]);
 assert.equal(historicalEntry(record,2025),null);
 assert.equal(historicalAchievement(entry,0),0);
 assert.equal(historicalAchievement(entry,1),null);
 assert.equal(historicalAchievement(entry,null),20);
 assert.deepEqual(record.years,{2027:[[70,80]]});
});
test('flagged source targets do not generate misleading attainment',()=>{
 const entry={pairs:[[47110000362768.88,389219.23],[0,0]],annual:[47110005472668.88,7859844.81],warnings:[{month:0},{month:null}]};
 assert.equal(historicalAchievement(entry,0),null);
 assert.equal(historicalAchievement(entry,null),null);
 assert.equal(historicalAchievement(entry,1),null);
});
