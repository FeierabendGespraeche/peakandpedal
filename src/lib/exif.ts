/** Reads capture time and position from a JPEG. Only the few tags the app needs. */
export interface Exif { time?: number; lat?: number; lng?: number }
export function readExif(buf: ArrayBuffer): Exif {
  const v = new DataView(buf), out: Exif = {}; if (v.byteLength < 4 || v.getUint16(0) !== 0xffd8) return out;
  let o = 2;
  while (o + 4 < v.byteLength) {
    const m = v.getUint16(o), len = v.getUint16(o + 2); if ((m & 0xff00) !== 0xff00 || m === 0xffda) break;
    if (m === 0xffe1 && v.getUint32(o + 4) === 0x45786966) { try { tiff(v, o + 10, out); } catch { /* damaged metadata: treat as missing */ } break; }
    o += 2 + len;
  }
  return out;
}
function tiff(v: DataView, b: number, out: Exif) {
  const le = v.getUint16(b) === 0x4949, u16 = (p: number) => v.getUint16(b + p, le), u32 = (p: number) => v.getUint32(b + p, le);
  const dir = (p: number) => { const m = new Map<number, [number, number, number]>(), n = u16(p); for (let i = 0; i < n; i++) { const e = p + 2 + i * 12, ty = u16(e + 2), c = u32(e + 4), size = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8][ty] * c; m.set(u16(e), [ty, c, size > 4 ? u32(e + 8) : e + 8]); } return m; };
  const str = (e?: [number, number, number]) => { if (!e) return ''; let s = ''; for (let i = 0; i < e[1] - 1; i++) s += String.fromCharCode(v.getUint8(b + e[2] + i)); return s; };
  const rat = (p: number) => { const d = u32(p + 4); return d ? u32(p) / d : 0; };
  const ifd = dir(u32(4)), ex = ifd.get(0x8769), gp = ifd.get(0x8825);
  if (ex) {
    const e = dir(u32(ex[2])), s = str(e.get(0x9003)), z = str(e.get(0x9011)), m = s.match(/^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/);
    if (m) { const iso = `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}`, t = /^[+-]\d\d:\d\d$/.test(z) ? Date.parse(iso + z) : +new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]); if (Number.isFinite(t)) out.time = t; }
  }
  if (gp) {
    const g = dir(u32(gp[2])), c = (e?: [number, number, number]) => e && rat(e[2]) + rat(e[2] + 8) / 60 + rat(e[2] + 16) / 3600, la = c(g.get(2)), lo = c(g.get(4));
    if (la !== undefined && lo !== undefined && (la || lo)) { out.lat = str(g.get(1)) === 'S' ? -la : la; out.lng = str(g.get(3)) === 'W' ? -lo : lo; }
  }
}
