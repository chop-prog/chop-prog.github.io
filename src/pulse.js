import {sales,csv} from './sales.js'
const panel=document.querySelector('#pulse')
const select=panel.querySelector('select')
const buttons=panel.querySelectorAll('button')
const chart=panel.querySelector('#chart')
const money=n=>n.toLocaleString('ru-RU')+' ₽'
let days=7
function render(){
  const rows=sales(days,select.selectedIndex)
  panel.querySelector('output').textContent=money(rows.reduce((sum,r)=>sum+r.amount,0))
  panel.querySelector('#csv').href='data:text/csv;charset=utf-8,'+encodeURIComponent('\uFEFF'+csv(rows))
  const max=Math.max(...rows.map(r=>r.amount))
  chart.replaceChildren(...rows.map(({date,amount})=>{
    const bar=document.createElement('button')
    bar.style.setProperty('--height',amount/max*100+'%')
    bar.textContent=date
    const label=date+' июн. · '+money(amount)
    bar.setAttribute('aria-label',label)
    bar.onclick=bar.onfocus=bar.onmouseenter=()=>{
      chart.querySelector('.active')?.classList.remove('active')
      bar.classList.add('active')
      panel.querySelector('#detail').textContent=label
    }
    return bar
  }))
  chart.lastChild.click()
}
buttons.forEach((button,i)=>button.onclick=()=>{
  days=i?14:7
  buttons.forEach(b=>b.setAttribute('aria-pressed',String(b===button)))
  render()
})
select.onchange=render
render()
