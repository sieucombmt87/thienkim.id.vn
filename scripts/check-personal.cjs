const fs=require('node:fs'), vm=require('node:vm'),assert=require('node:assert/strict')
const props=new Map()
const ctx={PropertiesService:{getScriptProperties:()=>({
  getProperty:k=>props.get(k),setProperty:(k,v)=>props.set(k,v)
})}}
vm.runInNewContext(fs.readFileSync('apps-script/Code.gs','utf8'),ctx)
ctx.sessionUser_=token=>token==='first'?{username:'An',capabilities:{admin:true}}:token==='second'?{username:'Vy',capabilities:{admin:false}}:null
const send=(action,owner='An',token='first',skin)=>ctx.personalRequest_(action,{owner,token,skin})
assert.equal(send('skin_get').skin,'')
assert.equal(send('skin_set','An','first','holiday').ok,false)
assert.equal(send('skin_set','Vy','first','moc').ok,false)
assert.equal(send('skin_get','An','expired').ok,false)
assert.equal(send('skin_set','An','first','moc').ok,true)
assert.equal(send('skin_set','Vy','second','hoa').ok,true)
assert.equal(send('skin_get','Vy','second').skin,'hoa')
assert.equal(send('skin_get').skin,'moc')
for(const a of ['wall_add','wall_image','wall_list']){
 assert.equal(send(a).error,'Album Drive chưa bật.')
 assert.equal(send(a,'Vy','second').ok,false)
}
console.log('PASS: themes isolated by session, invalid choices rejected, Drive disabled')
