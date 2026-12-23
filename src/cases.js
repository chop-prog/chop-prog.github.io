import race from '../assets/race.json'
import report from '../assets/report.json'
async function load(file) {
  return file === 'race' ? race : report
}
const matrix=document.querySelector('#matrix')
const caption=document.querySelector('#response')
const play=document.querySelector('#play')
play.disabled=true
load('race').then(codes=>{
  const cells=codes.map((code,i)=>{
    const cell=document.createElement('button')
    const label='№'+(i+1)+' · '+code+(code===201?' Created':' Conflict')
    cell.setAttribute('aria-label',label)
    cell.textContent=String(i+1).padStart(2,'0')
    cell.className=code===201?'win':''
    cell.onclick=cell.onfocus=cell.onmouseenter=()=>caption.textContent=label
    return cell
  })
  matrix.replaceChildren(...cells)
  const summary=()=>caption.textContent='Запись · 1 из 32 принят'
  summary()
  play.disabled=false
  play.onclick=()=>{
    play.disabled=true
    cells.forEach(cell=>cell.classList.add('pending'))
    cells.forEach((cell,i)=>setTimeout(()=>{
      cell.classList.remove('pending')
      caption.textContent=cell.getAttribute('aria-label')
      if(i===cells.length-1){play.disabled=false;summary()}
    },matchMedia('(prefers-reduced-motion: reduce)').matches?0:i*55))
  }
}).catch(()=>caption.textContent='Не удалось загрузить запись')

const filter=document.querySelector('#filter')
const labels={ok:'Совпало',duplicate:'Дубль',mismatch:'Недоплата',missing:'Нет оплаты',orphan:'Нет заказа'}
load('report').then(rows=>{
  const body=document.querySelector('.report tbody')
  for(const row of rows){
    const tr=body.insertRow()
    tr.className=row.status
    const delta=(row.delta/100).toLocaleString('ru-RU')+' ₽'
    for(const text of [row.order_id,delta,labels[row.status]]) tr.insertCell().textContent=text
  }
  filter.onclick=()=>{
    const active=body.classList.toggle('filtered')
    filter.setAttribute('aria-pressed',String(active))
    filter.textContent=active?'Все заказы':'Только проблемы'
  }
}).catch(()=>filter.textContent='Отчёт недоступен')

