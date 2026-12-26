import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
export function newDB(){
 const db=new DatabaseSync(':memory:');
 db.exec(readFileSync(new URL('./0000_search_budget.sql',import.meta.url),'utf8'));
 return {prepare(sql){
  let args=[];
  const stmt=db.prepare(sql);
  return {bind(...values){args=values;return this},first:()=>stmt.get(...args),run:()=>stmt.run(...args)};
 },batch(stmts){return stmts.map(stmt=>stmt.run())}};
}
