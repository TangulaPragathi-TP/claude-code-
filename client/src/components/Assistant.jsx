import { useEffect, useRef, useState } from 'react';
import { sendChat } from '../services/api.js';
import { canListen, canSpeak, listen, speak, stopSpeaking } from '../services/speech.js';
import CareFinder from './CareFinder.jsx';

const URGENT = /chest pain|can'?t breathe|not breathing|breathing (difficulty|problem)|unconscious|fainted|stroke|seizure|heavy bleeding|snake ?bite|poison|suicid|kill myself|ఛాతీ.{0,6}నొప్పి|ఊపిరి|శ్వాస|స్పృహ|ఫిట్స్|రక్తస్రావం|పాము|విషం|ఆత్మహత్య|చనిపోవాలని/i;

export default function Assistant() {
  const [lang, setLang] = useState('en');
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [state, setState] = useState('idle'); // idle | listening | thinking | speaking
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(null);
  const [urgent, setUrgent] = useState(false);
  const rec = useRef(null), end = useRef(null);
  const te = lang === 'te', busy = state === 'thinking';

  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [messages, state]);
  useEffect(() => () => { rec.current?.abort(); stopSpeaking(); }, []);

  const read = reply => {
    setState('speaking');
    speak(reply, { onEnd: () => setState('idle'), onError: setError });
  };

  async function ask(history, spoken) {
    setState('thinking'); setError(''); setRetry(null);
    try {
      const reply = await sendChat(history, lang);
      setMessages([...history, { role: 'model', text: reply }]);
      if (spoken && canSpeak) read(reply); else setState('idle');
    } catch (e) {
      setError(e.message); setRetry({ history, spoken }); setState('idle');
    }
  }

  function send(value, spoken = false) {
    const q = value.trim();
    if (!q || busy) return;
    stopSpeaking();
    if (URGENT.test(q)) setUrgent(true);
    // an unanswered turn is replaced, so roles keep alternating
    const base = messages.at(-1)?.role === 'user' ? messages.slice(0, -1) : messages;
    const history = [...base, { role: 'user', text: q }];
    setMessages(history); setText('');
    ask(history, spoken);
  }

  function mic() {
    if (state === 'listening') return rec.current?.stop();
    stopSpeaking(); setError('');
    try {
      rec.current = listen(lang, {
        onText: t => send(t, true), onError: setError,
        onEnd: () => setState(s => (s === 'listening' ? 'idle' : s))
      });
      setState('listening');
    } catch { setError('The microphone could not start. Please try again.'); }
  }

  async function upload(e) {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 30000) return setError('Choose a .txt file under 30 KB, or paste the key lines.');
    setText(`Explain this medical report in simple words:\n${await file.text()}`.slice(0, 8000));
  }

  const status = { listening: te ? 'వింటున్నాను…' : 'Listening…', thinking: te ? 'ఆలోచిస్తున్నాను…' : 'Thinking…',
    speaking: te ? 'చెబుతున్నాను…' : 'Speaking…', idle: te ? 'మాట్లాడటానికి నొక్కండి' : 'Tap and speak' }[state];
  const sample = 'Explain this medical report in simple words (synthetic sample): Haemoglobin 10.2 g/dL (ref 12-15). Fasting glucose 118 mg/dL (ref 70-99).';

  return (
    <section>
      <div className="row center" role="group" aria-label="Language">
        {[['en', 'English'], ['te', 'తెలుగు']].map(([id, label]) =>
          <button key={id} aria-pressed={lang === id} disabled={state !== 'idle'} onClick={() => setLang(id)}>{label}</button>)}
      </div>
      {urgent && <div className="urgent" role="alert">
        <p>{te ? 'ఇది అత్యవసరం కావచ్చు. వెంటనే సహాయం పొందండి.' : 'This may be an emergency. Get help now.'}</p>
        <a href="tel:112">{te ? '112 కి కాల్ చేయండి' : 'Call 112'}</a>
      </div>}
      <button className={`mic ${state}`} onClick={mic} disabled={!canListen || busy} aria-label="Microphone">🎤</button>
      <p className="status" aria-live="polite">{canListen ? status : 'Voice input is not supported in this browser. Try Chrome, or type below.'}</p>
      {state === 'speaking' && <button onClick={() => { stopSpeaking(); setState('idle'); }}>Stop audio</button>}
      <div className="log" aria-live="polite">
        {messages.map((m, i) => <div key={i} className={m.role}>
          {m.text}
          {m.role === 'model' && canSpeak && <button onClick={() => read(m.text)}>Listen</button>}
        </div>)}
        <div ref={end} />
      </div>
      {error && <p className="error" role="alert">{error} {retry && <button onClick={() => ask(retry.history, retry.spoken)}>Retry</button>}</p>}
      <textarea value={text} rows="3" maxLength="8000" aria-label="Message"
        placeholder={te ? 'మీ ప్రశ్న లేదా రిపోర్ట్ ఇక్కడ రాయండి' : 'Type a question or paste a report'}
        onChange={e => setText(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(text); } }} />
      <div className="row">
        <button className="primary" disabled={busy || !text.trim()} onClick={() => send(text)}>Send</button>
        <label className="file">Upload report (.txt)<input type="file" accept=".txt,text/plain" onChange={upload} /></label>
        <button onClick={() => setText(sample)}>Sample report</button>
        <button disabled={busy} onClick={() => { stopSpeaking(); setMessages([]); setUrgent(false); setError(''); setRetry(null); setState('idle'); }}>Clear</button>
      </div>
      <CareFinder te={te} />
    </section>
  );
}
