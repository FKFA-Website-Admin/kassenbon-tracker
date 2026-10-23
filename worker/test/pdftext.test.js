import { test } from "node:test";
import assert from "node:assert/strict";
import { pdfToText, parseInvoiceUrl } from "../src/pdftext.js";

// Ausschnitt eines echten Kassen-PDFs (Haru): unkomprimierter Content-Stream, WinAnsi-Escapes.
const SAMPLE = `%PDF-1.3
4 0 obj
<< /Type /Page >>
endobj
5 0 obj
<< /Length 6 0 R >>
stream
BT
12 TL
/F1 10 Tf
50 791.89 Td
(                     EN Backwaren Vertriebsgesellschaft mbH                     ) Tj
T*
(4 x ) Tj
T*
(0,52 \\200) Tj
T*
(Goldjunge ) Tj
T*
(                                                                2,08 \\200) Tj
T*
(Signaturz\\344hler: 57961) Tj
T*
[(Vielen Dank F)-20(\\374r Ihren Einkauf.)] TJ
ET
endstream
endobj
8 0 obj
<< /Subtype /Image /Length 3 >>
stream
(nicht lesen) Tj
endstream
endobj`;

test("Text aus Kassen-PDF: Reihenfolge, Euro, Umlaute, TJ-Arrays; Bilder werden übersprungen", async () => {
  const text = await pdfToText(new TextEncoder().encode(SAMPLE));
  assert.match(text, /EN Backwaren Vertriebsgesellschaft mbH/);
  assert.match(text, /4 x \n0,52 €\nGoldjunge/);
  assert.match(text, /2,08 €/);
  assert.match(text, /Signaturzähler/);
  assert.match(text, /Vielen Dank Für Ihren Einkauf\./);
  assert.doesNotMatch(text, /nicht lesen/);
});

test("Linkprüfung: nur bekannte Anbieter, https, erwartetes Pfadformat", () => {
  const ok = parseInvoiceUrl("https://live-backend.vectron.cloud/consumer-api/v2/digital-invoice/857b3722-f4bb-4ba0-81ce-0c7357a9e057");
  assert.equal(ok.provider, "Vectron");
  assert.match(parseInvoiceUrl("http://live-backend.vectron.cloud/consumer-api/v2/digital-invoice/857b3722-f4bb-4ba0-81ce-0c7357a9e057").error, /https/);
  assert.match(parseInvoiceUrl("https://evil.example.com/consumer-api/v2/digital-invoice/857b3722-f4bb-4ba0-81ce-0c7357a9e057").error, /nicht unterstützt/);
  assert.match(parseInvoiceUrl("https://live-backend.vectron.cloud/admin").error, /Format/);
  assert.match(parseInvoiceUrl("kein link").error, /gültig/);
  assert.match(parseInvoiceUrl("https://live-backend.vectron.cloud.evil.com/consumer-api/v2/digital-invoice/857b3722-f4bb-4ba0-81ce-0c7357a9e057").error, /nicht unterstützt/);
});

test("Samuelson-Link (digitalerbon.net) wird erkannt und per Formular geladen", () => {
  const ok = parseInvoiceUrl("https://digitalerbon.net/477D22/e67c92e3-3f2f-4fe7-9e52-1b18d48bd688");
  assert.equal(ok.provider, "Samuelson");
  assert.equal(ok.download, "form-post");
  assert.equal(parseInvoiceUrl("https://live-backend.vectron.cloud/consumer-api/v2/digital-invoice/857b3722-f4bb-4ba0-81ce-0c7357a9e057").download, "get");
  assert.match(parseInvoiceUrl("https://digitalerbon.net/admin").error, /Format/);
  assert.match(parseInvoiceUrl("https://digitalerbon.net.evil.com/477D22/e67c92e3-3f2f-4fe7-9e52-1b18d48bd688").error, /nicht unterstützt/);
});

// Schrift mit Identity-H + ToUnicode (PDFsharp): Hex-Glyphcodes, jede Zeile einzeln positioniert.
const CID_SAMPLE = `%PDF-1.4
5 0 obj
<< /Length 300 >>
stream
BT
/F0 -1 Tf
10 0 0 10 12.04 40 Tm
0 0 Td <00250044>Tj
ET
BT
/F0 -1 Tf
10 0 0 10 12.04 20 Tm
0 0 Td <0030004800030057>Tj
ET
BT
/F0 -1 Tf
10 0 0 10 60.2 20 Tm
0 0 Td <0044>Tj
ET
endstream
endobj
15 0 obj
<< /Length 200 >>
stream
begincmap
2 beginbfrange
<0025><0025><0042>
<0044><0044><0061>
endbfrange
4 beginbfchar
<0030><004D>
<0048><0065>
<0003><0020>
<0057><0074>
endbfchar
endcmap
endstream
endobj
`;

test("CID-Schrift mit ToUnicode: Zeilen nach Position sortiert und ausgerichtet", async () => {
  const text = await pdfToText(new TextEncoder().encode(CID_SAMPLE));
  // y wächst nach unten (gespiegeltes Koordinatensystem): kleinere y-Werte stehen weiter oben
  assert.deepEqual(text.split("\n"), ["  Me t    a", "  Ba"]);
});
