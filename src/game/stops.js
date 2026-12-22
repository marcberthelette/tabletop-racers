export function menuStops(l){const e=l.filter(t=>t.mode==="laps");return[...e.filter(t=>t.valid),...e.filter(t=>!t.valid)]}
