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
