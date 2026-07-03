import { useEffect, useRef, useState } from 'react';
import { fetchStations } from './api';

export default function StationAutocomplete({ label, value, onChange }) {
  const [text, setText] = useState(value ? `${value.name} (${value.code})` : '');
  const [suggestions, setSuggestions] = useState([]);
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const boxRef = useRef(null);

  useEffect(() => {
    setText(value ? `${value.name} (${value.code})` : '');
  }, [value]);

  useEffect(() => {
    if (!open) return;
    const handle = setTimeout(() => {
      fetchStations(text).then((list) => {
        setSuggestions(list);
        setHighlight(0);
      });
    }, 200);
    return () => clearTimeout(handle);
  }, [text, open]);

  useEffect(() => {
    function handleClickOutside(e) {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  function selectStation(station) {
    onChange(station);
    setText(`${station.name} (${station.code})`);
    setOpen(false);
  }

  function handleKeyDown(e) {
    if (!open || suggestions.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlight((h) => Math.min(h + 1, suggestions.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlight((h) => Math.max(h - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      selectStation(suggestions[highlight]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  }

  return (
    <div className="autocomplete" ref={boxRef}>
      <label>
        {label}
        <input
          type="text"
          value={text}
          placeholder="Search station or code…"
          onChange={(e) => {
            setText(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
        />
      </label>
      {open && suggestions.length > 0 && (
        <ul className="autocomplete-list">
          {suggestions.map((s, i) => (
            <li
              key={s.code}
              className={i === highlight ? 'active' : ''}
              onMouseDown={() => selectStation(s)}
              onMouseEnter={() => setHighlight(i)}
            >
              <span className="station-name">{s.name}</span>
              <span className="station-code">{s.code}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
