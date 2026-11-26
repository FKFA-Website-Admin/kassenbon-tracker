// Digitale Bons (QR-Code-Link, PDF): Text aus einem PDF mit Textebene lesen und Links prüfen.
// Bewusst ohne Bibliothek: Kassensystem-PDFs (z. B. Vectron/Haru) enthalten den Bon als einfache
// Text-Operatoren. Gescannte PDFs ohne Textebene liefern keinen Text → der Aufrufer weist darauf hin.

// Nur bekannte Anbieter: der Worker ruft sonst fremde Adressen im Namen des Nutzers ab (SSRF-Schutz).
export const INVOICE_PROVIDERS = [
  { host: "live-backend.vectron.cloud", path: /^\/consumer-api\/v\d+\/digital-invoice\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, name: "Vectron" },
  // Samuelson: Seite mit „Download"-Knopf; das PDF kommt als Antwort auf ein Formular (POST download=TRUE) an dieselbe Adresse.
  // EDEKA e-Bon (e-receipts.io): der Link liefert direkt das PDF; die Kennung ist ein langer Hex-Wert.
  { host: "edeka.e-receipts.io", path: /^\/api\/v1\/transaction\/getPosLogPdf\/[0-9a-f]{32,256}$/i, name: "EDEKA e-Bon" },
  { host: "digitalerbon.net", path: /^\/[0-9a-z]{3,12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, name: "Samuelson", download: "form-post" },
];

export function parseInvoiceUrl(raw) {
  let u;
  try {
    u = new URL(String(raw || "").trim());
  } catch {
    return { error: "Das ist kein gültiger Link." };
  }
  if (u.protocol !== "https:") return { error: "Nur https-Links werden unterstützt." };
  const p = INVOICE_PROVIDERS.find((x) => x.host === u.hostname.toLowerCase());
  if (!p) return { error: `Dieser Anbieter (${u.hostname}) wird noch nicht unterstützt. Speichere den Bon als PDF oder Screenshot und lade ihn hoch.` };
  if (!p.path.test(u.pathname)) return { error: "Der Link hat nicht das erwartete Format (Kennung des Bons fehlt)." };
  return { url: `https://${u.hostname}${u.pathname}`, provider: p.name, download: p.download || "get" };
}

function unescapePdfString(s) {
  const bytes = [];
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c !== "\\") {
      bytes.push(s.charCodeAt(i) & 0xff);
      continue;
    }
    const n = s[++i];
    if (n === undefined) break;
    if (/[0-7]/.test(n)) {
      let oct = n;
      while (oct.length < 3 && /[0-7]/.test(s[i + 1] || "")) oct += s[++i];
      bytes.push(parseInt(oct, 8) & 0xff);
    } else if (n === "n") bytes.push(10);
    else if (n === "r") bytes.push(13);
    else if (n === "t") bytes.push(9);
    else if (n === "b") bytes.push(8);
    else if (n === "f") bytes.push(12);
    else if (n === "\n" || n === "\r") {
      if (n === "\r" && s[i + 1] === "\n") i++;
    } else bytes.push(n.charCodeAt(0) & 0xff); // \( \) \\ …
  }
  // Kassen-PDFs nutzen WinAnsi: \200 = €, \344 = ä, \374 = ü …
  return new TextDecoder("windows-1252").decode(new Uint8Array(bytes));
}

// Alle Textliteral-Segmente eines Content-Streams in Lesereihenfolge.
function textFromContent(content) {
  const out = [];
  const re = /\(((?:\\[\s\S]|[^\\)])*)\)\s*Tj|\[((?:\((?:\\[\s\S]|[^\\)])*\)|[^\]])*)\]\s*TJ/g;
  let m;
  while ((m = re.exec(content))) {
    if (m[1] !== undefined) out.push(unescapePdfString(m[1]));
    else {
      const parts = [];
      const inner = /\(((?:\\[\s\S]|[^\\)])*)\)/g;
      let k;
      while ((k = inner.exec(m[2]))) parts.push(unescapePdfString(k[1]));
      out.push(parts.join(""));
    }
  }
  return out;
}

// Text mit Positionsangabe (Tm) in einfachen Schriften: Teile, die in derselben Zeile stehen (gleiche y-Koordinate und
// unmittelbar hintereinander ausgegeben, z. B. Artikel – Preis – Steuerkennzeichen), werden zu einer Zeile verbunden.
// Die Reihenfolge der Zeilen bleibt die des Streams. Gibt [] zurück, wenn kein solcher Text gefunden wird.
function sameLineText(content) {
  const re = /\/\w+\s+([\d.]+)\s+Tf|([-\d.]+)\s+[-\d.]+\s+[-\d.]+\s+[-\d.]+\s+([-\d.]+)\s+([-\d.]+)\s+Tm\s+(?:[-\d.]+\s+Tc\s+)?\(((?:\[\s\S]|[^\)])*)\)\s*Tj/g;
  const rows = [];
  let size = 10;
  let m;
  while ((m = re.exec(content))) {
    if (m[1] !== undefined) {
      size = parseFloat(m[1]) || 10;
      continue;
    }
    const text = unescapePdfString(m[5]);
    if (!text.trim()) continue;
    const y = parseFloat(m[4]);
    const seg = { x: parseFloat(m[3]), text, w: size * (Math.abs(parseFloat(m[2])) || 1) * 0.6 };
    const last = rows[rows.length - 1];
    if (last && Math.abs(last.y - y) < 1) last.segs.push(seg);
    else rows.push({ y, segs: [seg] });
  }
  return rows.map((r) => {
    r.segs.sort((a, b) => a.x - b.x);
    let line = "";
    for (const sg of r.segs) {
      const col = Math.round(sg.x / sg.w);
      const gap = col - line.length;
      line += line ? " ".repeat(Math.max(1, Math.min(gap, 12))) : " ".repeat(Math.max(0, Math.min(col, 12)));
      line += sg.text.replace(/^\s+/, (sp) => (line.trim() ? "" : sp));
    }
    return line.replace(/\s+$/, "");
  });
}

// ---- Schriften mit Identity-H und ToUnicode-Tabelle (z. B. Samuelson/PDFsharp) ----
// Der Text steht dort als Hex-Glyphcodes (<0025005500…>Tj); die Zuordnung zu Unicode liefert die CMap.
function parseToUnicode(cmap, into) {
  const hex = (h) => parseInt(h, 16);
  for (const block of cmap.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
    for (const m of block[1].matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g)) {
      const a = hex(m[1]);
      const b = hex(m[2]);
      const u = hex(m[3]);
      for (let c = a; c <= b && c - a < 512; c++) into.set(c, String.fromCharCode(u + (c - a)));
    }
  }
  for (const block of cmap.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) {
    for (const m of block[1].matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g)) into.set(hex(m[1]), String.fromCharCode(hex(m[2])));
  }
}

function decodeHexGlyphs(h, cmap) {
  let out = "";
  for (let i = 0; i + 3 < h.length; i += 4) out += cmap.get(parseInt(h.slice(i, i + 4), 16)) ?? "";
  return out;
}

// Jede Zeile steht einzeln mit Koordinaten (Tm). Zeilen nach y sortieren, innerhalb einer Zeile nach x
// und Spalten über die Zeichenbreite der Festbreitenschrift auffüllen, damit die Bon-Ausrichtung erhalten bleibt.
function positionedText(content, cmap) {
  const segs = [];
  const re = /([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+Tm\s+(?:[-\d.]+\s+[-\d.]+\s+Td\s+)?<([0-9a-fA-F]+)>\s*Tj/g;
  let m;
  while ((m = re.exec(content))) {
    const text = decodeHexGlyphs(m[7], cmap);
    if (text.trim()) segs.push({ x: parseFloat(m[5]), y: parseFloat(m[6]), size: Math.abs(parseFloat(m[1])) || 10, text });
  }
  if (!segs.length) return [];
  segs.sort((a, b) => a.y - b.y || a.x - b.x);
  const rows = [];
  for (const s of segs) {
    const last = rows[rows.length - 1];
    if (last && Math.abs(s.y - last.y) < 2) last.segs.push(s);
    else rows.push({ y: s.y, segs: [s] });
  }
  return rows.map((r) => {
    r.segs.sort((a, b) => a.x - b.x);
    let line = "";
    for (const s of r.segs) {
      const col = Math.round(s.x / (s.size * 0.602));
      if (col > line.length) line += " ".repeat(col - line.length);
      else if (line && !line.endsWith(" ")) line += " ";
      line += s.text;
    }
    return line.replace(/\s+$/, "");
  });
}

// Vor "endstream" steht oft ein Zeilenende, das nicht zu den Daten gehört (manche Erzeuger zählen es nicht in /Length).
async function inflateLoose(bytes) {
  let last;
  for (const cut of [0, 1, 2]) {
    try {
      return await inflate(bytes.slice(0, bytes.length - cut));
    } catch (e) {
      last = e;
    }
  }
  throw last;
}

async function inflate(bytes) {
  const ds = new DecompressionStream("deflate");
  const stream = new Blob([bytes]).stream().pipeThrough(ds);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function pdfToText(bytes) {
  const latin = new TextDecoder("latin1").decode(bytes); // 1 Zeichen = 1 Byte
  const streams = [];
  const re = /stream\r?\n/g;
  let m;
  while ((m = re.exec(latin))) {
    const start = m.index + m[0].length;
    const end = latin.indexOf("endstream", start);
    if (end < 0) break;
    const dictStart = latin.lastIndexOf("obj", m.index);
    const dict = latin.slice(dictStart < 0 ? 0 : dictStart, m.index);
    re.lastIndex = end + 9;
    if (/\/Subtype\s*\/Image/.test(dict)) continue;
    let content = latin.slice(start, end);
    if (/FlateDecode/.test(dict)) {
      try {
        content = new TextDecoder("latin1").decode(await inflateLoose(bytes.slice(start, end)));
      } catch {
        continue;
      }
    }
    streams.push(content);
  }
  const cmap = new Map();
  for (const c of streams) if (/begincmap/.test(c)) parseToUnicode(c, cmap);
  const lines = [];
  for (const content of streams) {
    if (!/\bT[jJ]\b/.test(content)) continue;
    if (cmap.size && /<[0-9a-fA-F]{4,}>\s*Tj/.test(content)) lines.push(...positionedText(content, cmap));
    else {
      const merged = sameLineText(content);
      lines.push(...(merged.length ? merged : textFromContent(content)));
    }
  }
  return lines.join("\n");
}
