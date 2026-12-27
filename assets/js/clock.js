function updateClock(){
  const now = new Date();
  document.getElementById('localClock').textContent = now.toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit'});
  document.getElementById('localDate').textContent = now.toLocaleDateString('vi-VN',{weekday:'short',day:'2-digit',month:'2-digit'});
  setTimeout(updateClock, 60000 - now.getTime()%60000);
}
updateClock();
