import type { Step } from "@/lib/coach";

// Minimal FIT workout encoder (file_id + workout + workout_step), so a session can be loaded
// onto a watch by hand when there is no Intervals.icu connection.
// Adapted from the first (Lovable) version of the app.

const CRC_TABLE = [0x0000, 0xcc01, 0xd801, 0x1400, 0xf001, 0x3c00, 0x2800, 0xe401, 0xa001, 0x6c00, 0x7800, 0xb401, 0x5000, 0x9c01, 0x8801, 0x4400];
function crc16(bytes: Uint8Array, start = 0, end = bytes.length) {
  let crc = 0;
  for (let i = start; i < end; i++) {
    const b = bytes[i]!;
    let tmp = CRC_TABLE[crc & 0xf]!; crc = (crc >> 4) & 0x0fff; crc = crc ^ tmp ^ CRC_TABLE[b & 0xf]!;
    tmp = CRC_TABLE[crc & 0xf]!; crc = (crc >> 4) & 0x0fff; crc = crc ^ tmp ^ CRC_TABLE[(b >> 4) & 0xf]!;
  }
  return crc;
}

type Field = [num: number, size: number, baseType: number];
const ENUM = 0x00, U16 = 0x84, U32 = 0x86, STR = 0x07, U32Z = 0x8c;
const NAME_BYTES = 32;

const LABEL: Record<Step["kind"], string> = { warmup: "Ζέσταμα", run: "Τρέξιμο", walk: "Περπάτημα", rest: "Στάση", cooldown: "Χαλάρωμα" };
// FIT intensity: 0 active, 1 rest, 2 warmup, 3 cooldown.
const INTENSITY: Record<Step["kind"], number> = { warmup: 2, run: 0, walk: 1, rest: 1, cooldown: 3 };

/** UTF-8 bytes, cut on a character boundary so Greek text is never broken mid-letter. */
function utf8(s: string, max: number): Uint8Array {
  const enc = new TextEncoder();
  let out = enc.encode(s);
  let chars = [...s];
  while (out.length > max) { chars = chars.slice(0, -1); out = enc.encode(chars.join("")); }
  return out;
}

export function encodeWorkoutFit(name: string, steps: Step[], now = Date.now()): Uint8Array {
  const out: number[] = [];
  const u16 = (v: number) => out.push(v & 0xff, (v >> 8) & 0xff);
  const u32 = (v: number) => out.push(v & 0xff, (v >>> 8) & 0xff, (v >>> 16) & 0xff, (v >>> 24) & 0xff);
  const str = (s: string, n: number) => { const b = utf8(s, n - 1); for (let i = 0; i < n; i++) out.push(i < b.length ? b[i]! : 0); };
  const def = (local: number, global: number, fields: Field[]) => {
    out.push(0x40 | local, 0, 0); u16(global); out.push(fields.length);
    fields.forEach((f) => out.push(...f));
  };

  // file_id: type 5 = workout, manufacturer 255 = development.
  def(0, 0, [[0, 1, ENUM], [1, 2, U16], [2, 2, U16], [3, 4, U32Z], [4, 4, U32]]);
  out.push(0); out.push(5); u16(255); u16(1); u32(now & 0x7fffffff); u32(Math.floor(now / 1000) - 631065600);
  // workout: sport 1 = running.
  def(1, 26, [[4, 1, ENUM], [6, 2, U16], [8, NAME_BYTES, STR]]);
  out.push(1); out.push(1); u16(steps.length); str(name, NAME_BYTES);
  // workout_step: by time or distance. Coach sessions have an open target (effort by feel);
  // the runner's own workouts can carry a pace or heart-rate range.
  def(2, 27, [[254, 2, U16], [0, NAME_BYTES, STR], [1, 1, ENUM], [2, 4, U32], [3, 1, ENUM], [4, 4, U32], [5, 4, U32], [6, 4, U32], [7, 1, ENUM]]);
  steps.forEach((s, i) => {
    out.push(2); u16(i); str(s.label || LABEL[s.kind], NAME_BYTES);
    if (s.distanceM) { out.push(1); u32(Math.round(s.distanceM * 100)); } // cm
    else { out.push(0); u32(s.durationSec * 1000); } // ms
    if (s.pace) {
      // custom speed range in mm/s: low = slow pace, high = fast pace
      out.push(0); u32(0); u32(Math.round((1000 / s.pace[1]) * 1000)); u32(Math.round((1000 / s.pace[0]) * 1000));
    } else if (s.hr) {
      // custom heart rate: values above 100 are bpm + 100
      out.push(1); u32(0); u32(s.hr[0] + 100); u32(s.hr[1] + 100);
    } else {
      out.push(2); u32(0); u32(0); u32(0);
    }
    out.push(INTENSITY[s.kind]);
  });

  const data = Uint8Array.from(out);
  const file = new Uint8Array(14 + data.length + 2);
  const view = new DataView(file.buffer);
  file[0] = 14; file[1] = 0x20; view.setUint16(2, 2132, true); view.setUint32(4, data.length, true);
  file.set([0x2e, 0x46, 0x49, 0x54], 8);
  view.setUint16(12, crc16(file, 0, 12), true);
  file.set(data, 14);
  view.setUint16(14 + data.length, crc16(file, 0, 14 + data.length), true);
  return file;
}
