'use strict';
// Approximate matches are suggestions only. They must never be submitted as a scan.
function inventoryStripes() {
  let previous,groups;
  function bands({width:w,height:h,data}) {
    const hits=[];
    const gray=(x,y)=>data[(y*w+x)*4+1];
    const step=Math.max(4,Math.round(Math.min(w,h)/150));
    for(let y=6;y<h-6;y+=step){
      let start=-1,last=-1,n=0,quality=0;
      for(let x=1;x<w;x++){
        const d=gray(x,y)-gray(x-1,y);
        if(Math.abs(d)>21) {
          const t=gray(x,y-4)-gray(x-1,y-4),b=gray(x,y+4)-gray(x-1,y+4);
          if(d*t>0 && d*b>0 && Math.abs(t)+Math.abs(b)>26) {
            if(start<0)start=x;
            last=x;n++;quality+=Math.min(Math.abs(d),90);
          }
        }
        if(start>=0 && (x-last>Math.max(6,Math.round((last-start)/40)) || x===w-1)){
          const width=last-start;
          if(width>=70 && n>=33 && n>=.21*width){
            hits.push({start,end:last,y,quality:Math.round(quality),n});
          }
          start=-1;n=0;quality=0;
        }
      }
    }
    return hits.sort((a,b)=>b.quality-a.quality);
  }
  function patterns(rows){
    if(previous===rows)return groups;
    previous=rows;groups=new Map();
    for(const code of new Set(rows.map(r=>r.serial||r.sku))){
      if(!/^[\x20-\x7e]{5,25}$/.test(code))continue;
      const obj={};
      try { JsBarcode(obj,code,{format:'CODE128',displayValue:false}); } catch {continue;}
      const bits=obj.encodings[0].data,n=bits.length;
      const k=n+':'+bits.slice(0,11);
      if(!groups.has(k))groups.set(k,[]);
      groups.get(k).push({code,pattern:Int8Array.from(bits,x=>x==='1'?1:-1)});
    }
    return groups;
  }
  function suggest(image,rows){
    if(!window.JsBarcode || !rows.length)return [];
    const regions=bands(image).slice(0,4);
    if(!regions.length)return [];
    const candidates=patterns(rows),best=new Map();
    for(const {start,end,y} of regions){
      const line=new Float32Array(image.width);
      for(let x=0;x<line.length;x++){
        let sum=0;
        for(let j=y-2;j<=y+2;j++)sum+=image.data[(j*image.width+x)*4+1];
        line[x]=1-sum/1275;
      }
      for(const group of candidates.values()){
        const sample=group[0].pattern,n=sample.length,module=(end-start)/n;
        if(module<.84 || module>4)continue;
        const trials=[];
        const dot=(profile,p)=>{
          let score=0;
          for(let i=0;i<n;i++)score+=profile[i]*p[i];
          return score;
        };
        const size=Math.max(1,module);
        // Align against start/stop symbols before comparing the inventory.
        for(let a=-1;a<=3;a+=.5)for(let b=-4;b<=1;b+=.5){
          const left=start+a*size,right=end+b*size;
          if(left<1 || right>=line.length-2)continue;
          for(let bend=-1; bend<=1.5;bend+=.5){
            let sum=0,squares=0,ends=0,total=0;
            const p=new Float32Array(n);
            for(let i=0;i<n;i++){
              const t=(i+.5)/n,z=left+(right-left)*t+4*bend*size*t*(1-t)-.5;
              const x=z|0,f=z-x,v=line[x]*(1-f)+line[x+1]*f;
              p[i]=v;sum+=v;squares+=v*v;
              if(i<11 || i>=n-13){ends+=v*sample[i];total+=sample[i];}
            }
            const avg=sum/n,sd=Math.sqrt(squares/n-avg*avg);
            if(sd<.07)continue;
            const sync=(ends-avg*total)/(sd*24);
            if(sync<.44)continue;
            trials.push({p,sync,avg,sd});
          }
        }
        for(const {p,avg,sd} of trials.sort((a,b)=>b.sync-a.sync).slice(0,24)){
          for(let i=0;i<n;i++)p[i]=(p[i]-avg)/(n*sd);
          for(const {pattern,code} of group){
            const score=dot(p,pattern);
            if(score>.6 && score>(best.get(code)||0))best.set(code,score);
          }
        }
      }
    }
    return Array.from(best,([raw,score])=>({raw,score})).sort((a,b)=>b.score-a.score).slice(0,3);
  }
  return {suggest};
}
