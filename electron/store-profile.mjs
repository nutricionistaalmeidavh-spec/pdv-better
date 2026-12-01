import {normalizeStoreProfile} from '../shared/first-access.mjs';
import {normalizePixConfig} from '../shared/pix.mjs';

// SQLite canônico, incluído no backup e compartilhado na LAN.
export function createStoreProfile(db){
  db.exec(`CREATE TABLE IF NOT EXISTS store_profile (
    id INTEGER PRIMARY KEY CHECK(id=1),
    name TEXT NOT NULL,
    document TEXT NOT NULL,
    address TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    pix_json TEXT
  )`);
  if(!db.prepare('PRAGMA table_info(store_profile)').all().some(c=>c.name==='pix_json'))
    db.exec('ALTER TABLE store_profile ADD COLUMN pix_json TEXT');
  function getStoreProfile(){
    const row=db.prepare('SELECT name,document,address,updated_at,pix_json FROM store_profile WHERE id=1').get();
    if(!row)return {name:'',document:'',address:'',updated_at:null,pixConfig:null};
    const {pix_json,...profile}=row;
    return {...profile,pixConfig:pix_json?JSON.parse(pix_json):null};
  }
  function saveStoreProfile(input){
    const profile=normalizeStoreProfile(input);
    const changePix=Object.prototype.hasOwnProperty.call(input,'pixConfig');
    const pix=changePix&&input.pixConfig!==null?JSON.stringify(normalizePixConfig(input.pixConfig)):null;
    const now=new Date().toISOString();
    db.prepare(`INSERT INTO store_profile(id,name,document,address,updated_at,pix_json)
      VALUES(1,?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET name=excluded.name,document=excluded.document,
        address=excluded.address,updated_at=excluded.updated_at,
        pix_json=CASE WHEN ? THEN excluded.pix_json ELSE store_profile.pix_json END`)
      .run(profile.name,profile.document,profile.address,now,pix,changePix?1:0);
    return getStoreProfile();
  }
  return {getStoreProfile,saveStoreProfile};
}
