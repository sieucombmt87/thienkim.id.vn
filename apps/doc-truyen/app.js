(() => {
  const [name, text, readBtn, rtitle, rtext, saveBtn, clearBtn] = "name text readBtn rtitle rtext saveBtn clearBtn".split(" ").map(id => document.getElementById(id));
  readBtn.onclick=()=>{rtitle.textContent=name.value||'Truyện';rtext.textContent=text.value||'Chưa có nội dung';document.body.classList.toggle('reading')};
  saveBtn.onclick=()=>{localStorage.tk_story=JSON.stringify({n:name.value,t:text.value});alert('Đã lưu')};
  clearBtn.onclick=()=>{name.value='';text.value=''};
  try{let s=JSON.parse(localStorage.tk_story||'{}');name.value=s.n||'';text.value=s.t||''}catch(e){}
})();
