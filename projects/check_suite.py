"""Integration checks against a running local suite. Uses a disposable database."""
import json, os, uuid, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor

def api(name,body=None,status=200,admin=False):
    headers={'Content-Type':'application/json'}
    if admin:
        headers['X-Admin']=os.environ.get('ADMIN_KEY','local-demo')
    request=urllib.request.Request('http://127.0.0.1:18100/api/'+name,
        json.dumps(body).encode() if body else None,headers)
    try:
        with urllib.request.urlopen(request,timeout=10) as r:
            assert r.status==status
            return json.load(r),r.headers.get('X-Cache')
    except urllib.error.HTTPError as error:
        assert error.code==status,(error.code,status)
        return None,None

api('desk',dict(title='Test',amount=1234))
data,cache=api('desk')
print('Cache',cache,flush=True)
deal=data['rows'][0]
edit=dict(id=deal['id'],version=deal['version'],stage=1)
api('desk',edit)
api('desk',edit,409)
assert api('desk')[0]['rows'][0]['stage']==1
print('CRM version conflict PASS',flush=True)
def stocks():
    return [p['stock'] for p in api('shop')[0]['products']]
before=stocks()
assert before[0]>0 and before[2]<100
api('shop',dict(action='restock',product=1,qty=1),403)
order=dict(action='order',id=str(uuid.uuid4()),items=[dict(id=1,qty=1),dict(id=3,qty=100)])
api('shop',order,409)
assert stocks()==before
order['items'].pop()
with ThreadPoolExecutor(5) as pool:
    list(pool.map(lambda _:api('shop',order),range(5)))
assert stocks()[0]==before[0]-1
order['items'][0]['qty']=2
api('shop',order,409)
api('shop',dict(action='restock',product=1,qty=1),admin=True)
assert stocks()==before
print('Shop rollback, repeated orders and authorization PASS',flush=True)

