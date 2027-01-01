"""Use the bundled Vosk and Silero models with Chromium's synthetic audio device."""
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/chromium', args=[
        '--no-sandbox', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'])
    t = browser.new_page(service_workers='block', viewport=dict(width=360, height=780))
    t.set_default_timeout(45000)
    errors, uploads = [], []
    t.on('pageerror', lambda e: errors.append(str(e)))

    def serve(route):
        path = urlsplit(route.request.url).path
        if path.startswith('/api/'):
            if path in ['/api/chat', '/api/speech']:
                uploads.append(path)
            return route.fulfill(json={'sync': True, 'ai': True})
        route.fulfill(path='.pages/' + (path.strip('/') or 'index.html'))

    t.route('**/*', serve)
    t.goto('https://assistant.deepusiva.com/#chat')
    for field in t.locator('#unlock input').all():
        field.fill('test-only-12345678')
    t.locator('#unlock button').click()
    def until(expression):
        for _ in range(300):
            if t.evaluate(expression):
                return
            t.wait_for_timeout(100)
        raise AssertionError((expression, errors, uploads))

    until('googleOK')
    t.evaluate("""() => {
      cloudAI=true
      window.spoken=[]
      speechSynthesis.speak=u=>spoken.push(u.text)
      const media=navigator.mediaDevices
      const capture=media.getUserMedia.bind(media)
      window.tracks=[]
      media.getUserMedia=async opts=>{
        const s=await capture(opts)
        tracks.push(s.getAudioTracks()[0])
        return s
      }
    }""")

    def click(name):
        t.locator('#talkPanel').get_by_role('button', name=name, exact=True).click()

    def start():
        t.locator('.dsTalk').click()
        t.locator('#ds-review').get_by_text('Confirm', exact=True).click()
        t.locator('#talkStatus').get_by_text('Listening…', exact=True).wait_for()

    start()
    until("document.querySelector('#clipBar').dataset.detector==='silero' && listener?.rms>=0")
    click('Pause')
    assert t.evaluate("tracks.length===1 && tracks[0].readyState==='ended' && !listener")
    click('Resume')
    t.locator('#talkStatus').get_by_text('Listening…', exact=True).wait_for()
    assert t.evaluate("tracks.length===2 && tracks[1].readyState==='live'")
    click('End')
    assert t.evaluate("tracks.every(x=>x.readyState==='ended')&&!voiceMode.on")
    assert not uploads, uploads
    print('Vosk, Silero, initial microphone, pause, fresh input, End and no discarded uploads passed.')

    # Hold a real Talk turn at the simulated provider until after the user ends it.
    start()
    t.evaluate("""() => {
      autoRead=true
      const original=api
      api=(path,...args)=>path==='chat'?new Promise(resolve=>{
        window.finishReply=()=>resolve({answer:'Delayed weather reply'})
      }):original(path,...args)
      listener.abort()
      const input=document.querySelector('#chatInput')
      input.value='Explain the rain'
      submitSpoken(input.value)
    }""")
    until('chatBusy && !!window.finishReply')
    click('End')
    t.evaluate('finishReply()')
    t.locator('#history').get_by_text('Delayed weather reply', exact=True).wait_for()
    t.wait_for_timeout(600)
    assert t.evaluate("!spoken.length && !listener && !voiceMode.on && !chatBusy")
    assert not errors, errors
    print('A delayed provider answer stayed silent after End with Auto-speak enabled.')
    browser.close()
