// Read the same JPEG EXIF date in the browser and in the local album builder.
export function capturedDate(buffer) {
  try {
    const view = new DataView(buffer); if (view.getUint16(0) !== 0xffd8) return null;
    let offset = 2;
    while (offset + 4 < view.byteLength) {
      const marker = view.getUint16(offset); if (marker === 0xffda || marker === 0xffd9) break;
      const length = view.getUint16(offset + 2);
      if (length < 2 || offset + 2 + length > view.byteLength) break;
      if (marker === 0xffe1 && view.getUint32(offset + 4) === 0x45786966 && view.getUint16(offset + 8) === 0) {
        const base = offset + 10, little = view.getUint16(base) === 0x4949;
        if (view.getUint16(base + 2, little) !== 42) return null;
        const visited = new Set();
        function ifd(relative) {
          if (visited.has(relative) || visited.size > 4) return null; visited.add(relative);
          const start = base + relative, count = view.getUint16(start, little); let fallback = null;
          for (let i = 0; i < count; i++) {
            const entry = start + 2 + i * 12, tag = view.getUint16(entry, little);
            if (tag === 0x8769) { const found = ifd(view.getUint32(entry + 8, little)); if (found) return found; }
            if ([0x9003, 0x9004, 0x0132].includes(tag) && view.getUint16(entry + 2, little) === 2) {
              const bytes = view.getUint32(entry + 4, little), pos = bytes <= 4 ? entry + 8 : base + view.getUint32(entry + 8, little);
              const text = new TextDecoder().decode(new Uint8Array(buffer, pos, Math.min(bytes, 20)));
              if (/^\d{4}:\d{2}:\d{2}/.test(text)) { const date = text.slice(0, 10).replaceAll(':', '-'); if (tag === 0x9003) return date; fallback = date; }
            }
          }
          return fallback;
        }
        return ifd(view.getUint32(base + 4, little));
      }
      offset += length + 2;
    }
  } catch { /* Missing or malformed metadata falls back to an explicitly labelled source. */ }
  return null;
}

export function filenameDate(name) {
  const date=name.match(/(?:^|_)((?:19|20)\d{2})(\d{2})(\d{2})(?=\D|\d{6}|$)/);
  if(date){const value=`${date[1]}-${date[2]}-${date[3]}`,parsed=new Date(value+'T00:00:00Z');if(Number.isFinite(parsed.getTime())&&parsed.toISOString().slice(0,10)===value)return value;}
  const epoch=name.match(/(?:^|_|mmexport)(1[5-9]\d{11})(?=\D|$)/);
  if(epoch){const value=new Date(Number(epoch[1]));if(Number.isFinite(value.getTime()))return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(value);}
  return null;
}
