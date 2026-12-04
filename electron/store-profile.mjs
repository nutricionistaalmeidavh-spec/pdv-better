import {normalizeStoreProfile} from '../shared/first-access.mjs';
import {normalizePixConfig} from '../shared/pix.mjs';
import {normalizeFeePresets} from '../shared/sale-fees.mjs';

// SQLite canônico, incluído no backup e compartilhado na LAN.
export function createStoreProfile(db){
  db.exec(`CREATE TABLE IF NOT EXISTS store_profile (
    id INTEGER PRIMARY KEY CHECK(id=1),
    name TEXT NOT NULL,
    document TEXT NOT NULL,
    address TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    pix_json TEXT,
    fees_json TEXT NOT NULL DEFAULT '[]'
  )`);
  if(!db.prepare('PRAGMA table_info(store_profile)').all().some(c=>c.name==='pix_json'))
    db.exec('ALTER TABLE store_profile ADD COLUMN pix_json TEXT');
  if(!db.prepare('PRAGMA table_info(store_profile)').all().some(c=>c.name==='fees_json'))
    db.exec("ALTER TABLE store_profile ADD COLUMN fees_json TEXT NOT NULL DEFAULT '[]'");
  function getStoreProfile(){
    const row=db.prepare('SELECT name,document,address,updated_at,pix_json,fees_json FROM store_profile WHERE id=1').get();
    if(!row)return {name:'',document:'',address:'',updated_at:null,pixConfig:null,feePresets:[]};
    const {pix_json,fees_json,...profile}=row;
    return {...profile,pixConfig:pix_json?JSON.parse(pix_json):null,feePresets:normalizeFeePresets(JSON.parse(fees_json))};
  }
  function saveStoreProfile(input){
    const profile=normalizeStoreProfile(input);
    const changePix=Object.prototype.hasOwnProperty.call(input,'pixConfig');
    const pix=changePix&&input.pixConfig!==null?JSON.stringify(normalizePixConfig(input.pixConfig)):null;
    const changeFees=Object.prototype.hasOwnProperty.call(input,'feePresets');
    const fees=changeFees?JSON.stringify(normalizeFeePresets(input.feePresets)):'[]';
    const compareFees=Object.prototype.hasOwnProperty.call(input,'expectedFeePresets');
    if(compareFees&&!changeFees)throw new Error('Atualização de taxas inválida.');
    const expectedFees=compareFees?JSON.stringify(normalizeFeePresets(input.expectedFeePresets)):'[]';
    const now=new Date().toISOString();
    const saved=db.prepare(`INSERT INTO store_profile(id,name,document,address,updated_at,pix_json,fees_json)
      VALUES(1,?,?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET name=excluded.name,document=excluded.document,
        address=excluded.address,updated_at=excluded.updated_at,
        pix_json=CASE WHEN ? THEN excluded.pix_json ELSE store_profile.pix_json END,
        fees_json=CASE WHEN ? THEN excluded.fees_json ELSE store_profile.fees_json END
      WHERE ?=0 OR store_profile.fees_json=?`)
      .run(profile.name,profile.document,profile.address,now,pix,fees,changePix?1:0,changeFees?1:0,compareFees?1:0,expectedFees);
    if(saved.changes!==1)throw new Error('O cadastro de taxas mudou em outro terminal. Atualize e tente novamente.');
    return getStoreProfile();
  }
  return {getStoreProfile,saveStoreProfile};
}
