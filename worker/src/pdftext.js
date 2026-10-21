// Digitale Bons (QR-Code-Link, PDF): Text aus einem PDF mit Textebene lesen und Links prüfen.
// Bewusst ohne Bibliothek: Kassensystem-PDFs (z. B. Vectron/Haru) enthalten den Bon als einfache
// Text-Operatoren. Gescannte PDFs ohne Textebene liefern keinen Text → der Aufrufer weist darauf hin.

// Nur bekannte Anbieter: der Worker ruft sonst fremde Adressen im Namen des Nutzers ab (SSRF-Schutz).
export const INVOICE_PROVIDERS = [
  { host: "live-backend.vectron.cloud", path: /^\/consumer-api\/v\d+\/digital-invoice\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, name: "Vectron" },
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
  if (!p.path.test(u.pathname)) return { error: "Der Link hat nicht das erwartete Format (…/digital-invoice/<Kennung>)." };
  return { url: `https://${u.hostname}${u.pathname}`, provider: p.name };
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

async function inflate(bytes) {
  const ds = new DecompressionStream("deflate");
  const stream = new Blob([bytes]).stream().pipeThrough(ds);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function pdfToText(bytes) {
  const latin = new TextDecoder("latin1").decode(bytes); // 1 Zeichen = 1 Byte
  const lines = [];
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
        content = new TextDecoder("latin1").decode(await inflate(bytes.slice(start, end)));
      } catch {
        continue;
      }
    }
    if (!/\bT[jJ]\b/.test(content)) continue;
    lines.push(...textFromContent(content));
  }
  return lines.join("\n");
}
