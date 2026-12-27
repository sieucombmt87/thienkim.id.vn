function caiDatThienKim(){
 const file=DriveApp.getFileById(accountSheetId_());
 if(file.getOwner().getEmail()!==Session.getEffectiveUser().getEmail())throw Error('Sai tài khoản sở hữu bảng');
 const ss=SpreadsheetApp.openById(file.getId());
 if(!ss.getSheetByName('Users_Permissions')) throw Error('Sai bảng');
 const p=PropertiesService.getScriptProperties();
 if(!p.getProperty('TK_BACKUP_FOLDER'))p.setProperty('TK_BACKUP_FOLDER',DriveApp.createFolder('Thiên Kim • Bản sao riêng').getId());
 saoLuuThienKim();
 if(!ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()==='saoLuuThienKim'))
 ScriptApp.newTrigger('saoLuuThienKim').timeBased().everyDays(1).atHour(3).inTimezone('Asia/Ho_Chi_Minh').create();
 console.log('Đã kiểm tra chủ sở hữu, sao lưu và đặt lịch');
}
function saoLuuThienKim(){
 const p=PropertiesService.getScriptProperties(), folder=DriveApp.getFolderById(p.getProperty('TK_BACKUP_FOLDER'));
 if(folder.getSharingAccess()!==DriveApp.Access.PRIVATE||folder.getEditors().length||folder.getViewers().length)throw Error('Thư mục không riêng tư');
 const day=Utilities.formatDate(new Date(),'Asia/Ho_Chi_Minh','yyyy-MM-dd');
 for(const [type,id] of [['Account',accountSheetId_()],['Notes',p.getProperty('TK_NOTES_SHEET_ID')]]){
 const name=day+' '+type;
 if(id&&!folder.getFilesByName(name).hasNext())DriveApp.getFileById(id).makeCopy(name,folder);
 }
 const name=day+' policy.json';
 if(!folder.getFilesByName(name).hasNext())folder.createFile(name,JSON.stringify({catalog:toolCatalog_(p),usage:JSON.parse(p.getProperty('TK_TOOL_STATS')||'{}')}));
 p.setProperty('TK_LAST_BACKUP',day);
}
function dashboard_(props){
 const ss=SpreadsheetApp.openById(accountSheetId_()),[head,...rows]=ss.getSheetByName(USER_SHEET_NAME).getDataRange().getDisplayValues();
 const h=head.map(x=>x.trim().toLowerCase()),users=rows.filter(r=>r[h.indexOf('username')]?.trim());
 const log=ss.getSheetByName(AUDIT_SHEET_NAME),n=log?Math.max(0,log.getLastRow()-1):0;
 const events=n?log.getRange(Math.max(2,n-998),1,Math.min(1000,n),3).getValues():[];
 const ok=events.filter(r=>r[2]==='OK'&&new Date(r[0]).getTime()>Date.now()-86400000);
 return {total:users.length,active:users.filter(r=>isActiveAccount_(r[h.indexOf('status')])).length,unique:new Set(ok.map(r=>r[1])).size,backup:props.getProperty('TK_LAST_BACKUP')};
}
