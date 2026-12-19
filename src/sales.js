const web = [14,21,19,32,28,21,37,22,32,24,43,35,48,57]
const shop = [13,8,15,12,17,14,18,11,14,10,19,14,24,23]
export function sales(days, channel) {
  return web.map((value,i)=>({
    date:i+1,
    amount:[value+shop[i],value,shop[i]][channel]*1000
  })).slice(-days)
}
export function csv(rows) {
  return ['День июня;Выручка',...rows.map(r=>r.date+';'+r.amount)].join('\r\n')
}
