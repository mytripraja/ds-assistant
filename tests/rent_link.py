"""Chromium integration test using DS and the owner link with synthetic payment data."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import sys
owner=Path(sys.argv[1]).read_text()
owner=owner[owner.index('const target ='):owner.index('  return <section')]+'''return start
}
const useRef=()=>({}), useEffect=()=>{}, useState=()=>[null,()=>{}]
const auth={currentUser:{uid:'test'}}, getActivePropertyId=()=> 'test'
const listHouses=async()=>[{id:'test-house'}]
const listRentPaymentsForHouses=async()=>[
 {houseId:'test-house',amount:3800,status:'approved',month:'2026-11',tenant:'private'},
 {houseId:'excluded',amount:22000,status:'approved',month:'2026-11'}
]
document.querySelector('button').onclick=DsRentLink()
'''
owner=owner.replace('export default ','')
desk=Path('dist/desk.js').read_text()
ds="""const edgeHost=true,page='Rent',locked=false,$=s=>document.querySelector(s),esc=String,money=String,total=rows=>rows.reduce((s,r)=>s+r.amount,0),button=(s,fn)=>'<button onclick="'+fn+'">'+s+'</button>'
"""+desk+"""
document.body.innerHTML=liveRentCard()
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium')
 c=b.new_context()
 c.set_default_timeout(4500)
 c.route('https://rent.deepusiva.com/**',lambda r:r.fulfill(content_type='text/html',headers={'Cross-Origin-Opener-Policy':'same-origin-allow-popups'},body='<button>Connect</button><script>'+owner+'</script>'))
 c.route('https://assistant.deepusiva.com/**',lambda r:r.fulfill(content_type='text/html',body='<body><script>'+ds+'</script>'))
 tab=c.new_page()
 tab.on('dialog',lambda dlg:dlg.accept())
 tab.goto('https://rent.deepusiva.com/')
 with c.expect_page() as popup:tab.click('button')
 view=popup.value
 view.get_by_text('Start report').click()
 view.get_by_text('Approved 3800',exact=False).first.wait_for()
 assert view.evaluate('JSON.stringify(rentSession.rows)')=='[{"period":"2026-11","amount":3800,"status":"approved"}]'
 view.get_by_text('Stop report').click()
 assert view.evaluate('rentSession===null')
 print('Two-origin payment report, minimization and disconnect passed')
 b.close()
