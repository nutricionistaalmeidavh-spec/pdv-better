// Migração aditiva: vendas antigas têm taxas zero, sem alterar histórico ou valores.
export function migratePhase13(db){
 const version=db.prepare('PRAGMA user_version').get().user_version;
 if(version>=13)return;
 if(version!==12)throw new Error('Migração de taxas requer SQLite v12.');
 db.exec('BEGIN IMMEDIATE');
 try{
  const cols=new Set(db.prepare('PRAGMA table_info(sales)').all().map(x=>x.name));
  if(!cols.has('fee_total_cents'))db.exec('ALTER TABLE sales ADD COLUMN fee_total_cents INTEGER NOT NULL DEFAULT 0 CHECK(fee_total_cents>=0)');
  if(!cols.has('fee_passed_cents'))db.exec('ALTER TABLE sales ADD COLUMN fee_passed_cents INTEGER NOT NULL DEFAULT 0 CHECK(fee_passed_cents>=0 AND fee_passed_cents<=fee_total_cents)');
  if(!cols.has('fees_json'))db.exec("ALTER TABLE sales ADD COLUMN fees_json TEXT NOT NULL DEFAULT '[]'");
  db.exec('PRAGMA user_version=13');
  db.exec('COMMIT');
 }catch(error){try{db.exec('ROLLBACK');}catch{}throw error;}
}
