'use strict';
// Issue one short-lived, IP-specific LAN certificate. Nothing is installed in a trust store.
const fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');
// A trusted certificate, if configured, belongs to the computer running the app.
function domainTLS(dir) {
  const folder=path.join(dir,'https');
  const nameFile=path.join(folder,'hostname.txt');
  if(!fs.existsSync(nameFile))return null;
  const hostname=fs.readFileSync(nameFile,'utf8').trim().toLowerCase();
  const valid=hostname.length<=253 && hostname.includes('.') && hostname.split('.').every(
    label=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label));
  if(!valid || require('node:net').isIP(hostname))throw Error('Kiểm tra tên miền trong https/hostname.txt.');
  const cert=fs.readFileSync(path.join(folder,'fullchain.pem'));
  const key=fs.readFileSync(path.join(folder,'privkey.pem'));
  const leaf=new crypto.X509Certificate(cert);
  if(!leaf.checkHost(hostname,{subject:'never'}) || !leaf.checkPrivateKey(crypto.createPrivateKey(key)) ||
     leaf.ca || Date.parse(leaf.validFrom)>Date.now() || Date.parse(leaf.validTo)<=Date.now()){
    throw Error('Chứng chỉ HTTPS không khớp tên miền, khóa riêng hoặc thời hạn.');
  }
  return {hostname,cert,key,expires:leaf.validTo};
}
function lanTLS(dir,address) {
  if(require('node:net').isIPv4(address)===false) throw Error('Cần địa chỉ IPv4 của máy chủ.');
  const folder=path.join(dir,'tls-'+address);
  fs.mkdirSync(folder,{recursive:true,mode:0o700});
  const keyFile=path.join(folder,'server-key.pem'), leaf=path.join(folder,'server.pem');
  const caFile=path.join(folder,'ThienKim-KiemKe.cer');
  function read(){
    const cert=fs.readFileSync(leaf), key=fs.readFileSync(keyFile);
    const ca=new crypto.X509Certificate(fs.readFileSync(caFile));
    const server=new crypto.X509Certificate(cert);
    if(!ca.ca || !server.checkIP(address) || !server.verify(ca.publicKey) ||
       !server.checkPrivateKey(crypto.createPrivateKey(key)) ||
       Date.parse(server.validTo)<Date.now()+6*3600000) throw Error('Cần cấp lại chứng chỉ.');
    return {cert,key,ca:ca.raw,fingerprint:ca.fingerprint256,expires:server.validTo};
  }
  try{return read();}catch{}
  const gitSSL=path.join(process.env.ProgramFiles||'C:\\Program Files','Git','usr','bin','openssl.exe');
  const bin=fs.existsSync(gitSSL)?gitSSL:'openssl';
  const pass=crypto.randomBytes(36).toString('hex');
  const staging=fs.mkdtempSync(path.join(folder,'issue-'));
  const issue=(...args)=>execFileSync(bin,args,{cwd:staging,windowsHide:true,input:pass+'\n',stdio:['pipe','pipe','pipe']});
  const write=(name,value)=>fs.writeFileSync(path.join(staging,name),value,{mode:0o600});
  try {
    // The issuer key is encrypted with a one-time password, used once and discarded.
    const privateKey=()=>crypto.generateKeyPairSync('rsa',{modulusLength:2048}).privateKey;
    write('issuer.key',privateKey().export({format:'pem',type:'pkcs8',cipher:'aes-256-cbc',passphrase:pass}));
    write('leaf.key',privateKey().export({format:'pem',type:'pkcs8'}));
    const days='7', unique=crypto.randomBytes(3).toString('hex');
    issue('req','-new','-x509','-key','issuer.key','-passin','stdin','-sha256','-days',days,
      '-subj','/CN=Thien Kim Kiem Ke '+address+' '+unique,'-out','issuer.pem',
      '-addext','basicConstraints=critical,CA:TRUE,pathlen:0',
      '-addext','keyUsage=critical,keyCertSign,cRLSign',
      '-addext','nameConstraints=critical,permitted;IP:'+address+'/255.255.255.255,excluded;DNS:.,excluded;IP:0:0:0:0:0:0:0:0/0:0:0:0:0:0:0:0');
    issue('req','-new','-key','leaf.key','-subj','/CN='+address,'-out','leaf.csr');
    write('extensions.cnf','basicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\nsubjectAltName=IP:'+address+'\n');
    const cert=issue('x509','-req','-in','leaf.csr','-passin','stdin','-CA','issuer.pem','-CAkey','issuer.key',
      '-set_serial','0x'+crypto.randomBytes(16).toString('hex'),'-days',days,'-sha256','-extfile','extensions.cnf');
    write('leaf.pem',cert);
    issue('verify','-purpose','sslserver','-verify_ip',address,'-CAfile','issuer.pem','leaf.pem');
    fs.writeFileSync(keyFile,fs.readFileSync(path.join(staging,'leaf.key')),{mode:0o600});
    fs.writeFileSync(leaf,cert);
    fs.writeFileSync(caFile,new crypto.X509Certificate(fs.readFileSync(path.join(staging,'issuer.pem'))).raw);
    return read();
  } finally {
    for(const name of ['issuer.key','leaf.key','issuer.pem','leaf.csr','extensions.cnf','leaf.pem']){
      const file=path.join(staging,name);
      if(fs.existsSync(file))fs.unlinkSync(file);
    }
    fs.rmdirSync(staging);
  }
}
module.exports=lanTLS;
module.exports.domainTLS=domainTLS;
