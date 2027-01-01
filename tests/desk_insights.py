"""Exercise Chat and transcribed Talk with the built Pages assets and a test vault."""
from datetime import datetime, timezone
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    t = browser.new_page(viewport=dict(width=390, height=844), service_workers='block', timezone_id='Asia/Kolkata')
    t.set_default_timeout(12000)
    t.clock.set_fixed_time(datetime(2027, 1, 12, 6, 0, tzinfo=timezone.utc))
    errors, model_calls = [], []
    t.on('pageerror', lambda error: errors.append(str(error)))

    def serve(route):
        path = urlsplit(route.request.url).path
        if path in ['/api/chat', '/api/speech']:
            model_calls.append(path)
        if path.startswith('/api/'):
            return route.fulfill(json={'sync': True, 'ai': True})
        route.fulfill(path='.pages/' + (path.strip('/') or 'index.html'))

    t.route('**/*', serve)
    t.goto('https://assistant.deepusiva.com/#chat')
    for field in t.locator('#unlock input').all():
        field.fill('test-only-12345678')
    t.locator('#unlock button').click()
    t.locator('#chatInput').wait_for()
    t.wait_for_function("googleOK")

    def ask(text, talk=False):
        t.fill('#chatInput', text)
        if talk:
            t.evaluate("submitSpoken(document.querySelector('#chatInput').value)")
        else:
            t.press('#chatInput', 'Enter')
        result = t.evaluate('turns.at(-1)')
        assert result.get('insight') and 'action' not in result, result
        return result['content']

    assert 'none saved' in ask('Which customers need a follow-up?')
    assert 'no expenses' in ask('How much did I spend this month?')
    t.evaluate("""() => {
      const contact=crypto.randomUUID()
      const saved=[
       {kind:'BusinessContact',id:contact,title:'Acme',phone:'private-phone',contact:'private-email'},
       {kind:'CRM',module:'activities',stage:'In progress',title:'Send quote',related:contact,due:'2027-01-11'},
       {kind:'CRM',module:'activities',stage:'Completed',title:'Old call',due:day},
       {kind:'CRM',module:'activities',stage:'Open',title:'Check delivery'},
       {kind:'CRM',module:'leads',stage:'New',title:'Arun'},
       {kind:'CRM',module:'deals',stage:'Proposal',title:'Roof panels',due:day},
       {kind:'CRM',module:'deals',stage:'Won',title:'Closed sale',due:day},
       {kind:'Task',title:'Follow up with Meera',date:'2027-01-13',time:'17:00'},
       {kind:'Task',title:'Visit Karnataka Bank',date:day,time:'15:00'},
       {kind:'Routine',title:'Daily check',cycle:'Daily',date:'2026-10-01',time:'09:00'},
       {kind:'Domain',title:'soon.test',date:'2027-02-11'},
       {kind:'Domain',title:'later.test',date:'2027-02-12'},
       {kind:'Task',section:'Domains',title:'uncertain.test',workMonth:'2027-02',date:'2027-02-01'},
       {kind:'Task',section:'Domains',title:'exact.test',workMonth:'2027-01',exactDate:'2027-01-31',date:'2027-01-11'},
       {kind:'Task',section:'Domains',title:'done.test',date:day,done:true},
       {kind:'Expense',title:'Fuel',amount:'1200.25',date:day},
       {kind:'Expense',title:'Coffee',amount:10.5,date:'2027-01-01'},
       {kind:'Expense',title:'Future',amount:20,date:'2027-01-30'},
       {kind:'Expense',title:'Previous',amount:800,date:'2026-12-31'}
      ]
      data.push(...saved.map(x=>({id:crypto.randomUUID(),date:day,...x})))
      window.before=JSON.stringify(data)
    }""")
    today = ask('What do I need to do today?', True)
    assert 'Visit Karnataka Bank' in today and '09:00 · Daily check' in today
    assert 'Overdue 2026-10-01' not in today
    tomorrow = ask('What about tomorrow?', True)
    assert 'Meera' in tomorrow and 'Karnataka Bank' not in tomorrow
    assert '₹1,210.75' in ask('How much did I spend this month?')
    assert '₹800' in ask('What about last month?')
    renewals = ask('Which domains are expiring soon?')
    assert 'soon.test' in renewals and 'later.test' not in renewals and 'done.test' not in renewals
    assert 'exact date unknown · uncertain.test' in renewals and 'January 31, 2027 · exact.test' in renewals
    assert 'February 1, 2027' not in renewals
    follow = ask('Hey DS, which customers need a follow-up?', True)
    assert 'Acme · Send quote' in follow and 'Meera' in follow and 'Check delivery' in follow
    assert 'Old call' not in follow and 'private-' not in follow
    overdue = ask('Only overdue')
    assert 'Acme' in overdue and 'Meera' not in overdue
    assert 'Meera' in ask('What about tomorrow?')
    t.get_by_label('More chat tools').click()
    t.get_by_text('Business check', exact=True).click()
    digest = t.evaluate('turns.at(-1).content')
    assert all(x in digest for x in ['Acme', 'Roof panels', 'Arun', 'Karnataka Bank', 'soon.test'])
    assert 'Closed sale' not in digest and 'Old call' not in digest
    assert t.evaluate('document.documentElement.scrollWidth<=innerWidth')
    t.locator('.insightTools').get_by_text('Follow-ups', exact=True).click()
    assert t.evaluate("turns.at(-1).insight==='follow'")
    t.locator('.insightTools').get_by_text('Overdue only').click()
    assert 'Overdue follow-ups (1)' in t.evaluate('turns.at(-1).content')
    assert t.evaluate("JSON.stringify(data)===window.before")
    assert t.evaluate("!deskInsight('Add a task to check my business tomorrow') && !deskInsight('What are the tasks you can handle?')")
    def spoken(text):
        t.fill('#chatInput', text)
        t.evaluate("submitSpoken(document.querySelector('#chatInput').value)")
        return t.evaluate('turns.at(-1)')

    # Selecting a numbered activity must be safe even when the list changes.
    t.get_by_text('Remind me about #1', exact=True).click()
    assert t.evaluate("turns.at(-1).action.record.title.includes('Acme')")
    t.locator('.actionCard').last.get_by_text('Cancel', exact=True).click()
    assert t.evaluate("JSON.stringify(data)===window.before")
    ask('Who needs a follow-up?')
    action = spoken('Remind me about the first one tomorrow at ten a.m.')['action']
    assert action['record']['date']=='2027-01-13' and action['record']['time']=='10:00'
    assert t.evaluate("JSON.stringify(data)===window.before")
    t.locator('.actionCard').last.get_by_text('Confirm', exact=True).click()
    t.locator('.actionCard.local').last.wait_for()
    saved=t.evaluate("group('Task').find(x=>x.leadId)")
    assert saved['title']=='Follow up on Acme · Send quote'
    assert t.evaluate("group('CRM').find(x=>x.title==='Send quote').due")== '2027-01-11'
    follow=ask('Show my follow-ups')
    assert follow.count('Acme')==1 and 'CRM due January 11' in follow
    new=spoken('Follow up with Acme tomorrow at 3 PM')
    assert new['action']['record']['id']==saved['id']
    t.locator('.actionCard').last.get_by_text('Edit', exact=True).click()
    t.get_by_label('Reminder time').last.fill('16:00')
    t.locator('.actionCard').last.get_by_text('Confirm', exact=True).click()
    t.locator('.actionCard').last.locator('[role=status]').filter(has_text='Saved on this device').wait_for()
    assert t.evaluate("group('Task').filter(x=>x.leadId).map(x=>x.time)")==['16:00']
    ask('Show my follow-ups')
    t.evaluate("data.find(x=>x.title==='Follow up with Meera').done=true")
    assert 'changed' in spoken('Move #2 to tomorrow at 1 PM')['content']
    assert 'What time' in spoken('Follow up with Arun tomorrow')['content']
    assert spoken('The time was 10 p.m.')['action']['record']['time']=='22:00'
    t.evaluate("data.find(x=>x.title==='Arun').version=crypto.randomUUID()")
    t.locator('.actionCard').last.get_by_text('Confirm', exact=True).click()
    t.locator('.actionCard.failed').last.wait_for()
    assert t.evaluate("group('Task').filter(x=>x.leadId).length===1")
    t.evaluate("queue")
    assert t.evaluate("!localStorage.ds.includes('Acme')")
    assert not model_calls and not errors, (model_calls, errors)
    print('Local day, CRM, spending, expiry, business check, shortcuts and Talk follow-ups passed')
    browser.close()
