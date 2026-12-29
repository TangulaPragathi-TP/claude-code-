import { useState } from 'react';
export default function CareFinder({ te }) {
  const [area, setArea] = useState('');
  const [note, setNote] = useState('');
  const url = (type, at) => `https://www.google.com/maps/search/${encodeURIComponent(`${type} near ${at}`)}`;
  const locate = () => navigator.geolocation?.getCurrentPosition(
    p => { setArea(`${p.coords.latitude.toFixed(3)},${p.coords.longitude.toFixed(3)}`); setNote(''); },
    () => setNote('Location unavailable. Type your village, town or PIN code.'));
  return (
    <details><summary>{te ? 'దగ్గరలోని వైద్య సేవలు' : 'Find care near you'}</summary>
      <div className="row">
        <input value={area} onChange={e => setArea(e.target.value)} placeholder="Village, town or PIN code" aria-label="Your area" />
        <button onClick={locate}>Use my location</button>
      </div>
      {note && <p>{note}</p>}
      {area.trim() && <p className="row">{['Hospital', 'Primary Health Centre', 'Clinic'].map(t =>
        <a key={t} href={url(t, area)} target="_blank" rel="noreferrer">{t}</a>)}</p>}
    </details>
  );
}
