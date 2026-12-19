const transit=document.querySelector('#transit')
const scans=new Set()
function scan(step){
  const duplicate=scans.has(step)
  if(step) scans.add(step)
  else scans.clear()
  let current=0
  while(scans.has(current+1)) current++
  const state=['Ожидает приёма','Принято','В пути','Доставлено'][current]
  const note=duplicate?'Повтор проигнорирован':step>current?'Событие отложено':''
  transit.querySelector('output').textContent=[state,'В буфере: '+(scans.size-current),note].filter(Boolean).join('\n')
}
transit.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>scan((i+1)%4))
scan(0)

const dispatch=document.querySelector('#dispatch')
const controls=[...dispatch.querySelectorAll('button')]
let log=[]
function attempt(status){
  if(status) log.push(status)
  else log=[]
  const sent=status===204
  const failed=status===400||(!sent&&log.length===4)
  const state=sent?'Доставлено':failed?'Остановлено · нужна проверка':
    log.length?'Повтор через '+.5*2**(log.length-1)+' с':'В очереди'
  dispatch.querySelector('output').textContent=state+'\nПопытки: '+(log.join(' → ')||'0')
  controls.slice(0,3).forEach(b=>b.disabled=sent||failed)
  controls[3].textContent=failed?'Вернуть в очередь':'Сбросить'
}
controls.forEach((b,i)=>b.onclick=()=>attempt([503,204,400,0][i]))
attempt(0)
