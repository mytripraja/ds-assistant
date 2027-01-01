"""Exercise the production Talk loop with synthetic microphone input and stubbed providers."""
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    t = browser.new_page(service_workers='block', viewport=dict(width=390, height=844))
    t.set_default_timeout(22000)
    errors, uploads, questions = [], [], []
    phrases = ['Explain rain', 'Explain clouds', 'How do they form?', 'Show me more',
               'Add a task to visit the bank tomorrow at 10 AM', 'What do I need to do today?']
    t.on('pageerror', lambda e: errors.append(str(e)))

    def serve(route):
        path = urlsplit(route.request.url).path
        if path == '/api/speech':
            uploads.append(len(route.request.post_data_buffer))
            if len(uploads)==6:
                return route.fulfill(status=429,json={'error':'Test quota'})
            return route.fulfill(json={'text': phrases[len(uploads)-1]})
        if path == '/api/chat':
            questions.append(route.request.post_data_json['message'])
            return route.fulfill(json={'answer': 'Answer ' + str(len(questions))})
        if path.startswith('/api/'):
            return route.fulfill(json={'sync': True, 'ai': True})
        route.fulfill(path='.pages/' + (path.strip('/') or 'index.html'))

    t.route('**/*', serve)
    t.goto('https://assistant.deepusiva.com/#chat')
    for field in t.locator('#unlock input').all():
        field.fill('test-only-12345678')
    t.locator('#unlock button').click()
    def until(expression):
        for _ in range(220):
            if t.evaluate(expression):
                return
            t.wait_for_timeout(100)
        raise AssertionError((expression, errors, uploads, t.locator('#clipBar').inner_text()))

    until('googleOK')
    t.evaluate("""() => {
      cloudAI=true
      window.Vosk={}
      englishModel=async()=>({KaldiRecognizer:class{on(){} remove(){} acceptWaveform(){}}})
      localSpeechDetector=async()=>null
      window.speechTest=[]
      speechSynthesis.getVoices=()=>[]
      speechSynthesis.speak=u=>speechTest.push(u)
      speechSynthesis.cancel=()=>{}
      window.SpeechRecognition=class{
        start(){setTimeout(()=>this.onresult({results:[{isFinal:true,0:{transcript:'What do I need to do today?'}}]}),100)}
        abort(){}
      }
      const audio=new AudioContext()
      navigator.mediaDevices.getUserMedia=async()=>{
        await audio.resume()
        const dest=audio.createMediaStreamDestination()
        const tone=audio.createOscillator(),gain=window.gain=audio.createGain()
        gain.gain.value=0
        tone.connect(gain);gain.connect(dest);tone.start()
        dest.stream.getTracks()[0].addEventListener('ended',()=>tone.stop())
        return dest.stream
      }
    }""")
    t.locator('.dsTalk').click()
    t.locator('#ds-review').get_by_text('Confirm', exact=True).click()

    def recording():
        t.locator('#clipBar[data-phase=record]').wait_for()

    def speak(index):
        recording()
        t.evaluate("gain.gain.value=.5")
        t.wait_for_timeout(720)
        t.evaluate("gain.gain.value=0")
        until(f'speechTest.length==={index}')
        assert len(uploads) == index

    recording()
    t.wait_for_timeout(5300)
    assert not uploads and t.locator('#clipBar[data-phase=record]').count()
    until("document.querySelector('#talkStatus small').textContent.includes('No speech')")
    assert not uploads
    speak(1)
    t.evaluate('speechTest[0].onend()')
    speak(2)
    t.evaluate('speechTest[1].onerror()')
    speak(3)
    # No event from synthesis. The watchdog must release the mic turn.
    recording()
    t.evaluate("speechTest[2].onend()")
    assert t.evaluate('!voiceMode.playing&&!voiceMode.session.next')
    speak(4)
    t.get_by_role('button', name='Stop speaking', exact=True).click()
    speak(5)
    t.evaluate('speechTest[4].onerror()')
    assert t.evaluate("!voiceMode.ticket && !voiceMode.session.next && group('Task').length===0")
    t.locator('.actionCard').last.get_by_text('Cancel', exact=True).click()
    speak(6)
    assert t.evaluate("voiceMode.source==='Browser fallback'")
    t.evaluate('speechTest[5].onend()')
    recording()
    t.evaluate('voiceMode.session.until=Date.now()+30000')
    t.locator('#talkStatus button').click()
    assert t.evaluate('voiceMode.session.until-Date.now()>235000')
    assert t.evaluate('document.documentElement.scrollWidth<=innerWidth')
    t.evaluate('voiceMode.session.until=0')
    t.get_by_text('Four-minute Talk session ended.', exact=False).wait_for()
    assert t.evaluate('!voiceMode.on&&!listener&&!voiceMode.ticket')
    assert len(uploads)==6 and len(questions)==4 and all(uploads)
    assert not errors, errors
    print('Talk passed six successive clips, silence, playback error, missing callback, interruption, card safety, 429 fallback and expiry.')
    browser.close()
