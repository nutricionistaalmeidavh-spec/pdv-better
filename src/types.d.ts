interface SaleFeePreset {id:string;name:string;rateBps:number;fixedCents:number;}
interface PdvBridge {
  list(kind: string, search?: string): Promise<Record<string, any>[]>;
  list(kind: string, search: string, options: {page:number; pageSize:number; includeImages?:boolean; categoryId?:string|null}):
    Promise<{rows:Record<string,any>[];total:number;page:number;pageSize:number}>;
  list(kind: string, search: string, options: {slim:true}):Promise<Record<string,any>[]>;
  save(kind: string, record: Record<string, any>): Promise<Record<string, any>>;
  archive(kind: string, id: string): Promise<{id:string; archived:boolean}>;
  catalogCsvPreview(input:{csv:string}):Promise<{count:number;rows:any[]}>;
  catalogCsvImport(input:{csv:string}):Promise<{imported:number}>;
  catalogXlsxConvert(bytes:Uint8Array):Promise<string>;
  catalogExport(format:'pdf'|'csv'|'xlsx'):Promise<{cancelled:boolean;format?:string;count?:number}>;
  overview(): Promise<Record<string, any>>;
  storeProfileGet():Promise<{name:string;document:string;address:string;updated_at:string|null;pixConfig?:{type:string;key:string;name:string;city:string}|null;feePresets?:SaleFeePreset[]}>;
  storeProfileSet(input:{name:string;document:string;address:string;pixConfig?:{type:string;key:string;name:string;city:string}|null;feePresets?:SaleFeePreset[];expectedFeePresets?:SaleFeePreset[]}):Promise<{name:string;document:string;address:string;updated_at:string;pixConfig?:{type:string;key:string;name:string;city:string}|null;feePresets?:SaleFeePreset[]}>;
  sessionCurrent(): Promise<any>;
  sessionOpen(input: any): Promise<any>;
  sessionClose(input: any): Promise<any>;
  cashMove(input: any): Promise<any>;
  checkout(input: any): Promise<any>;
  quoteSale(input: any): Promise<any>;
  salesList(): Promise<any[]>;
  salesList(options:{page:number;pageSize:number}):Promise<{rows:any[];total:number;page:number;pageSize:number}>;
  saleGet(id: string): Promise<any>;
  salesCancel(id: string): Promise<any>;
  stockMove(input: any): Promise<any>;
  stockHistory(id?: string): Promise<any[]>;
  stockHistory(id:string|undefined,options:{page:number;pageSize:number}):
    Promise<{rows:any[];total:number;page:number;pageSize:number}>;
  batchReceive(input: any): Promise<any>;
  batchesList(productId?: string): Promise<any[]>;
  promotionSet(input: any): Promise<any>;
  promotionsList(productId?: string): Promise<any[]>;
  bundleSet(input:any):Promise<any>;
  bundleList():Promise<any[]>;
  bundleArchive(id:string):Promise<any>;
  purchaseCreate(input:any):Promise<any>;
  purchaseReceive(id:string):Promise<any>;
  purchaseList():Promise<any[]>;
  purchaseList(options:{page:number;pageSize:number}):
    Promise<{rows:any[];total:number;page:number;pageSize:number}>;
  financeSchedule(input:any):Promise<any>;
  financeOverview(input?:any):Promise<any>;
  financeExport(input:{format:'csv'|'xlsx'|'pdf';filters?:any}):Promise<any>;
  financeCreate(input: any): Promise<any>;
  financeList(): Promise<any[]>;
  financeList(options:{page:number;pageSize:number}):
    Promise<{rows:any[];total:number;page:number;pageSize:number}>;
  financeSettle(input: any): Promise<any>;
  report(): Promise<any>;
  reportItems(filters?:any): Promise<any>;
  reportCompare(input:{from:string;to:string;comparisonFrom:string;comparisonTo:string}): Promise<any>;
  reportItemsExport(input:{format:'csv'|'pdf'|'xlsx';filters?:any}):Promise<{cancelled:boolean;format?:string}>;
  authStatus(): Promise<{setupRequired:boolean;operators:Array<{id:string;name:string;role:string}>}>;
  authBootstrap(input:{name:string;password:string}): Promise<{id:string;name:string;role:string}>;
  authLogin(input:{operatorId:string;password:string}): Promise<{id:string;name:string;role:string}>;
  authLogout(): Promise<any>;
  authSetPassword(input:{operatorId:string;password:string}): Promise<any>;
  authRecoverLocal(input:{operatorId:string;password:string;repeatPassword:string;confirmation:string}):Promise<{recovered:boolean;operatorId:string;backupFile:string}>;
  sessionsList(): Promise<any[]>;
  lanStatus(): Promise<any>;
  lanHost(input: {port?:number}): Promise<any>;
  lanJoin(input: {address:string;secret:string}): Promise<any>;
  lanLocal(): Promise<any>;
  deviceGet(): Promise<any>;
  deviceSet(input: any): Promise<any>;
  devicePrinters(): Promise<Array<{name:string;displayName:string;isDefault:boolean}>>;
  devicePrint(input: any): Promise<any>;
  printQueueList(): Promise<any[]>;
  printQueueRetry(id:string): Promise<any>;
  printQueuePurge(): Promise<{removed:number}>;
  drawerOpen(): Promise<any>;
  announcements: {
    state(): Promise<any>;
    read(ids:string[]): Promise<any>;
    popupShown(id:string): Promise<boolean>;
    dismiss(id:string): Promise<any>;
    interest(id:string): Promise<any>;
    setOffers(enabled:boolean): Promise<any>;
  };
  updateStatus(): Promise<{enabled:boolean;currentVersion:string;phase:string;version:string|null;progress:number;error:string|null;canInstall?:boolean}>;
  updateCheck(): Promise<any>;
  updateInstall(): Promise<any>;
  onUpdateStatus(callback:(status:{enabled:boolean;currentVersion:string;phase:string;version:string|null;progress:number;error:string|null})=>void):()=>void;
  scaleRead(): Promise<number>;
  scaleProfile(): Promise<{scaleLabelMode:string}>;
  scalePorts(): Promise<Array<{path:string;manufacturer:string;vendorId:string;productId:string}>>;
  scaleExport(brand:'toledo'|'urano'): Promise<{cancelled:boolean;fileName?:string;count?:number;skipped?:number}>;
  backupCreate(): Promise<any>;
  backupRestore(): Promise<any>;

  reportExport(format:'csv'|'pdf'|'xlsx'): Promise<{cancelled:boolean;format?:string}>;

}
interface Window { pdv?: PdvBridge }
