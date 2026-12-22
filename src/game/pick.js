export function pickTrack(n,e,o){const r=n.filter(h=>h.id!==e),t=r.length>0?r:n,c=o>=0?Math.min(Math.floor(o*t.length),t.length-1):0;return t[c]}
