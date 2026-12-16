import { PACK_UNITS, normalizeUnit, parsePackFromName, weighedPack, basePrice, toBase, bioSuggestion, isStale, median as medianOf } from "./pack.js";
import { APPROVALS, APPROVED, BASE_UNITS, evaluatePoint, bestValid, effectiveBio, nonBioHint } from "./compare.js";
import { optimize } from "./optimize.js";
import { parseLine, buildCatalog, matchLine } from "./shopping.js";
import { pdfToText, parseInvoiceUrl } from "./pdftext.js";
import { fuzzyPackMatch } from "./packmatch.js";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-Access-Key, Authorization",
};

// Zugriffsschutz: geheimer Schlüssel im Header `X-Access-Key` (oder `Authorization: Bearer …`).
// APP_KEY = voller Zugriff (die App selbst), READ_KEY = nur lesend (GET), z. B. für ein Finanz-Dashboard.
// Beide sind Worker-Secrets (`wrangler secret put`), nie im Code. Fehlt APP_KEY, wird alles abgelehnt.
async function sha256(s) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
}
async function keyMatches(given, expected) {
  if (!given || !expected) return false;
  const [a, b] = await Promise.all([sha256(given), sha256(expected)]);
  return crypto.subtle.timingSafeEqual(a, b); // gleiche Länge (Hash), zeitkonstanter Vergleich
}
async function authorize(request, env) {
  const bearer = /^Bearer\s+(.+)$/i.exec(request.headers.get("Authorization") || "");
  const given = request.headers.get("X-Access-Key") || (bearer ? bearer[1].trim() : "");
  if (await keyMatches(given, env.APP_KEY)) return "full";
  if (await keyMatches(given, env.READ_KEY)) return "read";
  return null;
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...CORS },
  });
}

function err(message, status = 400, detail) {
  return json(detail ? { error: message, detail } : { error: message }, status);
}

// Tolerant on purpose: ignores punctuation/dash/ß-vs-ss differences so that OCR spelling
// variants of the same store (e.g. "Hauptstraße 1a, 22962 Siek" vs "Hauptstrasse 1a 22962
// Siek") collapse to the same normalized key instead of creating a duplicate store row.
function normalize(s) {
  let t = (s || "").toLowerCase();
  t = t.replace(/ß/g, "ss");
  t = t.replace(/[–—-]/g, " ");
  t = t.replace(/[,.]/g, " ");
  return t.replace(/\s+/g, " ").trim();
}

function toCents(amount) {
  return amount == null ? null : Math.round(amount * 100);
}

function fromCents(cents) {
  return cents == null ? null : cents / 100;
}

function base64ToBytes(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

// Meta's Llama 3.2 Vision license excludes users/companies domiciled in the EU —
// ruled out for that reason. Mistral Small 3.1 24B Instruct has no such restriction and
// correctly grounds on actual image content (verified: did not hallucinate on a nonsense
// test image, unlike Llama 3.2).
//
// IMPORTANT: response_format/json_schema (Workers AI's "JSON Mode") was tested and dropped —
// for this model, schema-constrained decoding is roughly 7x slower (130s+ vs ~18s for the same
// image) and routinely got truncated (finish_reason: "length") on real multi-item receipts,
// sometimes also dumping unrelated header text into store_name instead of separating fields.
// Without response_format, the same prompt reliably returns clean, correctly-structured JSON
// (wrapped in a ```json fence) in a fraction of the time — so JSON is requested via prompt
// instructions instead, and the reply is parsed defensively as text.
const VISION_MODEL = "@cf/mistralai/mistral-small-3.1-24b-instruct";

// Store type — what kind of business this is (drives which analytics apply, e.g. only
// Supermarkt/Bäckerei purchases get a Lebensmittel-category breakdown).
const STORE_CATEGORIES = ["Supermarkt", "Bäckerei", "Restaurant", "Café", "Baumarkt", "Drogerie", "Tankstelle", "Sonstiges"];
// Lebensmittel-category per line item — only meaningful for Supermarkt/Bäckerei receipts.
const ITEM_CATEGORIES = [
  "Obst & Gemüse",
  "Fleisch, Wurst & Fisch",
  "Milchprodukte & Eier",
  "Brot & Backwaren",
  "Getränke",
  "Süßes & Snacks",
  "Tiefkühlkost",
  "Drogerie & Haushalt",
  "Sonstiges",
];

// Positions-Typ per line item (Kap. 20.4 of the Dashboard.md spec): lets Rabatt/Pfand/etc.
// be excluded from food-category analytics instead of muddying it (e.g. "Pfand" used to just
// land in the Lebensmittel-category "Sonstiges" bucket).
const ITEM_TYPES = ["product", "discount", "coupon", "deposit", "deposit_return", "subtotal", "fee", "unknown"];

// Best-effort package size, parsed straight from the (often abbreviated) printed item text —
// e.g. "Vollmilch 1L" or "Käse 500G". Deliberately simple/deterministic rather than guessed by
// a model: a made-up package size would be worse than none, since it would silently corrupt any
// Grundpreis (price-per-unit) comparison built on top of it later.
function parsePackageSize(name) {
  const p = parsePackFromName(name);
  return p ? { size: p.qty, unit: p.unit } : { size: null, unit: null };
}

const EXTRACTION_EXAMPLE = JSON.stringify({
  store_name: "EDEKA Hasan Colak",
  store_address: "Hauptstraße 1a, 22962 Siek",
  purchase_date: "2026-05-20",
  currency: "EUR",
  receipt_total: 12.47,
  items: [
    { name: "Äpfel Pink Lady", quantity: 1, unit_price: 3.49, total_price: 3.49, item_type: "product" },
    { name: "Pfand", quantity: 1, unit_price: 0.25, total_price: 0.25, item_type: "deposit" },
  ],
});

const EXTRACTION_PROMPT =
  "Extract this receipt's store name, address, purchase date, currency, total, and line items. " +
  "Keep every field strictly separate: store_name is ONLY the business name, never the address/phone/tax ID " +
  "— those go in store_address, or are omitted entirely if there's nowhere for them. " +
  `Also classify each item's item_type as exactly one of: ${JSON.stringify(ITEM_TYPES.slice(0, 7))}. ` +
  "Most line items are 'product'. Use 'deposit' for Pfand, 'deposit_return' for Pfand-Rückgabe/Leergut " +
  "(shown as a negative amount), 'discount' for Rabatt/Coupon/Preisvorteil lines, 'fee' for service fees, " +
  "and 'subtotal' only for an explicit non-final subtotal line. " +
  `Example of correctly-structured output (yours will have different values): ${EXTRACTION_EXAMPLE}\n\n` +
  "Respond with ONLY the JSON object — no prose before or after it. Use empty strings/0 for fields you cannot read.";

function parseJsonFromModelText(text) {
  if (text && typeof text === "object") return text; // already an object, just in case
  if (typeof text !== "string") return null;
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1] : text;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1));
  } catch {
    return null;
  }
}

async function extractReceipt(env, imageBase64, mediaType) {
  let result;
  try {
    result = await env.AI.run(VISION_MODEL, {
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: EXTRACTION_PROMPT },
            { type: "image_url", image_url: { url: `data:${mediaType};base64,${imageBase64}` } },
          ],
        },
      ],
      max_tokens: 6000,
    });
  } catch (e) {
    throw new Error(`Workers AI error: ${e.message || e}`);
  }

  const extraction = parseJsonFromModelText(result?.response);
  if (!extraction || typeof extraction !== "object") {
    throw new Error("Model did not return valid JSON: " + JSON.stringify(result).slice(0, 500));
  }
  // If the model couldn't read a date off the receipt, default to today rather than
  // leaving it blank — receipts are almost always photographed right after purchase,
  // so "today" is a far better starting guess than no date at all. It's still shown
  // pre-filled (not locked) in the review step, so the user can correct it if the
  // receipt is actually older.
  if (!extraction.purchase_date) {
    extraction.purchase_date = new Date().toISOString().slice(0, 10);
  }
  (extraction.items || []).forEach((it) => {
    it.item_type = ITEM_TYPES.includes(it.item_type) ? it.item_type : "product";
  });
  return extraction;
}

// Digitaler Bon (QR-Link/PDF): Der Text liegt bereits vor, das Modell ordnet ihn nur noch den Feldern zu.
const TEXT_EXTRACTION_PROMPT =
  "Below is the plain text of a German digital receipt (monospace layout, about 80 columns). " +
  "Extract the store name, address, purchase date (YYYY-MM-DD), currency, receipt total, and line items. " +
  "Numbers use a decimal comma (3,43 = 3.43). In this layout one item can be spread over several lines — " +
  "for example a quantity line (\"4 x\"), a unit price line (\"0,52 EUR\"), the item name, and the line total " +
  "at the right edge — assemble them into ONE item with quantity, unit_price and total_price. An item with no " +
  "quantity line has quantity 1 and unit_price equal to total_price. " +
  "Ignore net/VAT lines (Nettoumsatz, Umsatz 7% Netto, MwSt), payment lines (EC-Karte, VISA, Bar), signature and " +
  "technical lines (Seq.-Nr., S/N, Transaktion, Signaturzähler, TSE data), and thank-you text — they are not items. " +
  "The receipt total is the line labelled Total/Summe/Gesamt. Keep every field strictly separate: store_name is ONLY " +
  "the business name; street and city go in store_address. " +
  `Classify each item's item_type as exactly one of: ${JSON.stringify(ITEM_TYPES.slice(0, 7))} (most are 'product'). ` +
  `Example of correctly-structured output (yours will have different values): ${EXTRACTION_EXAMPLE}\n\n` +
  "Respond with ONLY the JSON object — no prose before or after it.";

async function extractReceiptFromText(env, text) {
  let result;
  try {
    result = await env.AI.run(VISION_MODEL, {
      messages: [{ role: "user", content: `${TEXT_EXTRACTION_PROMPT}\n\nRECEIPT TEXT:\n${text.slice(0, 12000)}` }],
      max_tokens: 4000,
    });
  } catch (e) {
    throw new Error(`Workers AI error: ${e.message || e}`);
  }
  const extraction = parseJsonFromModelText(result?.response);
  if (!extraction || typeof extraction !== "object") throw new Error("Der Bon konnte nicht gelesen werden.");
  if (!extraction.purchase_date) extraction.purchase_date = new Date().toISOString().slice(0, 10);
  (extraction.items || []).forEach((it) => {
    it.item_type = ITEM_TYPES.includes(it.item_type) ? it.item_type : "product";
  });
  return extraction;
}

// Kategorien, Produktnamen, Marken und Packungsvorschläge ergänzen (gilt für Foto, Link und PDF).
async function enrichExtraction(env, extraction) {
  const itemNames = (extraction.items || []).map((it) => it.name);
  const categories = await classifyCategories(env, extraction.store_name, extraction.store_address, itemNames);
  extraction.store_category = categories.store_category;
  extraction.chain_name = categories.chain_name;
  (extraction.items || []).forEach((it, i) => {
    it.category = categories.item_categories[i] || "";
    it.canonical_name = categories.item_canonical_names[i] || it.name;
    it.brand = categories.item_brands[i] || "";
  });
  // Packungsmenge je Position vorschlagen (nie geraten, siehe suggestPack).
  const fuzzy = await loadPackCandidates(env);
  for (const it of extraction.items || []) {
    const type = correctItemType(it.name, it.total_price, it.item_type);
    if (type !== "product") continue;
    const prod = await env.DB.prepare(`SELECT id FROM products WHERE normalized_name = ?`).bind(normalize(it.name)).first();
    const pack = await suggestPack(env, it.name, it.quantity, prod ? prod.id : null, fuzzy, it.canonical_name);
    it.pack_qty = pack.qty;
    it.pack_unit = pack.unit;
    it.pack_source = pack.source;
    it.pack_status = pack.status;
  }
  return extraction;
}

// Text-only classification (no image) — runs on the already-extracted store name/address
// and item names. Kept as a separate call from extractReceipt() rather than folded into
// the vision prompt so the exact same function can also be used to retroactively categorize
// receipts saved before this feature existed (their photos are already gone by then, see the
// photo-retention policy in POST /api/receipts — only the extracted text survives).
async function classifyCategories(env, storeName, storeAddress, itemNames) {
  const names = itemNames || [];
  const empty = () => ({
    store_category: "Sonstiges",
    chain_name: "",
    item_categories: names.map(() => null),
    item_canonical_names: names.map(() => null),
    item_brands: names.map(() => null),
  });
  if (!storeName && !names.length) return empty();

  const prompt =
    `Classify this German retail receipt.\nStore: "${storeName || ""}"${storeAddress ? ` (${storeAddress})` : ""}\n\n` +
    `1. Pick exactly one store category from this list: ${JSON.stringify(STORE_CATEGORIES)}.\n` +
    `2. Guess the retail chain this store belongs to if recognizable from its name (e.g. "EDEKA", "REWE", ` +
    `"ALDI", "Lidl", "dm", "Rossmann", "Budni", "Starbucks") — a single independent business (a local ` +
    `restaurant/café/bakery with no other branches) gets "" (empty string), not its own name.\n` +
    `3. If the store category is "Supermarkt" or "Bäckerei" (a grocery/food retailer), classify each line item ` +
    `below into exactly one category from this list: ${JSON.stringify(ITEM_CATEGORIES)}. Item names are often ` +
    `abbreviated German supermarket receipt text (e.g. "Z. Dorfk. Milchreis" is a dairy dessert). ` +
    `If the store category is NOT "Supermarkt" or "Bäckerei", set every item's category to "" (empty string).\n` +
    `4. For those same grocery items, also propose a cleaned-up canonical_name (expand obvious abbreviations ` +
    `only when confident, e.g. "Bio E.Schmand" -> "Bio Schmand"; otherwise reuse the original text) and, if a ` +
    `brand is identifiable in the text (e.g. "Kerrygold", "Landliebe"), its brand name — else "". Expand the receipt abbreviation "Detk." to "Dr. Oetker". Keep ` +
    `canonical_name in German — never translate words to English (e.g. "Sahne" stays "Sahne", not "Cream").\n\n` +
    `Items (in order): ${JSON.stringify(names)}\n\n` +
    `Respond with ONLY a JSON object, no prose: {"store_category": "...", "chain_name": "...", ` +
    `"item_categories": [...], "item_canonical_names": [...], "item_brands": [...]} — each item_ array must have ` +
    `exactly ${names.length} entries, in the same order as the items above.`;

  let result;
  try {
    result = await env.AI.run(VISION_MODEL, {
      messages: [{ role: "user", content: prompt }],
      max_tokens: 3000,
    });
  } catch {
    return empty();
  }

  const parsed = parseJsonFromModelText(result?.response);
  const storeCategory = STORE_CATEGORIES.includes(parsed?.store_category) ? parsed.store_category : "Sonstiges";
  const chainName = typeof parsed?.chain_name === "string" ? parsed.chain_name.trim() : "";
  const itemCategories = names.map((_, i) => {
    const c = parsed?.item_categories?.[i];
    return ITEM_CATEGORIES.includes(c) ? c : null;
  });
  const itemCanonicalNames = names.map((n, i) => {
    const c = parsed?.item_canonical_names?.[i];
    return typeof c === "string" && c.trim() ? c.trim() : null;
  });
  const itemBrands = names.map((_, i) => {
    const b = parsed?.item_brands?.[i];
    return typeof b === "string" && b.trim() ? b.trim() : null;
  });
  return {
    store_category: storeCategory,
    chain_name: chainName,
    item_categories: itemCategories,
    item_canonical_names: itemCanonicalNames,
    item_brands: itemBrands,
  };
}

async function findOrCreateStore(env, name, address, category, chainName) {
  const normalizedName = normalize(name);
  const normalizedAddress = normalize(address);
  const cat = STORE_CATEGORIES.includes(category) ? category : null;
  const chain = chainName && chainName.trim() ? chainName.trim() : null;
  // Category/chain stick once set (COALESCE keeps the existing value): otherwise re-scanning a
  // receipt for a store whose category the user already corrected could silently overwrite
  // that correction with a fresh, possibly-wrong guess.
  const row = await env.DB.prepare(
    `INSERT INTO stores (name, address, normalized_name, normalized_address, category, chain_name)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(normalized_name, normalized_address) DO UPDATE SET
       name = excluded.name,
       category = COALESCE(stores.category, excluded.category),
       chain_name = COALESCE(stores.chain_name, excluded.chain_name)
     RETURNING id, name, address, category, chain_name, merged_into_id`
  )
    .bind(name || "", address || "", normalizedName, normalizedAddress, cat, chain)
    .first();

  // This exact (normalized_name, normalized_address) pair was previously merged into another
  // store (see POST /api/stores/merge) — redirect to the canonical store instead of treating
  // it as its own store again. This is what makes a merge "stick": a spelling/typo variant the
  // user has already merged once won't come back as a fresh duplicate on the next scan.
  if (row.merged_into_id) {
    const canonical = await env.DB.prepare(`SELECT id, name, address, category, chain_name FROM stores WHERE id = ?`)
      .bind(row.merged_into_id)
      .first();
    if (canonical) return canonical;
  }
  return row;
}

// Products mirror the existing normalized_name grouping (already used app-wide for
// cross-store comparisons) rather than inventing a separate fuzzy-matching identity — this
// keeps "same product" consistent with what the rest of the app already means by that phrase.
// brand/category/package info stick once set, same reasoning as store category: don't let a
// fresh, possibly-worse guess silently overwrite a good one. canonical_name only gets
// overwritten by a *meaningful* proposal (not empty, not just the raw normalized text) — a
// caller that doesn't supply one (e.g. an item added manually, bypassing classification)
// must not downgrade an already-good name back to "esn designer bar"-style raw text.
async function findOrCreateProduct(env, normalizedName, canonicalName, brand, category, packageSize, packageUnit) {
  if (!normalizedName) return null;
  const trimmed = canonicalName && canonicalName.trim() ? canonicalName.trim() : null;
  const meaningfulCanonical = trimmed && trimmed.toLowerCase() !== normalizedName ? trimmed : null;
  // package_source follows the size: it is only set when this call is the one that fills a
  // previously empty package_size (SQLite evaluates all SET expressions against the old row).
  const row = await env.DB.prepare(
    `INSERT INTO products (normalized_name, canonical_name, brand, category, package_size, package_unit, package_source)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(normalized_name) DO UPDATE SET
       canonical_name = COALESCE(?, products.canonical_name),
       brand = COALESCE(products.brand, excluded.brand),
       category = COALESCE(products.category, excluded.category),
       package_source = CASE WHEN products.package_size IS NULL AND excluded.package_size IS NOT NULL
                             THEN excluded.package_source ELSE products.package_source END,
       package_size = COALESCE(products.package_size, excluded.package_size),
       package_unit = COALESCE(products.package_unit, excluded.package_unit)
     RETURNING id`
  )
    .bind(
      normalizedName,
      meaningfulCanonical || normalizedName,
      brand || null,
      category || null,
      packageSize,
      packageUnit,
      packageSize != null ? "bontext" : null,
      meaningfulCanonical
    )
    .first();
  return row.id;
}

async function loadReceipt(env, id) {
  const receipt = await env.DB.prepare(
    `SELECT r.id, r.store_id, r.purchase_date, r.currency, r.total_amount_cents, r.r2_key,
            r.created_at, r.updated_at, s.name AS store_name, s.address AS store_address,
            s.category AS store_category, s.chain_name AS store_chain_name
     FROM receipts r JOIN stores s ON s.id = r.store_id
     WHERE r.id = ?`
  )
    .bind(id)
    .first();
  if (!receipt) return null;

  const items = await env.DB.prepare(
    `SELECT i.id, i.name, i.quantity, i.unit_price_cents, i.total_price_cents, i.category, i.item_type,
            i.pack_qty, i.pack_unit, i.pack_source, i.pack_status,
            p.canonical_name, p.brand, p.package_size, p.package_unit
     FROM items i LEFT JOIN products p ON p.id = i.product_id
     WHERE i.receipt_id = ? ORDER BY i.id`
  )
    .bind(id)
    .all();

  return {
    id: receipt.id,
    store: {
      id: receipt.store_id,
      name: receipt.store_name,
      address: receipt.store_address,
      category: receipt.store_category,
      chain_name: receipt.store_chain_name,
    },
    purchase_date: receipt.purchase_date,
    currency: receipt.currency,
    total_amount: fromCents(receipt.total_amount_cents),
    photo_url: receipt.r2_key ? `/api/receipts/${receipt.id}/photo` : null,
    created_at: receipt.created_at,
    updated_at: receipt.updated_at,
    items: items.results.map((it) => ({
      id: it.id,
      name: it.name,
      quantity: it.quantity,
      unit_price: fromCents(it.unit_price_cents),
      total_price: fromCents(it.total_price_cents),
      category: it.category,
      item_type: it.item_type,
      canonical_name: it.canonical_name,
      brand: it.brand,
      package_size: it.package_size,
      package_unit: it.package_unit,
      pack_qty: it.pack_qty,
      pack_unit: it.pack_unit,
      pack_source: it.pack_source,
      pack_status: it.pack_status,
    })),
  };
}

// Shared time/store/category filter used by every analytics endpoint, so "Zeitraum",
// "Markt" and "Marktkategorie" in the frontend filter bar behave identically everywhere.
// Requires the query to join stores AS s and receipts AS r (aliases are fixed by convention
// across all call sites below).
function csvParam(url, key) {
  return (url.searchParams.get(key) || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

// Both store_id and store_category accept a comma-separated list (multi-select filters in
// the frontend) as well as a single value — an IN(...) with one item behaves like "=".
function analyticsFilter(url, { includeStoreCategory = true } = {}) {
  const conditions = [];
  const binds = [];
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  const storeIds = csvParam(url, "store_id");
  const storeCategories = csvParam(url, "store_category");
  if (from) {
    conditions.push("r.purchase_date >= ?");
    binds.push(from);
  }
  if (to) {
    conditions.push("r.purchase_date <= ?");
    binds.push(to);
  }
  if (storeIds.length) {
    conditions.push(`r.store_id IN (${storeIds.map(() => "?").join(",")})`);
    binds.push(...storeIds);
  }
  if (includeStoreCategory && storeCategories.length) {
    conditions.push(`LOWER(s.category) IN (${storeCategories.map(() => "?").join(",")})`);
    binds.push(...storeCategories.map((c) => c.toLowerCase()));
  }
  return { conditions, binds };
}

// The vision model sometimes labels "SUMME", "Pfand" or "Leergut" lines as ordinary
// products. Unambiguous names are corrected deterministically here so they don't end up
// as "regularly bought products" in the Einkaufsplanung or in price comparisons.
function correctItemType(name, total, given) {
  const type = ITEM_TYPES.includes(given) ? given : "product";
  if (type !== "product") return type;
  const n = normalize(name);
  if (/^(summe|gesamtsumme|zwischensumme|sub ?total|total|gesamt|zu zahlen)$/.test(n)) return "subtotal";
  if (/^(mwst|mehrwertsteuer|ust)( |$)/.test(n)) return "subtotal"; // Steuerzeilen sind keine Artikel
  if (/^(bar|rueckgeld|rückgeld|ohne|posten|gegeben|gegeben bar|ec|visa|mastercard|girocard|kartenzahlung|enthaltene mehrwertsteuer)$/.test(n)) return "subtotal"; // Zahlungs-/Restzeilen (nur ganze Zeile)
  if (/^leergut/.test(n)) return "deposit_return";
  if (/^pfand/.test(n)) return total != null && total < 0 ? "deposit_return" : "deposit";
  if (/(rabatt|coupon|gutschein)/.test(n) && total != null && total < 0) return "discount";
  return "product";
}

const PACK_SOURCES = ["bontext", "produktstamm", "manuell", "verifiziert"];
const PACK_STATUSES = ["offen", "vorgeschlagen", "bestaetigt"];
const NO_PACK = { qty: null, unit: null, source: null, status: "offen" };

// Packungsmenge vorschlagen — nie raten: (1) eindeutig aus dem Artikeltext, (2) lose Ware aus
// der Waagenmenge, (3) bekannte Standardpackung der Produktvariante, (4) bereits bestätigte Packung
// desselben Produkts aus früheren Bons, (5) bestätigte Packung eines ähnlich geschriebenen Produkts.
// (3) und (4) gelten als bestätigt, wenn sie vom Nutzer bestätigt wurden und sich nicht widersprechen;
// (5) bleibt immer ein Vorschlag (fuzzy: Kandidatenliste aus loadPackCandidates).
async function suggestPack(env, name, quantity, productId, fuzzy = null, canonicalName = null) {
  const fromName = parsePackFromName(name);
  // "St." kann auch "Stern" heißen (z. B. "Metaxa 5 St.") → Stückangaben nur als Vorschlag.
  if (fromName) return { qty: fromName.qty, unit: fromName.unit, source: "bontext", status: fromName.unit === "Stück" ? "vorgeschlagen" : "bestaetigt" };
  const w = weighedPack(quantity);
  if (w) return { qty: w.qty, unit: w.unit, source: "bontext", status: w.status };
  if (productId) {
    const p = await env.DB.prepare(`SELECT package_size, package_unit, package_source FROM products WHERE id = ?`)
      .bind(productId)
      .first();
    const unit = p ? normalizeUnit(p.package_unit) : null;
    if (p && p.package_size > 0 && unit) {
      const confirmed = p.package_source === "manuell" || p.package_source === "verifiziert";
      return { qty: p.package_size, unit, source: "produktstamm", status: confirmed ? "bestaetigt" : "vorgeschlagen" };
    }
    // (4) Dieselbe Produktvariante wurde früher schon mit bestätigter Packung gekauft (lose Ware zählt nicht).
    const hist = (
      await env.DB.prepare(
        `SELECT i.pack_qty, i.pack_unit FROM items i JOIN receipts r ON r.id = i.receipt_id
         WHERE i.product_id = ? AND i.pack_status = 'bestaetigt' AND i.pack_qty > 0 AND i.pack_unit IS NOT NULL
           AND i.quantity = CAST(i.quantity AS INTEGER)
         ORDER BY r.purchase_date DESC, i.id DESC LIMIT 5`
      )
        .bind(productId)
        .all()
    ).results;
    if (hist.length) {
      const same = hist.every((h) => h.pack_qty === hist[0].pack_qty && h.pack_unit === hist[0].pack_unit);
      return { qty: hist[0].pack_qty, unit: hist[0].pack_unit, source: "produktstamm", status: same ? "bestaetigt" : "vorgeschlagen" };
    }
  }
  // (5) Ähnlicher Name (andere Abkürzung desselben Artikels): nur als Vorschlag.
  if (fuzzy && fuzzy.length) {
    const m = fuzzyPackMatch(name, fuzzy) || (canonicalName ? fuzzyPackMatch(canonicalName, fuzzy) : null);
    if (m) return { qty: m.qty, unit: m.unit, source: "produktstamm", status: "vorgeschlagen" };
  }
  return NO_PACK;
}

// Bestätigte Packungen aller Produkte (ohne lose Ware) als Kandidaten für die Ähnlichkeitssuche. Eine Abfrage je Bon.
async function loadPackCandidates(env) {
  const rows = (
    await env.DB.prepare(
      `SELECT p.normalized_name AS nname, p.canonical_name AS cname, i.pack_qty, i.pack_unit, COUNT(*) AS n
       FROM items i JOIN products p ON p.id = i.product_id
       WHERE i.pack_status = 'bestaetigt' AND i.pack_qty > 0 AND i.pack_unit IS NOT NULL
         AND i.quantity = CAST(i.quantity AS INTEGER) AND (i.item_type IS NULL OR i.item_type = 'product')
       GROUP BY p.id, i.pack_qty, i.pack_unit`
    ).all()
  ).results;
  const out = [];
  for (const r of rows) {
    out.push({ name: r.nname, qty: r.pack_qty, unit: r.pack_unit, n: r.n });
    if (r.cname && normalize(r.cname) !== r.nname) out.push({ name: r.cname, qty: r.pack_qty, unit: r.pack_unit, n: r.n });
  }
  return out;
}

// Explizit mitgeschickte pack_*-Felder gelten (null = bewusst offen). Fehlen sie ganz — älterer
// Frontend-Stand oder der Bearbeiten-Dialog —, bleibt die bisherige Angabe der Position
// erhalten, sonst wird neu vorgeschlagen.
async function resolvePack(env, it, normalizedName, productId, prevByName) {
  if (it.pack_qty !== undefined || it.pack_unit !== undefined) {
    const unit = normalizeUnit(it.pack_unit);
    const qty = Number(it.pack_qty);
    if (unit && qty > 0) {
      return {
        qty,
        unit,
        source: PACK_SOURCES.includes(it.pack_source) ? it.pack_source : "manuell",
        status: PACK_STATUSES.includes(it.pack_status) ? it.pack_status : "bestaetigt",
      };
    }
    return NO_PACK;
  }
  const prev = prevByName.get(normalizedName);
  if (prev) return { qty: prev.pack_qty, unit: prev.pack_unit, source: prev.pack_source, status: prev.pack_status || "offen" };
  return suggestPack(env, it.name, it.quantity, productId);
}

async function replaceItems(env, receiptId, items) {
  const prev = await env.DB.prepare(
    `SELECT normalized_name, pack_qty, pack_unit, pack_source, pack_status FROM items
     WHERE receipt_id = ? AND pack_qty IS NOT NULL`
  )
    .bind(receiptId)
    .all();
  const prevByName = new Map();
  for (const r of prev.results) if (!prevByName.has(r.normalized_name)) prevByName.set(r.normalized_name, r);

  await env.DB.prepare(`DELETE FROM items WHERE receipt_id = ?`).bind(receiptId).run();
  const stmts = [];
  for (const it of items || []) {
    const cat = ITEM_CATEGORIES.includes(it.category) ? it.category : null;
    const itemType = correctItemType(it.name, it.total_price, it.item_type);
    const normalizedName = normalize(it.name);
    const { size: packageSize, unit: packageUnit } = parsePackageSize(it.name);
    const productId = await findOrCreateProduct(env, normalizedName, it.canonical_name, it.brand, cat, packageSize, packageUnit);
    const pack = itemType === "product" ? await resolvePack(env, it, normalizedName, productId, prevByName) : null;
    stmts.push(
      env.DB.prepare(
        `INSERT INTO items (receipt_id, name, normalized_name, quantity, unit_price_cents, total_price_cents, category, item_type, product_id,
                            pack_qty, pack_unit, pack_source, pack_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        receiptId,
        it.name,
        normalizedName,
        it.quantity ?? 1,
        toCents(it.unit_price),
        toCents(it.total_price),
        cat,
        itemType,
        productId,
        pack ? pack.qty : null,
        pack ? pack.unit : null,
        pack ? pack.source : null,
        pack ? pack.status : null
      )
    );
  }
  if (stmts.length) await env.DB.batch(stmts);
}

// ---------- V2 Lieferung 2: Preispunkte, Vergleichsgruppen, Preis-Hinweise -------------------
// Letzter bekannter Preispunkt je (Produktvariante, Markt) aus Bons und manuellen Beobachtungen.
// Bei gleichem Datum gewinnt die manuelle Beobachtung. Lose Ware (Preis je kg) wird als
// Packung "1 kg" geführt; die Menge gilt nur als sicher, wenn pack_status bestätigt ist.
// Anzeigename eines Marktes: bei kurzen/gleichlautenden Namen (z. B. "ALDI") den Ort anhängen.
function storeLabel(name, address, chain) {
  // Betreibername statt Marke (z. B. "Thieß Passon oHG" bei REWE): Kette voranstellen.
  if (chain && !String(name || "").toLowerCase().includes(String(chain).toLowerCase())) return `${chain} ${name}`;
  const m = /\d{5}\s+([^,\d]+?)(?:,|$)/.exec(address || "");
  const city = m ? m[1].trim() : "";
  return city && !String(name || "").toLowerCase().includes(city.toLowerCase()) && String(name || "").length <= 12 ? `${name} ${city}` : name;
}
// D1 erlaubt höchstens 100 gebundene Werte je Abfrage: lange ID-Listen in Blöcken abfragen.
const chunk = (arr, n = 80) => {
  const out = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
};
async function loadPricePoints(env, productIds) {
  const all = [];
  for (const part of chunk(productIds)) all.push(...(await loadPricePointsChunk(env, part)));
  return all;
}
async function loadPricePointsChunk(env, productIds) {
  if (!productIds.length) return [];
  const ph = productIds.map(() => "?").join(",");
  const obs = await env.DB.prepare(
    `SELECT * FROM (
       SELECT o.product_id, o.store_id, s.name AS store_name, s.address AS store_address, s.chain_name AS store_chain, o.pack_qty, o.pack_unit, o.price_cents, o.bio_status,
              o.observed_at, o.source, o.is_offer, o.offer_until,
              ROW_NUMBER() OVER (PARTITION BY o.product_id, o.store_id ORDER BY o.observed_at DESC, o.id DESC) AS rn
       FROM price_observations o JOIN stores s ON s.id = o.store_id
       WHERE o.product_id IN (${ph})
     ) WHERE rn = 1`
  )
    .bind(...productIds)
    .all();
  const bon = await env.DB.prepare(
    `SELECT * FROM (
       SELECT i.product_id, r.store_id, s.name AS store_name, s.address AS store_address, s.chain_name AS store_chain, i.quantity, i.unit_price_cents, i.total_price_cents,
              i.pack_qty, i.pack_unit, i.pack_status, r.purchase_date AS day,
              ROW_NUMBER() OVER (PARTITION BY i.product_id, r.store_id ORDER BY r.purchase_date DESC, i.id DESC) AS rn
       FROM items i JOIN receipts r ON r.id = i.receipt_id JOIN stores s ON s.id = r.store_id
       WHERE i.product_id IN (${ph}) AND (i.item_type IS NULL OR i.item_type = 'product') AND r.purchase_date IS NOT NULL
     ) WHERE rn = 1`
  )
    .bind(...productIds)
    .all();

  const byKey = new Map();
  for (const o of obs.results) {
    byKey.set(`${o.product_id}:${o.store_id}`, {
      product_id: o.product_id,
      store_id: o.store_id,
      store_name: storeLabel(o.store_name, o.store_address, o.store_chain),
      source: o.source,
      observed_at: o.observed_at,
      price_cents: o.price_cents,
      pack_qty: o.pack_qty,
      pack_unit: o.pack_unit,
      pack_ok: true,
      bio_status: o.bio_status,
      is_offer: !!o.is_offer,
      offer_until: o.offer_until,
    });
  }
  for (const b of bon.results) {
    const key = `${b.product_id}:${b.store_id}`;
    const cur = byKey.get(key);
    if (cur && cur.observed_at >= b.day) continue;
    const weighed = !Number.isInteger(b.quantity);
    const priceCents = weighed ? b.unit_price_cents : b.unit_price_cents != null ? b.unit_price_cents : b.quantity > 0 ? Math.round(b.total_price_cents / b.quantity) : null;
    if (priceCents == null || priceCents <= 0) continue; // 0-Euro-Positionen sind keine Preise
    byKey.set(key, {
      product_id: b.product_id,
      store_id: b.store_id,
      store_name: storeLabel(b.store_name, b.store_address, b.store_chain),
      source: "bon",
      observed_at: b.day,
      price_cents: priceCents,
      pack_qty: weighed ? 1 : b.pack_qty,
      pack_unit: weighed ? "kg" : b.pack_unit,
      pack_ok: b.pack_status === "bestaetigt" && (weighed || b.pack_qty > 0),
      bio_status: null,
      is_offer: false,
      offer_until: null,
    });
  }
  return [...byKey.values()];
}

const publicPoint = (p) => ({
  store_id: p.store_id,
  store_name: p.store_name,
  source: p.source,
  observed_at: p.observed_at,
  price: fromCents(p.price_cents),
  pack_qty: p.pack_qty,
  pack_unit: p.pack_unit,
  base_price: p.base_price,
  base_unit: p.base_unit,
  status: p.status,
  detail: p.detail,
  counts: p.counts,
  is_offer: p.is_offer,
  offer_until: p.offer_until,
  offer_expired: p.offer_expired,
});

// Vergleich einer Gruppe: jede Variante mit ihren Preispunkten und ausdrücklichem Status.
async function buildGroupCompare(env, group) {
  const members = (
    await env.DB.prepare(
      `SELECT m.product_id, m.approval, m.note, p.canonical_name, p.brand, p.bio_status, p.category
       FROM product_group_members m JOIN products p ON p.id = m.product_id
       WHERE m.group_id = ? ORDER BY p.canonical_name`
    )
      .bind(group.id)
      .all()
  ).results;
  const points = await loadPricePoints(env, members.map((m) => m.product_id));
  const now = new Date();
  const out = [];
  const allEvaluated = [];
  for (const m of members) {
    const pts = points
      .filter((p) => p.product_id === m.product_id)
      .map((p) => {
        const ev = evaluatePoint({ ...p, name: m.canonical_name, brand: m.brand }, m, group, now);
        const full = { ...p, ...ev, product_name: m.canonical_name, _m: m };
        allEvaluated.push(full);
        return full;
      })
      .sort((a, b) => (a.base_price ?? 1e9) - (b.base_price ?? 1e9));
    out.push({
      product_id: m.product_id,
      name: m.canonical_name,
      brand: m.brand,
      approval: m.approval,
      note: m.note,
      bio_status: m.bio_status,
      bio_effective: effectiveBio(m.bio_status, m.canonical_name, m.brand),
      bio_suggestion: m.bio_status ? null : bioSuggestion(m.canonical_name, m.brand),
      points: pts.map(publicPoint),
    });
  }
  const best = bestValid(allEvaluated);
  // Bio bevorzugt: günstigeren Nicht-Bio-Preis als Hinweis ausweisen (zählt nie als Ersparnis).
  let nonbio = null;
  if (group.require_bio) {
    const settings = await loadSettings(env);
    for (const e of allEvaluated) {
      if (!e.bio_blocked) continue;
      const h = nonBioHint({ point: { ...e, name: e.product_name, brand: e._m.brand }, ev: e }, null, e._m, group, now, settings.stale_days, settings.nonbio_hint_percent, best.normal ? best.normal.base_price : null);
      if (h && (!nonbio || h.base_price < nonbio.base_price)) nonbio = { ...h, store_name: e.store_name, product_name: e.product_name, observed_at: e.observed_at };
    }
  }
  const brief = (p) => (p ? { store_name: p.store_name, product_name: p.product_name, base_price: p.base_price, base_unit: p.base_unit, observed_at: p.observed_at } : null);
  return {
    group: {
      id: group.id,
      name: group.name,
      category: group.category,
      base_unit: group.base_unit,
      require_bio: !!group.require_bio,
      note: group.note,
      active: !!group.active,
    },
    members: out,
    best: { normal: brief(best.normal), offer: brief(best.offer) },
    nonbio_hint: nonbio,
  };
}

// Preis-Hinweis nach dem Speichern eines Bons. Verglichen wird nur, was belastbar ist:
// bestätigte Menge (Grundpreis), gleiche Variante oder freigegebene Gruppenmitglieder, bei
// Bio-Pflicht nur Bio, nur frische Preise. Unbekannte Menge, Bio-Abweichung oder ungetestete
// Alternativen erzeugen keinen "günstiger"-Hinweis. Schwellen wie zuvor: > 5 Cent und > 3 %
// (bezogen auf die gleiche Menge wie die eben gekaufte Packung), maximal fünf Hinweise.
async function findPriceAlerts(env, receiptId, storeId) {
  const items = (
    await env.DB.prepare(
      `SELECT i.id, i.product_id, i.quantity, i.unit_price_cents, i.total_price_cents, i.pack_qty, i.pack_unit, i.pack_status,
              COALESCE(p.canonical_name, i.name) AS display_name, p.brand, p.bio_status
       FROM items i LEFT JOIN products p ON p.id = i.product_id
       WHERE i.receipt_id = ? AND i.product_id IS NOT NULL AND (i.item_type IS NULL OR i.item_type = 'product')`
    )
      .bind(receiptId)
      .all()
  ).results;
  const now = new Date();
  const alerts = [];
  for (const it of items) {
    if (it.pack_status !== "bestaetigt") continue;
    const weighed = !Number.isInteger(it.quantity);
    const ownPackCents = weighed ? it.unit_price_cents : it.unit_price_cents != null ? it.unit_price_cents : it.quantity > 0 ? Math.round(it.total_price_cents / it.quantity) : null;
    const ownQty = weighed ? 1 : it.pack_qty;
    const ownUnit = weighed ? "kg" : it.pack_unit;
    const own = ownPackCents != null ? basePrice(ownPackCents, ownQty, ownUnit) : null;
    if (!own) continue;
    const ownBase = toBase(ownQty, ownUnit);

    // Kandidaten: dieselbe Variante (immer identisch) plus freigegebene Mitglieder ihrer Gruppen.
    const contexts = new Map(); // product_id -> { member, group }
    contexts.set(it.product_id, { member: { approval: "identisch", bio_status: it.bio_status }, group: { base_unit: own.unit, require_bio: 0 } });
    const groups = (
      await env.DB.prepare(
        `SELECT g.id, g.name, g.base_unit, g.require_bio FROM product_group_members m JOIN product_groups g ON g.id = m.group_id
         WHERE m.product_id = ? AND g.active = 1 AND m.approval IN ('identisch', 'gleichwertig_freigegeben')`
      )
        .bind(it.product_id)
        .all()
    ).results;
    for (const g of groups) {
      if (g.base_unit !== own.unit) continue;
      if (g.require_bio && effectiveBio(it.bio_status, it.display_name, it.brand) !== "ja") continue;
      const ms = (
        await env.DB.prepare(
          `SELECT m.product_id, m.approval, p.bio_status FROM product_group_members m JOIN products p ON p.id = m.product_id WHERE m.group_id = ?`
        )
          .bind(g.id)
          .all()
      ).results;
      for (const m of ms) if (!contexts.has(m.product_id) || g.require_bio) contexts.set(m.product_id, { member: m, group: g, via: g.name });
    }
    const pts = await loadPricePoints(env, [...contexts.keys()]);
    const names = new Map(
      (await env.DB.prepare(`SELECT id, canonical_name, brand FROM products WHERE id IN (${[...contexts.keys()].map(() => "?").join(",")})`).bind(...contexts.keys()).all()).results.map((r) => [r.id, r])
    );

    let best = null;
    for (const p of pts) {
      if (p.store_id === storeId) continue;
      const ctx = contexts.get(p.product_id);
      const nm = names.get(p.product_id);
      const ev = evaluatePoint({ ...p, name: nm?.canonical_name, brand: nm?.brand }, ctx.member, ctx.group, now);
      if (!ev.counts || ev.base_price == null || p.is_offer) continue;
      const otherPackCents = Math.round(ev.base_price * ownBase.amount * 100);
      const diff = ownPackCents - otherPackCents;
      if (!best || Math.abs(diff) > Math.abs(best.diff)) best = { storeName: p.store_name, otherPackCents, diff, via: ctx.via || null };
    }
    if (!best) continue;
    const diffAbs = Math.abs(best.diff);
    const pct = best.otherPackCents ? (diffAbs / best.otherPackCents) * 100 : 0;
    if (diffAbs < 5 || pct < 3) continue;
    alerts.push({
      item_name: it.display_name,
      current_price: fromCents(ownPackCents),
      compare_store: best.storeName,
      compare_price: fromCents(best.otherPackCents),
      direction: best.diff > 0 ? "teurer" : "günstiger",
      diff_amount: fromCents(diffAbs),
      diff_percent: Math.round(pct),
      via_group: best.via,
    });
  }
  alerts.sort((a, b) => b.diff_amount - a.diff_amount);
  return alerts.slice(0, 5);
}

// ---------- V2 Lieferung 3: Einstellungen und Einkaufsoptimierung --------------------------
const SETTING_DEFAULTS = { base_store_id: null, min_saving_per_visit: 5, max_markets: 3, cycle_days: 14, stale_days: 60, nonbio_hint_percent: 25 };
const SETTING_RANGES = {
  min_saving_per_visit: [0, 100],
  max_markets: [1, 6],
  cycle_days: [1, 90],
  stale_days: [7, 365],
  nonbio_hint_percent: [5, 90],
};

async function loadSettings(env) {
  const rows = (await env.DB.prepare(`SELECT key, value FROM settings`).all()).results;
  const s = { ...SETTING_DEFAULTS };
  for (const r of rows) {
    if (r.key === "base_store_id") s.base_store_id = parseInt(r.value, 10) || null;
    else if (r.key in SETTING_RANGES) s[r.key] = parseFloat(r.value);
  }
  if (!s.base_store_id) {
    // Standard: der Markt mit den meisten Bons.
    const top = await env.DB.prepare(
      `SELECT s.id FROM stores s JOIN receipts r ON r.store_id = s.id WHERE s.merged_into_id IS NULL GROUP BY s.id ORDER BY COUNT(*) DESC LIMIT 1`
    ).first();
    s.base_store_id = top ? top.id : null;
  }
  return s;
}

// ---------- Einkaufszettel -> Einkaufsplan (Handschrift lesen, Produkte suchen, Märkte vergleichen) ----
// Typische Einkaufsmenge je Produkt (kg/l/Stück) aus bestätigten Packungen der Bons.
async function loadRefAmounts(env, ids, now = new Date()) {
  const refs = new Map();
  if (!ids.length) return refs;
  const ph = (arr) => arr.map(() => "?").join(",");
  const packRows = [];
  for (const part of chunk(ids)) {
    const res = await env.DB.prepare(
      `SELECT i.product_id, i.quantity, i.pack_qty, i.pack_unit, r.purchase_date
       FROM items i JOIN receipts r ON r.id = i.receipt_id
       WHERE i.product_id IN (${ph(part)}) AND i.pack_status = 'bestaetigt' AND i.pack_qty > 0
         AND (i.item_type IS NULL OR i.item_type = 'product') AND r.purchase_date IS NOT NULL
       ORDER BY r.purchase_date DESC, i.id DESC`
    )
      .bind(...part)
      .all();
    packRows.push(...res.results);
  }
  const cutoff = new Date(now.getTime() - 365 * 86400000).toISOString().slice(0, 10);
  const byProd = new Map();
  for (const r of packRows) {
    if (!byProd.has(r.product_id)) byProd.set(r.product_id, []);
    byProd.get(r.product_id).push(r);
  }
  for (const [pid, rows] of byProd) {
    const weighed = (r) => !Number.isInteger(r.quantity);
    const toAmount = (r) => {
      if (weighed(r)) return { amount: r.quantity, unit: "kg" };
      const b = toBase(r.pack_qty, r.pack_unit);
      return b ? { amount: b.amount * r.quantity, unit: b.unit } : null;
    };
    const recent = rows.filter((r) => r.purchase_date >= cutoff);
    const use = recent.length ? recent : rows;
    const first = toAmount(use[0]);
    if (!first) continue;
    const amounts = use.map(toAmount).filter((a) => a && a.unit === first.unit).map((a) => a.amount);
    refs.set(pid, { unit: first.unit, amount: medianOf(amounts), weighed: weighed(use[0]) });
  }
  return refs;
}

// ---------- Einkaufszettel -> Einkaufsplan ----------------------------------------------------
async function llmMatchGroups(env, texts, groupNames) {
  if (!texts.length) return {};
  const prompt =
    `Ordne jeden Eintrag eines handgeschriebenen deutschen Einkaufszettels einer Warengruppe aus dieser Liste zu: ${JSON.stringify(groupNames)}. ` +
    `Wähle nur, wenn der Eintrag eindeutig zu einer Gruppe gehört (z. B. "Frischkäse" gehört NICHT zu "Quark"); sonst null. ` +
    `Einträge: ${JSON.stringify(texts)}\n` +
    `Antworte NUR mit JSON: {"matches": [{"text": "...", "group": "<genauer Gruppenname oder null>"}]}`;
  try {
    const result = await env.AI.run(VISION_MODEL, { messages: [{ role: "user", content: prompt }], max_tokens: 800 });
    const parsed = parseJsonFromModelText(result?.response);
    const out = {};
    for (const m of parsed?.matches || []) if (m && typeof m.text === "string" && groupNames.includes(m.group)) out[m.text] = m.group;
    return out;
  } catch {
    return {};
  }
}

async function computeShoppingPlan(env, rawLines) {
  const settings = await loadSettings(env);
  const now = new Date();
  const lines = rawLines.slice(0, 60).map((l) => parseLine(l)).filter((l) => l.text);
  if (!lines.length) return { lines: [], stores: [], plan: { stores: [] }, unresolved: [] };

  const groups = (await env.DB.prepare(`SELECT id, name, base_unit, require_bio FROM product_groups WHERE active = 1`).all()).results;
  const gById = new Map(groups.map((g) => [g.id, g]));
  const members = (
    await env.DB.prepare(
      `SELECT m.group_id, m.product_id, m.approval, p.canonical_name, p.brand, p.bio_status
       FROM product_group_members m JOIN products p ON p.id = m.product_id`
    ).all()
  ).results.filter((m) => gById.has(m.group_id));
  const membersByGroup = new Map();
  const groupsOfProduct = new Map();
  for (const m of members) {
    if (!membersByGroup.has(m.group_id)) membersByGroup.set(m.group_id, []);
    membersByGroup.get(m.group_id).push(m);
    if (!groupsOfProduct.has(m.product_id)) groupsOfProduct.set(m.product_id, []);
    groupsOfProduct.get(m.product_id).push(m.group_id);
  }
  // Kaufhäufigkeit (12 Monate) als Gewicht für "welches Produkt ist das übliche?"
  const weights = new Map(
    (
      await env.DB.prepare(
        `SELECT i.product_id, COUNT(DISTINCT r.purchase_date) AS n FROM items i JOIN receipts r ON r.id = i.receipt_id
         WHERE r.purchase_date >= date('now', '-365 day') AND i.product_id IS NOT NULL GROUP BY i.product_id`
      ).all()
    ).results.map((r) => [r.product_id, r.n])
  );
  const nameOf = new Map();
  for (const m of members) nameOf.set(m.product_id, m);
  const productRows = [];
  const seenP = new Set();
  for (const m of members) {
    if (seenP.has(m.product_id)) continue;
    seenP.add(m.product_id);
    productRows.push({ id: m.product_id, name: m.canonical_name, weight: weights.get(m.product_id) || 0, groupIds: groupsOfProduct.get(m.product_id) || [] });
  }
  const extra = (
    await env.DB.prepare(
      `SELECT p.id, p.canonical_name FROM products p WHERE p.id IN (SELECT DISTINCT i.product_id FROM items i JOIN receipts r ON r.id = i.receipt_id WHERE r.purchase_date >= date('now', '-365 day') AND i.product_id IS NOT NULL)`
    ).all()
  ).results;
  for (const p of extra) if (!seenP.has(p.id)) { seenP.add(p.id); productRows.push({ id: p.id, name: p.canonical_name, weight: weights.get(p.id) || 0, groupIds: [] }); }
  const catalog = buildCatalog(groups.map((g) => ({ id: g.id, name: g.name })), productRows);

  // 1. Zuordnung (deterministisch), 2. Rest über das Modell
  for (const l of lines) l.match = matchLine(l.text, catalog);
  const open = lines.filter((l) => l.match.type === "none");
  if (open.length) {
    const llm = await llmMatchGroups(env, open.map((l) => l.text), groups.map((g) => g.name));
    for (const l of open) {
      const gname = llm[l.text];
      const g = gname ? groups.find((x) => x.name === gname) : null;
      if (g) l.match = { type: "group", id: g.id, name: g.name, viaModel: true };
    }
  }

  // Referenzprodukt je Zeile (bestimmt die Einkaufsmenge)
  const refCandidates = new Set();
  for (const l of lines) {
    if (l.match.type === "product") refCandidates.add(l.match.id);
    const gids = l.match.type === "group" ? [l.match.id] : l.match.type === "product" ? l.match.groupIds : [];
    for (const gid of gids) for (const m of membersByGroup.get(gid) || []) refCandidates.add(m.product_id);
  }
  const refs = await loadRefAmounts(env, [...refCandidates], now);
  const candIds = [...refCandidates];
  const points = await loadPricePoints(env, candIds);
  const pointsByProduct = new Map();
  for (const p of points) {
    if (!pointsByProduct.has(p.product_id)) pointsByProduct.set(p.product_id, []);
    pointsByProduct.get(p.product_id).push(p);
  }
  const storeNames = new Map(points.map((p) => [p.store_id, p.store_name]));
  const round2 = (x) => Math.round(x * 100) / 100;

  const out = [];
  for (const l of lines) {
    const res = { text: l.text, qty: l.qty, bio: l.bio, match: l.match.type === "none" ? null : { type: l.match.type, name: l.match.name, via_model: !!l.match.viaModel }, stores: {}, hints: [], reference: null };
    out.push(res);
    if (l.match.type === "none") continue;
    const gids = l.match.type === "group" ? [l.match.id] : l.match.groupIds;
    const refProductId = l.match.type === "product" ? l.match.id : null;
    // Referenzprodukt: genanntes Produkt, sonst das am häufigsten gekaufte Mitglied mit bekannter Menge
    let ref = null;
    const cands = [];
    for (const gid of gids) for (const m of membersByGroup.get(gid) || []) cands.push({ m, gid });
    const group = gids.length ? gById.get(gids[0]) : null;
    const wantUnit = group ? group.base_unit : refProductId && refs.get(refProductId) ? refs.get(refProductId).unit : null;
    const pickRef = (pid) => (refs.has(pid) && (!wantUnit || refs.get(pid).unit === wantUnit) ? { pid, ...refs.get(pid) } : null);
    if (refProductId) ref = pickRef(refProductId);
    if (!ref) {
      const sorted = [...new Set(cands.map((c) => c.m.product_id))].sort((a, b) => (weights.get(b) || 0) - (weights.get(a) || 0));
      for (const pid of sorted) { ref = pickRef(pid); if (ref) break; }
    }
    if (!ref && !group) { res.note = "Keine Preise oder Gruppe gefunden"; continue; }
    if (!ref) { res.note = "Typische Menge unbekannt – Menge bei einem Produkt der Gruppe bestätigen"; }
    res.reference = ref ? { product_id: ref.pid, name: (nameOf.get(ref.pid) || {}).canonical_name || null, amount: round2(ref.amount), unit: ref.unit } : null;
    const bioWanted = l.bio || (group && group.require_bio);
    const gctx = group ? { base_unit: group.base_unit, require_bio: bioWanted ? 1 : 0 } : { base_unit: ref ? ref.unit : null, require_bio: bioWanted ? 1 : 0 };
    // Optionen (zählen) und Vorschläge (noch nicht freigegeben) je Markt
    const best = {}; const exact = {}; const suggestions = []; const nonbio = []; const baseOnly = {}; const statuses = {};
    const allCands = [];
    if (refProductId) allCands.push({ pid: refProductId, approval: "identisch", bio_status: (nameOf.get(refProductId) || {}).bio_status, name: (nameOf.get(refProductId) || {}).canonical_name || l.match.name, brand: (nameOf.get(refProductId) || {}).brand });
    for (const c of cands) if (c.m.product_id !== refProductId) allCands.push({ pid: c.m.product_id, approval: c.m.approval, bio_status: c.m.bio_status, name: c.m.canonical_name, brand: c.m.brand });
    // ist das gewünschte Produkt selbst nicht Mitglied, zählt es als "identisch"
    for (const c of allCands) {
      for (const pt of pointsByProduct.get(c.pid) || []) {
        const member = { approval: c.approval, bio_status: c.bio_status };
        const ev = evaluatePoint({ ...pt, name: c.name, brand: c.brand }, member, gctx, now, settings.stale_days);
        if (!ev.counts) {
          const k = ev.status === "nicht vergleichbar" && ev.detail ? ev.detail : ev.status;
          statuses[k] = (statuses[k] || 0) + 1;
        }
        const amount = ref ? ref.amount * l.qty : null;
        if (ev.counts && ev.base_price != null && ref) {
          const opt = { product_id: c.pid, name: c.name, store_id: pt.store_id, price: fromCents(pt.price_cents), pack_qty: pt.pack_qty, pack_unit: pt.pack_unit, base_price: ev.base_price, base_unit: ev.base_unit, price_eq: round2(ev.base_price * amount), is_ref: c.pid === refProductId, is_offer: !!pt.is_offer, observed_at: pt.observed_at, source: pt.source };
          if (!best[pt.store_id] || opt.price_eq < best[pt.store_id].price_eq) best[pt.store_id] = opt;
          if (c.pid === refProductId && (!exact[pt.store_id] || opt.price_eq < exact[pt.store_id].price_eq)) exact[pt.store_id] = opt;
        } else if (!ref && ev.counts && ev.base_price != null) {
          // Menge unbekannt: nur Grundpreis (€/kg, €/l, €/Stück) je Markt zeigen, keine Summe.
          if (!baseOnly[pt.store_id] || ev.base_price < baseOnly[pt.store_id].base_price) baseOnly[pt.store_id] = { name: c.name, base_price: ev.base_price, base_unit: ev.base_unit, price: fromCents(pt.price_cents) };
        } else if (ref && !ev.counts && ev.base_price != null) {
          if (ev.bio_blocked) {
            const alt = evaluatePoint({ ...pt, name: c.name, brand: c.brand }, member, { ...gctx, require_bio: 0 }, now, settings.stale_days);
            if (alt.counts) nonbio.push({ name: c.name, store_id: pt.store_id, base_price: alt.base_price, base_unit: alt.base_unit, price_eq: round2(alt.base_price * amount), detail: ev.detail });
          } else if (ev.status === "nicht vergleichbar" && /Freigabe unklar/.test(ev.detail || "") || ev.status === "Geschmackstest offen") {
            const alt = evaluatePoint({ ...pt, name: c.name, brand: c.brand }, { ...member, approval: "gleichwertig_freigegeben" }, gctx, now, settings.stale_days);
            if (alt.counts) suggestions.push({ name: c.name, store_id: pt.store_id, base_price: alt.base_price, base_unit: alt.base_unit, price_eq: round2(alt.base_price * amount), approval: c.approval });
          }
        }
      }
    }
    res.stores = best;
    res.exact = exact;
    res.base_only = baseOnly;
    if (!Object.keys(best).length && !res.note) {
      const why = Object.entries(statuses).map(([k, n]) => `${k} (${n})`).join(", ");
      res.note = why ? `Noch nicht vergleichbar: ${why}` : "Noch keine Preise bekannt";
    }
    res._suggestions = suggestions;
    res._nonbio = nonbio;
  }

  // Märkte: Abdeckung und Summen
  const priced = out.map((r, i) => (Object.keys(r.stores).length ? i : -1)).filter((i) => i >= 0);
  const storeIds = new Set();
  for (const i of priced) for (const sid of Object.keys(out[i].stores)) storeIds.add(Number(sid));
  const stores = [];
  for (const sid of storeIds) {
    const covered = priced.filter((i) => out[i].stores[sid]);
    const total = covered.reduce((s, i) => s + out[i].stores[sid].price_eq, 0);
    const exactTotal = priced.filter((i) => out[i].exact && out[i].exact[sid]).length;
    // Vergleichssumme: fehlende Positionen zum günstigsten bekannten Preis anderswo (nur zum fairen Ranking)
    const missingIdx = priced.filter((i) => !out[i].stores[sid]);
    const est = total + missingIdx.reduce((s, i) => s + Math.min(...Object.values(out[i].stores).map((o) => o.price_eq)), 0);
    stores.push({ store_id: sid, name: storeNames.get(sid) || `Markt ${sid}`, covered: covered.length, of: priced.length, total: round2(total), total_est: round2(est), missing: missingIdx.map((i) => out[i].text), exact_count: exactTotal });
  }
  const need = Math.ceil(priced.length * 0.8);
  const qualified = stores.filter((s) => s.covered >= need);
  const pool = qualified.length ? qualified : stores;
  pool.sort((a, b) => (qualified.length ? 0 : b.covered - a.covered) || a.total_est - b.total_est);
  const primary = pool[0] || null;
  stores.sort((a, b) => a.total_est - b.total_est);

  let plan = { stores: [], total_saving: 0, hints: [] };
  if (primary) {
    const items = priced.map((i) => ({ key: i, perCycle: 1, prices: Object.fromEntries(Object.entries(out[i].stores).map(([sid, o]) => [sid, o.price_eq])) }));
    const opt = optimize({ items, baseStoreId: primary.store_id, minSaving: settings.min_saving_per_visit, maxStores: settings.max_markets, mode: "few_visits" });
    const planStores = opt.chosen.map((sid) => ({ store_id: sid, name: storeNames.get(sid), is_primary: sid === primary.store_id, items: [], sum: 0, saving: round2(opt.perStore[sid].saving) }));
    const byId = new Map(planStores.map((s) => [s.store_id, s]));
    for (const i of priced) {
      const a = opt.assignment[i];
      const target = byId.get(a.store);
      const o = out[i].stores[a.store] || out[i].stores[primary.store_id];
      const entry = { line: i, text: out[i].text, qty: out[i].qty, option: o || null, saving: round2(a.saving), note: null };
      if (!o) {
        let cheapest = null;
        for (const [sid, opt2] of Object.entries(out[i].stores)) if (!cheapest || opt2.price_eq < cheapest.price_eq) cheapest = { ...opt2, store_name: storeNames.get(Number(sid)) };
        entry.note = `Im Basismarkt kein Preis bekannt – bekannt: ${cheapest.store_name}`;
        entry.elsewhere = cheapest;
      }
      target.items.push(entry);
      if (o) target.sum += o.price_eq;
    }
    for (const s of planStores) s.sum = round2(s.sum);
    // Einzelhinweise: deutlich günstiger anderswo (unterhalb der Besuchsschwelle)
    const hints = [];
    for (const i of priced) {
      const a = opt.assignment[i];
      const at = out[i].stores[a.store] || out[i].stores[primary.store_id];
      if (!at) continue;
      let cheapest = null;
      for (const [sid, o] of Object.entries(out[i].stores)) if (!cheapest || o.price_eq < cheapest.price_eq) cheapest = { ...o, store_id: Number(sid) };
      if (cheapest && cheapest.store_id !== a.store && at.price_eq - cheapest.price_eq >= 0.5 && (at.price_eq - cheapest.price_eq) / at.price_eq >= 0.2) {
        hints.push({ line: i, text: out[i].text, here: at.price_eq, there_store: storeNames.get(cheapest.store_id), there_name: cheapest.name, there: cheapest.price_eq });
      }
    }
    // Freigegebene Alternative günstiger als das genannte Produkt (z. B. Hausmarke statt Markenquark)
    const alternatives = [];
    for (const i of priced) {
      if (!out[i].match || out[i].match.type !== "product") continue;
      const ex = Object.values(out[i].exact || {}).sort((x, y) => x.price_eq - y.price_eq)[0];
      const alt = Object.values(out[i].stores).sort((x, y) => x.price_eq - y.price_eq)[0];
      if (ex && alt && alt.product_id !== ex.product_id && alt.price_eq <= ex.price_eq - 0.2) {
        alternatives.push({ line: i, text: out[i].text, wanted: ex.name, wanted_store: storeNames.get(ex.store_id), wanted_price: ex.price_eq, alt: alt.name, alt_store: storeNames.get(alt.store_id), alt_price: alt.price_eq });
      }
    }
    // Vorschläge: günstigere, noch nicht freigegebene Alternativen und Nicht-Bio-Hinweise
    const suggestions = [];
    for (const i of priced) {
      const minNow = Math.min(...Object.values(out[i].stores).map((o) => o.price_eq));
      const s = out[i]._suggestions.filter((x) => x.price_eq <= minNow * 0.9).sort((x, y) => x.price_eq - y.price_eq)[0];
      if (s) suggestions.push({ line: i, text: out[i].text, name: s.name, store: storeNames.get(s.store_id), price_eq: s.price_eq, now: minNow, approval: s.approval });
      const nb = out[i]._nonbio.filter((x) => x.price_eq <= minNow * (1 - settings.nonbio_hint_percent / 100)).sort((x, y) => x.price_eq - y.price_eq)[0];
      if (nb) out[i].hints.push({ type: "nonbio", name: nb.name, store: storeNames.get(nb.store_id), price_eq: nb.price_eq, now: minNow, detail: nb.detail });
    }
    plan = { stores: planStores, total_saving: round2(opt.totalSaving), hints, alternatives, suggestions };
  }
  for (const r of out) { delete r._suggestions; delete r._nonbio; }
  return {
    lines: out,
    stores,
    primary: primary ? primary.store_id : null,
    plan,
    unresolved: out.filter((r) => !r.match).map((r) => r.text),
    unpriced: out.filter((r) => r.match && !Object.keys(r.stores).length).map((r) => ({ text: r.text, note: r.note || "Noch kein vergleichbarer Preis (Menge/Preis/Freigabe fehlt)" })),
    settings: { min_saving_per_visit: settings.min_saving_per_visit, max_markets: settings.max_markets },
  };
}

const LIST_PROMPT =
  "This is a photo of a handwritten (or printed) German shopping list. Transcribe every shopping item, one entry per list line. " +
  "Keep the wording as written (e.g. \"Quark\", \"Exquisa Quark Genuss\", \"Bio Möhren\", \"Milch 2x\"). Put a quantity into the text only if written (\"2x Milch\"). " +
  "Ignore crossed-out items, doodles, headings, dates and anything that is not a product. If a word is hard to read, give your best guess. " +
  "Respond with ONLY JSON: {\"items\": [\"Quark\", \"2x Milch\"]}";

async function readShoppingList(env, imageBase64, mediaType) {
  let result;
  try {
    result = await env.AI.run(VISION_MODEL, {
      messages: [{ role: "user", content: [{ type: "text", text: LIST_PROMPT }, { type: "image_url", image_url: { url: `data:${mediaType};base64,${imageBase64}` } }] }],
      max_tokens: 1500,
    });
  } catch (e) {
    throw new Error(`Workers AI error: ${e.message || e}`);
  }
  const parsed = parseJsonFromModelText(result?.response);
  const items = Array.isArray(parsed?.items) ? parsed.items : null;
  if (!items) throw new Error("Der Zettel konnte nicht gelesen werden.");
  return items.map((x) => String(x || "").trim()).filter(Boolean).slice(0, 60);
}

// Liefert je Basisprodukt die Preise je Markt (Euro für die typische Einkaufsmenge), wählt Märkte
// per optimize() und baut daraus pro Markt eine nach Kategorien sortierte Liste.
// scope "stamm": feste Listen für alle aktiven Stammprodukte (Ersparnis je Einkaufszyklus).
// scope "plan": dynamische Empfehlung für den aktuellen Plan (noch nicht gekaufte Artikel mit
// ihrer Menge; Ersparnis für genau diesen Einkauf).
async function computeOptimization(env, mode, scope = "stamm") {
  const settings = await loadSettings(env);
  const now = new Date();
  const ph = (arr) => arr.map(() => "?").join(",");
  const empty = (extra = {}) => ({ mode, scope, settings, stores: [], others: [], totals: {}, uncertain: {}, ...extra });

  const stammAll = await computePlanning(env, 3);
  let planning;
  let planDone = 0;
  if (scope === "plan") {
    const planRows = (await env.DB.prepare(`SELECT product_id, qty, checked FROM plan_items`).all()).results;
    const open = planRows.filter((r) => !r.checked);
    planDone = planRows.length - open.length;
    const stammById = new Map(stammAll.map((p) => [p.product_id, p]));
    planning = open.map((r) => ({
      ...(stammById.get(r.product_id) || { product_id: r.product_id, purchases_12m: 0, typical_quantity: 1, status: null }),
      plan_qty: r.qty,
    }));
  } else {
    planning = stammAll.filter((p) => p.status !== "inaktiv");
  }
  const ids = planning.map((p) => p.product_id);
  if (!ids.length || !settings.base_store_id) return empty({ plan_done: planDone, plan_open: 0 });

  // Referenzmenge je Produkt: typische Einkaufsmenge in kg/l/Stück aus bestätigten Packungen.
  const packRows = (
    await env.DB.prepare(
      `SELECT i.product_id, i.quantity, i.pack_qty, i.pack_unit, r.purchase_date
       FROM items i JOIN receipts r ON r.id = i.receipt_id
       WHERE i.product_id IN (${ph(ids)}) AND i.pack_status = 'bestaetigt' AND i.pack_qty > 0
         AND (i.item_type IS NULL OR i.item_type = 'product') AND r.purchase_date IS NOT NULL
       ORDER BY r.purchase_date DESC, i.id DESC`
    )
      .bind(...ids)
      .all()
  ).results;
  const refs = new Map();
  const cutoff = new Date(now.getTime() - 365 * 86400000).toISOString().slice(0, 10);
  const byProd = new Map();
  for (const r of packRows) {
    if (!byProd.has(r.product_id)) byProd.set(r.product_id, []);
    byProd.get(r.product_id).push(r);
  }
  for (const [pid, rows] of byProd) {
    const weighed = (r) => !Number.isInteger(r.quantity);
    const toAmount = (r) => {
      if (weighed(r)) return { amount: r.quantity, unit: "kg" };
      const b = toBase(r.pack_qty, r.pack_unit);
      return b ? { amount: b.amount * r.quantity, unit: b.unit } : null;
    };
    const recent = rows.filter((r) => r.purchase_date >= cutoff);
    const use = recent.length ? recent : rows;
    const first = toAmount(use[0]);
    if (!first) continue;
    const amounts = use.map(toAmount).filter((a) => a && a.unit === first.unit).map((a) => a.amount);
    refs.set(pid, { unit: first.unit, amount: medianOf(amounts), weighed: weighed(use[0]) });
  }

  // Gruppen: freigegebene Mitglieder (zählen) und Geschmackstest-Kandidaten (nur Hinweis).
  const groups = (await env.DB.prepare(`SELECT id, name, base_unit, require_bio FROM product_groups WHERE active = 1`).all()).results;
  const gById = new Map(groups.map((g) => [g.id, g]));
  const allMembers = (
    await env.DB.prepare(
      `SELECT m.group_id, m.product_id, m.approval, p.canonical_name, p.brand, p.bio_status
       FROM product_group_members m JOIN products p ON p.id = m.product_id
       WHERE m.approval IN ('identisch', 'gleichwertig_freigegeben', 'test_offen')`
    ).all()
  ).results.filter((m) => gById.has(m.group_id));
  const membersByGroup = new Map();
  const testByGroup = new Map();
  const groupsOfProduct = new Map();
  for (const m of allMembers) {
    const target = m.approval === "test_offen" ? testByGroup : membersByGroup;
    if (!target.has(m.group_id)) target.set(m.group_id, []);
    target.get(m.group_id).push(m);
    if (m.approval !== "test_offen") {
      if (!groupsOfProduct.has(m.product_id)) groupsOfProduct.set(m.product_id, []);
      groupsOfProduct.get(m.product_id).push(m.group_id);
    }
  }

  const cand = new Set(ids);
  for (const pid of ids) {
    for (const gid of groupsOfProduct.get(pid) || []) {
      for (const m of membersByGroup.get(gid) || []) cand.add(m.product_id);
      for (const m of testByGroup.get(gid) || []) cand.add(m.product_id);
    }
  }
  const candIds = [...cand];
  const info = new Map();
  for (const part of chunk(candIds)) {
    const res = await env.DB.prepare(`SELECT id, canonical_name, brand, category, bio_status FROM products WHERE id IN (${ph(part)})`).bind(...part).all();
    for (const r of res.results) info.set(r.id, r);
  }
  const points = await loadPricePoints(env, candIds);
  const pointsByProduct = new Map();
  for (const p of points) {
    if (!pointsByProduct.has(p.product_id)) pointsByProduct.set(p.product_id, []);
    pointsByProduct.get(p.product_id).push(p);
  }

  const items = [];
  const detail = new Map();
  for (const p of planning) {
    const ref = refs.get(p.product_id);
    const own = info.get(p.product_id);
    // factor: Vielfaches der typischen Einkaufsmenge (Plan) bzw. erwartete Käufe je Zyklus (feste Listen)
    const factor =
      scope === "plan"
        ? ref && ref.weighed
          ? 1
          : p.plan_qty != null
            ? p.plan_qty / Math.max(1, p.typical_quantity || 1)
            : 1
        : (p.purchases_12m / 365) * settings.cycle_days;
    const d = { p, ref, perStore: new Map(), own, factor, tests: [], nonbio: [] };
    detail.set(p.product_id, d);
    if (!ref || !(ref.amount > 0)) continue;
    const ctxs = [{ pid: p.product_id, member: { approval: "identisch", bio_status: own.bio_status }, group: { base_unit: ref.unit, require_bio: 0 }, via: null }];
    const testCtxs = [];
    for (const gid of groupsOfProduct.get(p.product_id) || []) {
      const g = gById.get(gid);
      if (g.base_unit !== ref.unit) continue;
      if (g.require_bio && effectiveBio(own.bio_status, own.canonical_name, own.brand) !== "ja") continue;
      for (const m of membersByGroup.get(gid) || []) if (m.product_id !== p.product_id) ctxs.push({ pid: m.product_id, member: m, group: g, via: g.name });
      for (const m of testByGroup.get(gid) || []) testCtxs.push({ pid: m.product_id, member: m, group: g, via: g.name });
    }
    for (const ctx of ctxs) {
      const nm = info.get(ctx.pid);
      for (const pt of pointsByProduct.get(ctx.pid) || []) {
        if (pt.is_offer) continue; // Angebote gehören nicht in feste Listen
        const ptx = { ...pt, name: nm?.canonical_name, brand: nm?.brand };
        const ev = evaluatePoint(ptx, ctx.member, ctx.group, now, settings.stale_days);
        if (ev.bio_blocked) {
          // Bio bevorzugt: Nicht-Bio nur als Hinweis (nie in die Ersparnis)
          const alt = evaluatePoint(ptx, ctx.member, { ...ctx.group, require_bio: 0 }, now, settings.stale_days);
          if (alt.counts && alt.base_price != null) d.nonbio.push({ store_id: pt.store_id, variant_name: nm?.canonical_name, base_price: alt.base_price, base_unit: alt.base_unit, detail: ev.detail });
        }
        if (!ev.counts || ev.base_price == null) continue;
        const cur = d.perStore.get(pt.store_id);
        if (!cur || ev.base_price < cur.base_price) {
          d.perStore.set(pt.store_id, { store_id: pt.store_id, base_price: ev.base_price, base_unit: ev.base_unit, price_eq: ev.base_price * ref.amount, point: pt, product_id: ctx.pid, variant_name: nm?.canonical_name, via_group: ctx.via });
        }
      }
    }
    // Geschmackstest-Kandidaten: nur als Hinweis, nie in die Ersparnis.
    for (const ctx of testCtxs) {
      const nm = info.get(ctx.pid);
      for (const pt of pointsByProduct.get(ctx.pid) || []) {
        if (pt.is_offer) continue;
        const ev = evaluatePoint({ ...pt, name: nm?.canonical_name, brand: nm?.brand }, ctx.member, ctx.group, now, settings.stale_days);
        if (ev.status !== "Geschmackstest offen" || ev.base_price == null) continue;
        d.tests.push({ store_id: pt.store_id, variant_name: nm?.canonical_name, base_price: ev.base_price, base_unit: ev.base_unit });
      }
    }
    const prices = {};
    for (const [sid, v] of d.perStore) prices[sid] = v.price_eq;
    items.push({ key: p.product_id, perCycle: factor, prices });
  }

  const params = { baseStoreId: settings.base_store_id, minSaving: settings.min_saving_per_visit, maxStores: settings.max_markets, mode };
  const result = optimize({ items, ...params });

  const allStores = new Set();
  for (const it of items) for (const s of Object.keys(it.prices)) allStores.add(Number(s));
  const storeIds = [...new Set([...allStores, settings.base_store_id, ...[...detail.values()].flatMap((d) => [...d.tests.map((t) => t.store_id), ...d.nonbio.map((t) => t.store_id)])])];
  const storeNames = new Map(
    (await env.DB.prepare(`SELECT id, name, address, chain_name FROM stores WHERE id IN (${ph(storeIds)})`).bind(...storeIds).all()).results.map((r) => [r.id, { ...r, name: storeLabel(r.name, r.address, r.chain_name) }])
  );
  const others = [];
  for (const sid of allStores) {
    if (sid === settings.base_store_id || result.chosen.includes(sid)) continue;
    // Ersparnis, wenn dieser Markt allein zum Basismarkt dazukäme (Preise auf {Basis, sid} beschränkt)
    const reduced = items.map((it) => ({ ...it, prices: Object.fromEntries(Object.entries(it.prices).filter(([k]) => Number(k) === settings.base_store_id || Number(k) === sid)) }));
    const r = optimize({ items: reduced, ...params, maxStores: 2, mode: "max_saving" });
    others.push({ store_id: sid, name: storeNames.get(sid)?.name, saving_per_cycle: Math.round(r.totalSaving * 100) / 100, worth: r.totalSaving >= settings.min_saving_per_visit });
  }
  others.sort((a, b) => b.saving_per_cycle - a.saving_per_cycle);

  const stores = result.chosen.map((sid) => ({
    store_id: sid,
    name: storeNames.get(sid)?.name,
    address: storeNames.get(sid)?.address,
    is_base: sid === settings.base_store_id,
    items: [],
    savings_per_cycle: 0,
    sum_known: 0,
    unknown_count: 0,
    price_oldest: null,
  }));
  const storeById = new Map(stores.map((s) => [s.store_id, s]));
  const uncertain = { no_quantity: 0, no_base_price: 0, stale_or_missing_everywhere: 0 };
  let allInBase = 0;
  let openTests = 0;
  let openNonBio = 0;
  for (const p of planning) {
    const d = detail.get(p.product_id);
    const a = result.assignment[p.product_id];
    const notes = [];
    let target = storeById.get(settings.base_store_id);
    let line = null;
    if (!d.ref) {
      notes.push("Menge fehlt – nicht optimierbar");
      uncertain.no_quantity++;
    } else if (a) {
      const baseEntry = d.perStore.get(settings.base_store_id);
      if (!baseEntry) {
        notes.push("Preis im Basismarkt unbekannt oder veraltet");
        uncertain.no_base_price++;
      } else {
        allInBase += baseEntry.price_eq * d.factor;
      }
      const chosenEntry = d.perStore.get(a.store);
      if (chosenEntry && storeById.has(a.store)) {
        target = storeById.get(a.store);
        line = chosenEntry;
      } else if (baseEntry) {
        line = baseEntry;
      }
      if (!line) uncertain.stale_or_missing_everywhere++;
      if (line && line.via_group && line.product_id !== p.product_id) notes.push(`Alternative (freigegeben): ${line.variant_name}`);
    }
    // Ohne gültigen Preis: zuletzt bekannten Preis dieses Marktes nur ANZEIGEN (nie in die
    // Ersparnis rechnen), damit die Liste nicht leer wirkt.
    let pack = line ? line.point : null;
    if (!pack) {
      const fb = (pointsByProduct.get(p.product_id) || []).filter((x) => x.store_id === target.store_id).sort((x, y) => (y.observed_at > x.observed_at ? 1 : -1))[0];
      if (fb) {
        pack = fb;
        notes.push(`Preis nicht mehr aktuell (zuletzt ${fb.observed_at.slice(8, 10)}.${fb.observed_at.slice(5, 7)}.${fb.observed_at.slice(0, 4)})`);
      }
    }
    // Offener Geschmackstest, der günstiger wäre als die gewählte Zeile.
    let testHint = null;
    const cheapest = d.tests.filter((t) => !line || t.base_price < line.base_price).sort((x, y) => x.base_price - y.base_price)[0];
    if (cheapest) {
      testHint = { variant_name: cheapest.variant_name, store_name: storeNames.get(cheapest.store_id)?.name, base_price: cheapest.base_price, base_unit: cheapest.base_unit };
      openTests++;
    }
    let nonbioHint = null;
    const nb = d.nonbio.filter((x) => !line || x.base_price <= line.base_price * (1 - settings.nonbio_hint_percent / 100)).sort((x, y) => x.base_price - y.base_price)[0];
    if (nb) {
      nonbioHint = { variant_name: nb.variant_name, store_name: storeNames.get(nb.store_id)?.name, base_price: nb.base_price, base_unit: nb.base_unit, percent_cheaper: line ? Math.round(((line.base_price - nb.base_price) / line.base_price) * 100) : null, detail: nb.detail };
      openNonBio++;
    }
    const expected = line && d.ref ? Math.round(line.price_eq * d.factor * 100) / 100 : null;
    if (expected != null) target.sum_known += expected;
    else target.unknown_count++;
    if (line && line.point.observed_at && (!target.price_oldest || line.point.observed_at < target.price_oldest)) target.price_oldest = line.point.observed_at;
    target.items.push({
      product_id: p.product_id,
      name: d.own.canonical_name,
      brand: d.own.brand,
      category: d.own.category,
      quantity: scope === "plan" ? (p.plan_qty != null ? p.plan_qty : null) : d.ref && d.ref.weighed ? null : p.typical_quantity,
      amount: d.ref ? Math.round(d.ref.amount * (scope === "plan" ? d.factor : 1) * 1000) / 1000 : null,
      amount_unit: d.ref ? d.ref.unit : null,
      variant_name: line ? line.variant_name : null,
      pack_qty: pack ? pack.pack_qty : null,
      pack_unit: pack ? pack.pack_unit : null,
      price: pack ? fromCents(pack.price_cents) : null,
      base_price: line ? line.base_price : null,
      base_unit: line ? line.base_unit : null,
      price_date: pack ? pack.observed_at : null,
      price_source: pack ? pack.source : null,
      expected_price: expected,
      saving_per_cycle: a ? Math.round(a.saving * 100) / 100 : 0,
      status: p.status || null,
      test_hint: testHint,
      nonbio_hint: nonbioHint,
      notes,
    });
    if (a && target.store_id === a.store) target.savings_per_cycle += a.saving;
  }
  for (const s of stores) {
    s.savings_per_cycle = Math.round(s.savings_per_cycle * 100) / 100;
    s.sum_known = Math.round(s.sum_known * 100) / 100;
    s.items.sort((x, y) => (x.category || "~").localeCompare(y.category || "~", "de") || x.name.localeCompare(y.name, "de"));
  }
  stores.sort((a, b) => Number(b.is_base) - Number(a.is_base) || b.savings_per_cycle - a.savings_per_cycle);
  return {
    mode,
    scope,
    settings,
    base_store: { id: settings.base_store_id, name: storeNames.get(settings.base_store_id)?.name },
    stores,
    others: others.slice(0, 6),
    plan_open: scope === "plan" ? planning.length : undefined,
    plan_done: scope === "plan" ? planDone : undefined,
    totals: {
      savings_per_cycle: Math.round(result.totalSaving * 100) / 100,
      savings_per_year: Math.round(result.totalSaving * (365 / settings.cycle_days) * 100) / 100,
      all_in_base: Math.round(allInBase * 100) / 100,
      recommended: Math.round((allInBase - result.totalSaving) * 100) / 100,
      products: planning.length,
      with_expected_price: items.filter((it) => Object.keys(it.prices).length).length,
      open_tests: openTests,
      nonbio_hints: openNonBio,
    },
    uncertain,
  };
}

// Stammartikel mit Kaufrhythmus und Fälligkeit (Grundlage für GET /api/planning und die
// Auswahl "aktive Stammprodukte" bei Mengenpflege und Marktpreisen).
async function computePlanning(env, minPurchases) {
  const rows = await env.DB.prepare(
    `SELECT i.product_id, p.canonical_name, p.brand, p.package_size, p.package_unit, p.category,
            r.purchase_date, s.name AS store_name, i.quantity, i.unit_price_cents, i.total_price_cents
     FROM items i
     JOIN receipts r ON r.id = i.receipt_id
     JOIN stores s ON s.id = r.store_id
     JOIN products p ON p.id = i.product_id
     WHERE (i.item_type IS NULL OR i.item_type = 'product') AND r.purchase_date IS NOT NULL`
  ).all();

  const DAY = 86400000;
  const toDay = (d) => Math.floor(Date.parse(d + "T00:00:00Z") / DAY);
  const todayDay = Math.floor(Date.now() / DAY);
  const median = (arr) => {
    const a = [...arr].sort((x, y) => x - y);
    const m = Math.floor(a.length / 2);
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  };
  const mode = (arr) => {
    const counts = new Map();
    arr.forEach((v) => counts.set(v, (counts.get(v) || 0) + 1));
    return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  };

  const byProduct = new Map();
  for (const r of rows.results) {
    if (!byProduct.has(r.product_id)) byProduct.set(r.product_id, []);
    byProduct.get(r.product_id).push(r);
  }

  const STATUS_RANK = { ueberfaellig: 0, bald: 1, ok: 2, inaktiv: 3 };
  const products = [];
  for (const [productId, g] of byProduct) {
    const dates = [...new Set(g.map((x) => x.purchase_date))].sort();
    if (dates.length < minPurchases) continue;
    const days = dates.map(toDay);
    const gaps = days.slice(1).map((d, i) => d - days[i]).filter((x) => x > 0);
    const interval = Math.max(1, median(gaps.length ? gaps : [1]));
    const sinceLast = Math.max(0, todayDay - days[days.length - 1]);
    const ratio = sinceLast / interval;
    const status = ratio > 2.5 ? "inaktiv" : ratio >= 1.2 ? "ueberfaellig" : ratio >= 0.7 ? "bald" : "ok";

    const prices = g
      .map((x) => (x.unit_price_cents != null ? x.unit_price_cents : x.quantity > 0 ? x.total_price_cents / x.quantity : null))
      .filter((v) => v != null && v > 0);
    const mean = prices.length ? prices.reduce((a, b) => a + b, 0) / prices.length : 0;
    const sd = prices.length ? Math.sqrt(prices.reduce((a, b) => a + (b - mean) ** 2, 0) / prices.length) : 0;
    // A wide price spread for the "same" product means it's sold by weight (Obst/Gemüse),
    // so comparing its price across shops isn't meaningful.
    const priceVariable = prices.length >= 3 && mean > 0 && sd / mean > 0.35;

    products.push({
      product_id: productId,
      name: g[0].canonical_name,
      brand: g[0].brand,
      package_size: g[0].package_size,
      package_unit: g[0].package_unit,
      category: g[0].category,
      purchase_count: dates.length,
      purchases_12m: days.filter((d) => todayDay - d <= 365).length,
      first_purchase: dates[0],
      last_purchase: dates[dates.length - 1],
      interval_days: Math.round(interval),
      days_since_last: sinceLast,
      status,
      typical_quantity: mode(g.map((x) => x.quantity)) ?? 1,
      typical_price: prices.length ? Math.round(median(prices)) / 100 : null,
      price_variable: priceVariable,
      usual_store: mode(g.map((x) => x.store_name)),
      _ratio: ratio,
    });
  }
  // Within a status, the most regularly bought items come first — they're the ones a
  // missing item would actually be noticed for.
  products.sort((a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status] || b.purchase_count - a.purchase_count);
  products.forEach((p) => delete p._ratio);
  return products;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    if (method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS });
    }

    const access = await authorize(request, env);
    if (!access) return err("Zugriff verweigert: Zugangsschlüssel fehlt oder ist falsch.", 401);
    if (access === "read" && method !== "GET") return err("Dieser Schlüssel erlaubt nur lesenden Zugriff.", 403);

    try {
      // POST /api/receipts/parse — Phase 1: extract only, no persistence
      if (method === "POST" && path === "/api/receipts/parse") {
        const body = await request.json();
        if (!body.image_base64) return err("image_base64 required", 400);
        const extraction = await enrichExtraction(env, await extractReceipt(env, body.image_base64, body.media_type || "image/jpeg"));

        return json({ extraction });
      }

      // POST /api/receipts/parse-link — digitaler Bon per QR-Code-Link (nur bekannte Anbieter).
      // Weder Link noch PDF werden gespeichert; es zählt nur der gelesene Inhalt.
      if (method === "POST" && path === "/api/receipts/parse-link") {
        const body = await request.json();
        const parsed = parseInvoiceUrl(body.url);
        if (parsed.error) return err(parsed.error, 400);
        let res;
        try {
          res =
            parsed.download === "form-post"
              ? await fetch(parsed.url, { method: "POST", headers: { Accept: "application/pdf", "Content-Type": "application/x-www-form-urlencoded" }, body: "download=TRUE", redirect: "manual", signal: AbortSignal.timeout(15000) })
              : await fetch(parsed.url, { headers: { Accept: "application/pdf" }, redirect: "manual", signal: AbortSignal.timeout(15000) });
        } catch (e) {
          console.log("parse-link fetch failed:", e && e.message);
          return err("Der Bon konnte nicht abgerufen werden (Anbieter nicht erreichbar).", 502, String(e && e.message));
        }
        if (res.status >= 300 && res.status < 400) return err("Der Anbieter leitet auf eine andere Adresse um – das wird aus Sicherheitsgründen nicht verfolgt.", 502);
        if (!res.ok) return err(res.status === 404 ? "Zu diesem Link gibt es keinen Bon (mehr)." : `Der Anbieter hat den Bon abgelehnt (${res.status}).`, 502);
        const bytes = new Uint8Array(await res.arrayBuffer());
        if (bytes.length > 3_000_000) return err("Die Datei ist zu groß.", 413);
        const text = await pdfToText(bytes);
        if (text.replace(/\s/g, "").length < 20) return err("Im Bon wurde kein lesbarer Text gefunden. Speichere ihn als Screenshot und lade den hoch.", 422);
        const extraction = await enrichExtraction(env, await extractReceiptFromText(env, text));
        return json({ extraction, source: parsed.provider });
      }

      // POST /api/receipts/parse-pdf — digitaler Bon als PDF-Datei mit Textebene.
      if (method === "POST" && path === "/api/receipts/parse-pdf") {
        const body = await request.json();
        if (!body.pdf_base64) return err("pdf_base64 required", 400);
        if (body.pdf_base64.length > 4_500_000) return err("Die Datei ist zu groß.", 413);
        const bytes = Uint8Array.from(atob(body.pdf_base64), (c) => c.charCodeAt(0));
        if (String.fromCharCode(...bytes.slice(0, 5)) !== "%PDF-") return err("Das ist keine PDF-Datei.", 400);
        const text = await pdfToText(bytes);
        if (text.replace(/\s/g, "").length < 20) return err("Das PDF enthält keinen lesbaren Text (gescannt?). Lade stattdessen einen Screenshot oder ein Foto hoch.", 422);
        const extraction = await enrichExtraction(env, await extractReceiptFromText(env, text));
        return json({ extraction, source: "pdf" });
      }

      // POST /api/receipts — Phase 2: confirm & persist
      if (method === "POST" && path === "/api/receipts") {
        const body = await request.json();
        if (!body.store_name) return err("store_name required", 400);

        const store = await findOrCreateStore(env, body.store_name, body.store_address, body.store_category, body.chain_name);

        // Soft duplicate check — same store + same date already has a receipt. Warn instead
        // of silently blocking (legitimate repeat same-day visits happen); the caller can
        // resend with confirm_duplicate: true to save anyway. Skipped when date is missing,
        // since many receipts can legitimately share a null date.
        if (body.purchase_date && !body.confirm_duplicate) {
          const existing = await env.DB.prepare(
            `SELECT id, total_amount_cents FROM receipts WHERE store_id = ? AND purchase_date = ?`
          )
            .bind(store.id, body.purchase_date)
            .all();
          if (existing.results.length) {
            return json(
              {
                duplicate_warning: true,
                existing_receipts: existing.results.map((r) => ({
                  id: r.id,
                  total_amount: fromCents(r.total_amount_cents),
                })),
              },
              409
            );
          }
        }

        const receiptRow = await env.DB.prepare(
          `INSERT INTO receipts (store_id, purchase_date, currency, total_amount_cents)
           VALUES (?, ?, ?, ?)
           RETURNING id`
        )
          .bind(store.id, body.purchase_date || null, body.currency || "EUR", toCents(body.receipt_total))
          .first();
        const receiptId = receiptRow.id;

        await replaceItems(env, receiptId, body.items);
        // Geplante Artikel, die auf diesem Bon stehen, gelten als gekauft (keine doppelte Planung).
        await env.DB.prepare(
          `UPDATE plan_items SET checked = 1 WHERE checked = 0 AND product_id IN
             (SELECT product_id FROM items WHERE receipt_id = ? AND product_id IS NOT NULL AND (item_type IS NULL OR item_type = 'product'))`
        )
          .bind(receiptId)
          .run();

        // The photo is only needed up until the receipt is successfully saved (it's
        // already done its job: extraction). It is deliberately NOT written to R2 here —
        // uploading it and immediately deleting it again would cost the same R2 write,
        // just wastefully, so the upload is skipped outright to save storage.
        const r2Key = null;

        // NOTE: only the extraction-relevant fields go here — never image_base64.
        const rawExtraction = JSON.stringify({
          store_name: body.store_name,
          store_address: body.store_address,
          purchase_date: body.purchase_date,
          currency: body.currency,
          receipt_total: body.receipt_total,
          items: body.items,
        });
        await env.DB.prepare(`UPDATE receipts SET r2_key = ?, raw_extraction = ? WHERE id = ?`)
          .bind(r2Key, rawExtraction, receiptId)
          .run();

        const priceAlerts = await findPriceAlerts(env, receiptId, store.id);

        const receipt = await loadReceipt(env, receiptId);
        const missing = receipt.items.filter(
          (it) => (!it.item_type || it.item_type === "product") && it.pack_status !== "bestaetigt"
        ).length;
        return json({ receipt, price_alerts: priceAlerts, quantities_missing: missing }, 201);
      }

      // GET /api/receipts — list
      if (method === "GET" && path === "/api/receipts") {
        const limit = Math.min(parseInt(url.searchParams.get("limit") || "50", 10), 200);
        const offset = parseInt(url.searchParams.get("offset") || "0", 10);
        const storeIds = csvParam(url, "store_id");
        const from = url.searchParams.get("from");
        const to = url.searchParams.get("to");

        const conditions = [];
        const binds = [];
        if (storeIds.length) {
          conditions.push(`r.store_id IN (${storeIds.map(() => "?").join(",")})`);
          binds.push(...storeIds);
        }
        if (from) {
          conditions.push("r.purchase_date >= ?");
          binds.push(from);
        }
        if (to) {
          conditions.push("r.purchase_date <= ?");
          binds.push(to);
        }
        const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

        // "created_desc" (newest scanned/added first, via id — same ordering as created_at
        // but with no timestamp-precision edge cases) is the default: it's what "neuester Bon
        // oben" means on the Bons tab — when you added it, not the date printed on it. The
        // other options are for the sort picker there. "date_desc" keeps the historical
        // behavior (undated receipts sort FIRST, not last — see below) for callers like the
        // Auswertung "Letzte Einkäufe" widget, which cares about purchase date, not scan time.
        const SORT_OPTIONS = {
          created_desc: "r.id DESC",
          date_desc: "(r.purchase_date IS NULL) DESC, r.purchase_date DESC, r.id DESC",
          date_asc: "(r.purchase_date IS NULL) DESC, r.purchase_date ASC, r.id DESC",
          amount_desc: "(r.total_amount_cents IS NULL) ASC, r.total_amount_cents DESC",
          amount_asc: "(r.total_amount_cents IS NULL) ASC, r.total_amount_cents ASC",
          items_desc: "item_count DESC, r.id DESC",
          items_asc: "item_count ASC, r.id DESC",
        };
        const orderBy = SORT_OPTIONS[url.searchParams.get("sort")] || SORT_OPTIONS.created_desc;

        const rows = await env.DB.prepare(
          `SELECT r.id, r.purchase_date, r.created_at, r.currency, r.total_amount_cents, s.name AS store_name, s.category AS store_category,
                  (SELECT COUNT(*) FROM items i WHERE i.receipt_id = r.id) AS item_count,
                  (SELECT SUM(i.total_price_cents) FROM items i WHERE i.receipt_id = r.id) AS items_total_cents
           FROM receipts r JOIN stores s ON s.id = r.store_id
           ${where}
           ORDER BY ${orderBy}
           LIMIT ? OFFSET ?`
        )
          .bind(...binds, limit, offset)
          .all();

        const countRow = await env.DB.prepare(
          `SELECT COUNT(*) AS total FROM receipts r ${where}`
        )
          .bind(...binds)
          .first();

        return json({
          receipts: rows.results.map((r) => {
            // Flags data-quality issues per the same rules as the "Datenqualität" checks:
            // missing date, and a >2-cent gap between the bon total and its line-item sum
            // (small gaps are rounding noise, not a real discrepancy).
            const mismatchCents =
              r.total_amount_cents != null && r.items_total_cents != null
                ? r.total_amount_cents - r.items_total_cents
                : null;
            return {
              id: r.id,
              purchase_date: r.purchase_date,
              created_at: r.created_at,
              currency: r.currency,
              total_amount: fromCents(r.total_amount_cents),
              store_name: r.store_name,
              store_category: r.store_category,
              item_count: r.item_count,
              has_date: r.purchase_date != null,
              amount_mismatch: mismatchCents != null && Math.abs(mismatchCents) > 2 ? fromCents(mismatchCents) : null,
            };
          }),
          total: countRow.total,
        });
      }

      // GET /api/receipts/:id/photo
      let m = path.match(/^\/api\/receipts\/(\d+)\/photo$/);
      if (method === "GET" && m) {
        const row = await env.DB.prepare(`SELECT r2_key FROM receipts WHERE id = ?`).bind(m[1]).first();
        if (!row || !row.r2_key) return err("Photo not found", 404);
        const obj = await env.RECEIPTS.get(row.r2_key);
        if (!obj) return err("Photo not found", 404);
        return new Response(obj.body, {
          headers: {
            "Content-Type": obj.httpMetadata?.contentType || "image/jpeg",
            ...CORS,
          },
        });
      }

      // GET /api/receipts/:id
      m = path.match(/^\/api\/receipts\/(\d+)$/);
      if (method === "GET" && m) {
        const receipt = await loadReceipt(env, m[1]);
        if (!receipt) return err("Not found", 404);
        return json({ receipt });
      }

      // PUT /api/receipts/:id
      if (method === "PUT" && m) {
        const receiptId = m[1];
        const existing = await env.DB.prepare(`SELECT id FROM receipts WHERE id = ?`).bind(receiptId).first();
        if (!existing) return err("Not found", 404);

        const body = await request.json();
        const store = await findOrCreateStore(env, body.store_name, body.store_address, body.store_category, body.chain_name);

        await env.DB.prepare(
          `UPDATE receipts SET store_id = ?, purchase_date = ?, currency = ?, total_amount_cents = ?, updated_at = datetime('now')
           WHERE id = ?`
        )
          .bind(store.id, body.purchase_date || null, body.currency || "EUR", toCents(body.receipt_total), receiptId)
          .run();

        await replaceItems(env, receiptId, body.items);

        const receipt = await loadReceipt(env, receiptId);
        return json({ receipt });
      }

      // DELETE /api/receipts/:id
      if (method === "DELETE" && m) {
        const receiptId = m[1];
        const row = await env.DB.prepare(`SELECT r2_key FROM receipts WHERE id = ?`).bind(receiptId).first();
        if (!row) return err("Not found", 404);
        if (row.r2_key) await env.RECEIPTS.delete(row.r2_key);
        await env.DB.prepare(`DELETE FROM items WHERE receipt_id = ?`).bind(receiptId).run();
        await env.DB.prepare(`DELETE FROM receipts WHERE id = ?`).bind(receiptId).run();
        return new Response(null, { status: 204, headers: CORS });
      }

      // GET /api/stores — merged-away rows are excluded; they're internal redirects now
      // (see POST /api/stores/merge), not real selectable stores anymore.
      if (method === "GET" && path === "/api/stores") {
        const rows = await env.DB.prepare(
          `SELECT s.id, s.name, s.address, s.category, s.chain_name, COUNT(r.id) AS receipt_count, SUM(r.total_amount_cents) AS total_cents
           FROM stores s LEFT JOIN receipts r ON r.store_id = s.id
           WHERE s.merged_into_id IS NULL
           GROUP BY s.id ORDER BY total_cents DESC`
        ).all();
        return json({
          stores: rows.results.map((s) => ({
            id: s.id,
            name: s.name,
            label: storeLabel(s.name, s.address, s.chain_name),
            address: s.address,
            category: s.category,
            receipt_count: s.receipt_count,
            total_amount: fromCents(s.total_cents),
          })),
        });
      }

      // POST /api/stores — neuen Markt ohne Bon anlegen (z. B. zum Erfassen von Preisen vor Ort).
      if (method === "POST" && path === "/api/stores") {
        const body = await request.json();
        const name = String(body.name || "").trim();
        if (!name) return err("name required", 400);
        const store = await findOrCreateStore(env, name, String(body.address || "").trim(), body.category, body.chain_name);
        return json({ store: { id: store.id, name: store.name, address: store.address, category: store.category } }, 201);
      }

      // POST /api/stores/merge — folds a duplicate store (different spelling/typo variant)
      // into an existing canonical store: reassigns its receipts and leaves behind a redirect
      // marker so any future scan producing that exact same variant resolves straight to the
      // canonical store instead of recreating the duplicate (see findOrCreateStore()).
      if (method === "POST" && path === "/api/stores/merge") {
        const body = await request.json();
        const fromId = parseInt(body.from_id, 10);
        const intoId = parseInt(body.into_id, 10);
        if (!fromId || !intoId || fromId === intoId) return err("from_id and into_id (different stores) required", 400);

        const source = await env.DB.prepare(`SELECT id, category FROM stores WHERE id = ?`).bind(fromId).first();
        const target = await env.DB.prepare(`SELECT id, category FROM stores WHERE id = ?`).bind(intoId).first();
        if (!source) return err("Quell-Markt nicht gefunden", 404);
        if (!target) return err("Ziel-Markt nicht gefunden", 404);

        await env.DB.prepare(`UPDATE receipts SET store_id = ? WHERE store_id = ?`).bind(intoId, fromId).run();
        await env.DB.prepare(`UPDATE stores SET merged_into_id = ? WHERE id = ?`).bind(intoId, fromId).run();
        if (!target.category && source.category) {
          await env.DB.prepare(`UPDATE stores SET category = ? WHERE id = ?`).bind(source.category, intoId).run();
        }

        return json({ merged: true, into_id: intoId });
      }

      // GET /api/analytics/summary — Kennzahlenkarten für die Übersicht: Gesamtausgaben,
      // Anzahl Einkäufe, Ø/Median-Bon, Positionen je Bon. Optional compare_from/compare_to
      // for a previous-period comparison (frontend computes which period that is).
      if (method === "GET" && path === "/api/analytics/summary") {
        const computeSummary = async (from, to) => {
          const fakeUrl = new URL(url);
          fakeUrl.searchParams.set("from", from || "");
          fakeUrl.searchParams.set("to", to || "");
          if (!from) fakeUrl.searchParams.delete("from");
          if (!to) fakeUrl.searchParams.delete("to");
          const { conditions, binds } = analyticsFilter(fakeUrl);
          const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
          const amountWhere = conditions.length
            ? `WHERE ${[...conditions, "r.total_amount_cents IS NOT NULL"].join(" AND ")}`
            : "WHERE r.total_amount_cents IS NOT NULL";

          const countRow = await env.DB.prepare(
            `SELECT COUNT(*) AS receipt_count FROM receipts r JOIN stores s ON s.id = r.store_id ${where}`
          )
            .bind(...binds)
            .first();

          const amountRow = await env.DB.prepare(
            `SELECT COUNT(*) AS n, SUM(r.total_amount_cents) AS total_cents
             FROM receipts r JOIN stores s ON s.id = r.store_id ${amountWhere}`
          )
            .bind(...binds)
            .first();

          const medianRow = await env.DB.prepare(
            `SELECT AVG(total_amount_cents) AS median_cents FROM (
               SELECT r.total_amount_cents,
                      ROW_NUMBER() OVER (ORDER BY r.total_amount_cents) AS rn,
                      COUNT(*) OVER () AS cnt
               FROM receipts r JOIN stores s ON s.id = r.store_id ${amountWhere}
             ) WHERE rn IN ((cnt + 1) / 2, (cnt + 2) / 2)`
          )
            .bind(...binds)
            .first();

          const itemsRow = await env.DB.prepare(
            `SELECT COUNT(*) AS item_count FROM items i
             JOIN receipts r ON r.id = i.receipt_id JOIN stores s ON s.id = r.store_id ${where}`
          )
            .bind(...binds)
            .first();

          const receiptCount = countRow.receipt_count || 0;
          return {
            total_amount: fromCents(amountRow.total_cents),
            receipt_count: receiptCount,
            avg_receipt: amountRow.n ? fromCents(amountRow.total_cents) / amountRow.n : null,
            median_receipt: fromCents(medianRow?.median_cents ?? null),
            avg_items_per_receipt: receiptCount ? (itemsRow.item_count || 0) / receiptCount : null,
          };
        };

        const current = await computeSummary(url.searchParams.get("from"), url.searchParams.get("to"));
        const compareFrom = url.searchParams.get("compare_from");
        const compareTo = url.searchParams.get("compare_to");
        const previous = compareFrom && compareTo ? await computeSummary(compareFrom, compareTo) : null;

        return json({ current, previous });
      }

      // GET /api/analytics/monthly
      if (method === "GET" && path === "/api/analytics/monthly") {
        const { conditions, binds } = analyticsFilter(url);
        conditions.push("r.purchase_date IS NOT NULL");
        const rows = await env.DB.prepare(
          `SELECT strftime('%Y-%m', r.purchase_date) AS month, SUM(r.total_amount_cents) AS total_cents
           FROM receipts r JOIN stores s ON s.id = r.store_id
           WHERE ${conditions.join(" AND ")}
           GROUP BY month ORDER BY month`
        )
          .bind(...binds)
          .all();
        return json({
          months: rows.results.map((r) => ({ month: r.month, total_amount: fromCents(r.total_cents) })),
        });
      }

      // GET /api/analytics/stores — breaks down BY store, so store_id itself isn't a
      // meaningful filter here (frontend hides this card instead when one store is picked).
      // Enriched for the Märkte-Vergleich tab: address/category/chain, median (not just
      // average, less skewed by one big shop), items/receipt, distinct products, first/last
      // purchase — everything the Dashboard.md "Supermarktvergleich" table asks for except
      // the Preisindex (deferred, see the earlier decision — too little cross-store data yet).
      if (method === "GET" && path === "/api/analytics/stores") {
        const { conditions, binds } = analyticsFilter(url);
        const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
        const rows = await env.DB.prepare(
          `SELECT s.id, s.name, s.address, s.category, s.chain_name,
                  COUNT(r.id) AS receipt_count, SUM(r.total_amount_cents) AS total_cents,
                  MIN(r.purchase_date) AS first_purchase, MAX(r.purchase_date) AS last_purchase,
                  (SELECT COUNT(DISTINCT i.normalized_name) FROM items i JOIN receipts rr ON rr.id = i.receipt_id WHERE rr.store_id = s.id) AS distinct_products,
                  (SELECT COUNT(*) FROM items i JOIN receipts rr ON rr.id = i.receipt_id WHERE rr.store_id = s.id) AS item_count
           FROM stores s JOIN receipts r ON r.store_id = s.id
           ${where}
           GROUP BY s.id ORDER BY total_cents DESC`
        )
          .bind(...binds)
          .all();

        // Median-per-store via a single windowed query (partitioned by store) rather than one
        // query per store — same reasoning as the summary endpoint's median, just grouped.
        const medianWhere = conditions.length ? conditions.join(" AND ") + " AND " : "";
        const medianRows = await env.DB.prepare(
          `SELECT store_id, AVG(total_amount_cents) AS median_cents FROM (
             SELECT r.store_id, r.total_amount_cents,
                    ROW_NUMBER() OVER (PARTITION BY r.store_id ORDER BY r.total_amount_cents) AS rn,
                    COUNT(*) OVER (PARTITION BY r.store_id) AS cnt
             FROM receipts r JOIN stores s ON s.id = r.store_id
             WHERE ${medianWhere}r.total_amount_cents IS NOT NULL
           ) WHERE rn IN ((cnt + 1) / 2, (cnt + 2) / 2)
           GROUP BY store_id`
        )
          .bind(...binds)
          .all();
        const medianByStore = Object.fromEntries(medianRows.results.map((r) => [r.store_id, fromCents(r.median_cents)]));

        return json({
          stores: rows.results.map((r) => ({
            store_id: r.id,
            store_name: r.name,
            address: r.address,
            category: r.category,
            chain_name: r.chain_name,
            receipt_count: r.receipt_count,
            total_amount: fromCents(r.total_cents),
            avg_receipt: r.receipt_count ? fromCents(r.total_cents) / r.receipt_count : null,
            median_receipt: medianByStore[r.id] ?? null,
            avg_items_per_receipt: r.receipt_count ? r.item_count / r.receipt_count : null,
            distinct_products: r.distinct_products,
            first_purchase: r.first_purchase,
            last_purchase: r.last_purchase,
          })),
        });
      }

      // GET /api/analytics/chains — same idea, grouped by Supermarktkette instead of branch.
      // Stores without a recognized chain (independent restaurants/cafés, etc.) collect under
      // "Ohne Kette" rather than each getting counted as its own one-store "chain".
      if (method === "GET" && path === "/api/analytics/chains") {
        const { conditions, binds } = analyticsFilter(url);
        const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
        const rows = await env.DB.prepare(
          `SELECT COALESCE(s.chain_name, 'Ohne Kette') AS chain_name,
                  COUNT(DISTINCT s.id) AS store_count, COUNT(r.id) AS receipt_count, SUM(r.total_amount_cents) AS total_cents
           FROM stores s JOIN receipts r ON r.store_id = s.id
           ${where}
           GROUP BY chain_name ORDER BY total_cents DESC`
        )
          .bind(...binds)
          .all();
        return json({
          chains: rows.results.map((r) => ({
            chain_name: r.chain_name,
            store_count: r.store_count,
            receipt_count: r.receipt_count,
            total_amount: fromCents(r.total_cents),
            avg_receipt: r.receipt_count ? fromCents(r.total_cents) / r.receipt_count : null,
          })),
        });
      }

      // GET /api/planning — Einkaufsplanung: products bought on at least `min` distinct days,
      // with their typical purchase interval (median gap between purchase days — robust against
      // one long holiday gap), how long ago they were last bought, and a due-status derived from
      // that. Products not bought for >3 intervals are "inaktiv" (probably switched brand/stopped).
      if (method === "GET" && path === "/api/planning") {
        const minPurchases = Math.max(2, parseInt(url.searchParams.get("min") || "3", 10));
        return json({ products: await computePlanning(env, minPurchases) });
      }

      // ---------- V2 Lieferung 1: Mengen vervollständigen ----------------------------------
      // GET /api/quantities/open — Produkte, deren Packungsmenge noch nicht geklärt ist.
      // Aktive Stammprodukte zuerst, danach nach Kaufhäufigkeit (12 Monate) und Ausgaben
      // (12 Monate) — nicht alle historischen Artikel werden erzwungen (scope=active|recent|all).
      if (method === "GET" && path === "/api/quantities/open") {
        const scope = url.searchParams.get("scope") || "active";
        const includeDone = url.searchParams.get("include_done") === "1";
        const limit = Math.min(parseInt(url.searchParams.get("limit") || "60", 10), 300);
        const planning = await computePlanning(env, 3);
        const planById = new Map(planning.map((p) => [p.product_id, p]));
        const agg = await env.DB.prepare(
          `SELECT p.id, p.canonical_name, p.brand, p.category, p.package_size, p.package_unit, p.package_source, p.bio_status,
                  COUNT(i.id) AS n_items,
                  SUM(CASE WHEN COALESCE(i.pack_status, 'offen') <> 'bestaetigt' THEN 1 ELSE 0 END) AS n_open,
                  SUM(CASE WHEN r.purchase_date >= date('now', '-365 day') THEN i.total_price_cents ELSE 0 END) AS spend12_cents,
                  COUNT(DISTINCT CASE WHEN r.purchase_date >= date('now', '-365 day') THEN r.purchase_date END) AS days12
           FROM products p
           JOIN items i ON i.product_id = p.id AND (i.item_type IS NULL OR i.item_type = 'product')
           JOIN receipts r ON r.id = i.receipt_id
           GROUP BY p.id`
        ).all();
        const latest = await env.DB.prepare(
          `SELECT * FROM (
             SELECT i.product_id, i.id AS item_id, i.name AS item_name, i.quantity, i.unit_price_cents, i.total_price_cents,
                    i.pack_qty, i.pack_unit, i.pack_source, i.pack_status, r.purchase_date, s.name AS store_name,
                    ROW_NUMBER() OVER (PARTITION BY i.product_id ORDER BY r.purchase_date DESC, i.id DESC) AS rn
             FROM items i
             JOIN receipts r ON r.id = i.receipt_id
             JOIN stores s ON s.id = r.store_id
             WHERE i.product_id IS NOT NULL AND (i.item_type IS NULL OR i.item_type = 'product')
           ) WHERE rn = 1`
        ).all();
        const latestById = new Map(latest.results.map((x) => [x.product_id, x]));

        let activeTotal = 0;
        let activeResolved = 0;
        const rows = [];
        for (const a of agg.results) {
          const plan = planById.get(a.id);
          const isActive = !!plan && plan.status !== "inaktiv";
          const l = latestById.get(a.id);
          const userDefault = a.package_size > 0 && (a.package_source === "manuell" || a.package_source === "verifiziert");
          const resolved = !!(l && l.pack_status === "bestaetigt") || userDefault;
          if (isActive) {
            activeTotal++;
            if (resolved) activeResolved++;
          }
          if (scope === "active" && !isActive) continue;
          if (scope === "recent" && !(isActive || a.days12 > 0)) continue;
          if (resolved && !includeDone) continue;

          let suggestion = null;
          if (l && l.pack_qty > 0) {
            suggestion = { qty: l.pack_qty, unit: l.pack_unit, origin: l.pack_source || "bontext", status: l.pack_status || "offen" };
          } else {
            const fromName = parsePackFromName(l ? l.item_name : "");
            const defUnit = normalizeUnit(a.package_unit);
            if (fromName) suggestion = { qty: fromName.qty, unit: fromName.unit, origin: "bontext", status: "vorgeschlagen" };
            else if (a.package_size > 0 && defUnit) suggestion = { qty: a.package_size, unit: defUnit, origin: "produktstamm", status: "vorgeschlagen" };
          }
          const lastPrice = l ? (l.unit_price_cents != null ? l.unit_price_cents : l.quantity > 0 ? Math.round(l.total_price_cents / l.quantity) : null) : null;
          rows.push({
            product_id: a.id,
            name: a.canonical_name,
            brand: a.brand,
            category: a.category,
            item_id: l ? l.item_id : null,
            last_item_text: l ? l.item_name : null,
            last_store: l ? l.store_name : null,
            last_date: l ? l.purchase_date : null,
            last_price: fromCents(lastPrice),
            weighed: l ? !Number.isInteger(l.quantity) : false,
            n_items: a.n_items,
            n_open: a.n_open,
            purchases_12m: a.days12,
            spend_12m: fromCents(a.spend12_cents),
            active: isActive,
            status: plan ? plan.status : null,
            bio_status: a.bio_status,
            bio_suggestion: a.bio_status ? null : bioSuggestion(a.canonical_name, a.brand),
            suggestion,
          });
        }
        rows.sort(
          (x, y) => Number(y.active) - Number(x.active) || y.purchases_12m - x.purchases_12m || (y.spend_12m || 0) - (x.spend_12m || 0)
        );
        return json({ progress: { resolved: activeResolved, total: activeTotal }, rows: rows.slice(0, limit), total_open: rows.length });
      }

      // POST /api/quantities/confirm — Menge bestätigen. Mit remember (Standard) wird sie als
      // Standardpackung der Variante gemerkt und auf noch nicht bestätigte Positionen derselben
      // Variante übertragen — außer lose Ware und Positionen, deren Stückpreis mehr als 50 %
      // vom Median abweicht (vermutlich andere Packungsgröße; bleiben offen).
      if (method === "POST" && path === "/api/quantities/confirm") {
        const body = await request.json();
        const productId = body.product_id != null ? parseInt(body.product_id, 10) : null;
        const itemId = body.item_id != null ? parseInt(body.item_id, 10) : null;
        const unit = normalizeUnit(body.pack_unit);
        const qty = Number(body.pack_qty);
        if (!(qty > 0) || !unit) return err("pack_qty (> 0) und pack_unit (g, kg, ml, l, Stück) erforderlich", 400);
        if (!productId && !itemId) return err("product_id oder item_id erforderlich", 400);
        const remember = body.remember !== false;

        const audit = (entity, id, field, oldV, newV) =>
          env.DB.prepare(`INSERT INTO audit_log (entity, entity_id, field, old_value, new_value, source) VALUES (?, ?, ?, ?, ?, 'nutzer')`).bind(
            entity,
            id,
            field,
            oldV,
            newV
          );
        const packJson = (q, u, src, st) => JSON.stringify({ qty: q, unit: u, source: src, status: st });
        const stmts = [];
        let updated = 0;
        let skipped = 0;

        if (itemId) {
          const it = await env.DB.prepare(`SELECT id, pack_qty, pack_unit, pack_source, pack_status FROM items WHERE id = ?`).bind(itemId).first();
          if (!it) return err("Position nicht gefunden", 404);
          stmts.push(
            env.DB.prepare(`UPDATE items SET pack_qty = ?, pack_unit = ?, pack_source = 'manuell', pack_status = 'bestaetigt' WHERE id = ?`).bind(qty, unit, itemId),
            audit("item", itemId, "pack", packJson(it.pack_qty, it.pack_unit, it.pack_source, it.pack_status), packJson(qty, unit, "manuell", "bestaetigt"))
          );
          updated++;
        }

        if (remember && productId) {
          const prod = await env.DB.prepare(`SELECT id, package_size, package_unit, package_source FROM products WHERE id = ?`).bind(productId).first();
          if (!prod) return err("Produkt nicht gefunden", 404);
          stmts.push(
            env.DB.prepare(`UPDATE products SET package_size = ?, package_unit = ?, package_source = 'manuell' WHERE id = ?`).bind(qty, unit, productId),
            audit(
              "product",
              productId,
              "package",
              JSON.stringify({ size: prod.package_size, unit: prod.package_unit, source: prod.package_source }),
              JSON.stringify({ size: qty, unit, source: "manuell" })
            )
          );
          const all = await env.DB.prepare(
            `SELECT id, quantity, unit_price_cents, total_price_cents, pack_qty, pack_unit, pack_source, pack_status
             FROM items WHERE product_id = ? AND (item_type IS NULL OR item_type = 'product')`
          )
            .bind(productId)
            .all();
          const unitPrice = (x) => (x.unit_price_cents != null ? x.unit_price_cents : x.quantity > 0 ? x.total_price_cents / x.quantity : null);
          const med = medianOf(all.results.map(unitPrice).filter((v) => v != null && v > 0));
          for (const it of all.results) {
            if (it.id === itemId || it.pack_status === "bestaetigt") continue;
            const up = unitPrice(it);
            if (!Number.isInteger(it.quantity) || (med && up && (up < med * 0.5 || up > med * 1.5))) {
              skipped++;
              continue;
            }
            stmts.push(
              env.DB.prepare(`UPDATE items SET pack_qty = ?, pack_unit = ?, pack_source = 'produktstamm', pack_status = 'bestaetigt' WHERE id = ?`).bind(qty, unit, it.id),
              audit("item", it.id, "pack", packJson(it.pack_qty, it.pack_unit, it.pack_source, it.pack_status), packJson(qty, unit, "produktstamm", "bestaetigt"))
            );
            updated++;
          }
        }
        for (let k = 0; k < stmts.length; k += 50) await env.DB.batch(stmts.slice(k, k + 50));
        return json({ updated_items: updated, skipped_items: skipped });
      }

      // POST /api/quantities/backfill — einmalige Nachrüstung der Altdaten: Mengen, die
      // eindeutig im Artikeltext stehen (bontext) bzw. lose Ware. Setzt nur Positionen ohne
      // Menge; mit dry_run: true wird nur gezählt.
      if (method === "POST" && path === "/api/quantities/backfill") {
        const body = await request.json().catch(() => ({}));
        const dry = body.dry_run !== false;
        const rows = await env.DB.prepare(
          `SELECT id, name, quantity FROM items WHERE pack_qty IS NULL AND (item_type IS NULL OR item_type = 'product')`
        ).all();
        const stmts = [];
        const counts = { bontext: 0, lose_ware_bestaetigt: 0, lose_ware_vorschlag: 0, ohne: 0 };
        for (const it of rows.results) {
          const fn = parsePackFromName(it.name);
          let pack = null;
          if (fn) {
            pack = { qty: fn.qty, unit: fn.unit, status: fn.unit === "Stück" ? "vorgeschlagen" : "bestaetigt" };
            counts.bontext++;
          } else {
            const w = weighedPack(it.quantity);
            if (w) {
              pack = { qty: w.qty, unit: w.unit, status: w.status };
              counts[w.status === "bestaetigt" ? "lose_ware_bestaetigt" : "lose_ware_vorschlag"]++;
            } else counts.ohne++;
          }
          if (pack) {
            stmts.push(
              env.DB.prepare(`UPDATE items SET pack_qty = ?, pack_unit = ?, pack_source = 'bontext', pack_status = ? WHERE id = ? AND pack_qty IS NULL`).bind(
                pack.qty,
                pack.unit,
                pack.status,
                it.id
              )
            );
          }
        }
        if (!dry) for (let k = 0; k < stmts.length; k += 50) await env.DB.batch(stmts.slice(k, k + 50));
        return json({ dry_run: dry, positionen_geprueft: rows.results.length, ...counts });
      }

      // ---------- V2 Lieferung 1: Marktpreise ---------------------------------------------
      // Letzter bekannter Preis je Produkt in einem Markt — aus Bons (items) und manuell
      // erfassten Beobachtungen; der jüngere gewinnt. Bon-Preise werden nie kopiert.
      const BIO_VALUES = ["ja", "nein", "ungeklaert"];
      const todayIso = () => new Date().toISOString().slice(0, 10);
      const priceInfo = (priceCents, qty, unit) => {
        const g = basePrice(priceCents, qty, unit);
        return { base_price: g ? g.value : null, base_unit: g ? g.unit : null };
      };

      // GET /api/prices/market-list?store_id=ID — Erfassungsliste für einen Markt: aktive
      // Stammprodukte (plus bereits dort erfasste Varianten) mit dem letzten bekannten Preis.
      if (method === "GET" && path === "/api/prices/market-list") {
        const storeId = parseInt(url.searchParams.get("store_id") || "", 10);
        if (!storeId) return err("store_id required", 400);
        const planning = await computePlanning(env, 3);
        const wanted = new Map();
        for (const p of planning) if (p.status !== "inaktiv") wanted.set(p.product_id, p);

        const obs = await env.DB.prepare(
          `SELECT * FROM (
             SELECT o.*, ROW_NUMBER() OVER (PARTITION BY o.product_id ORDER BY o.observed_at DESC, o.id DESC) AS rn
             FROM price_observations o WHERE o.store_id = ?
           ) WHERE rn = 1`
        )
          .bind(storeId)
          .all();
        const bon = await env.DB.prepare(
          `SELECT * FROM (
             SELECT i.product_id, i.quantity, i.unit_price_cents, i.total_price_cents, i.pack_qty, i.pack_unit, i.pack_status, r.purchase_date,
                    ROW_NUMBER() OVER (PARTITION BY i.product_id ORDER BY r.purchase_date DESC, i.id DESC) AS rn
             FROM items i JOIN receipts r ON r.id = i.receipt_id
             WHERE r.store_id = ? AND i.product_id IS NOT NULL AND (i.item_type IS NULL OR i.item_type = 'product') AND r.purchase_date IS NOT NULL
           ) WHERE rn = 1`
        )
          .bind(storeId)
          .all();
        const obsById = new Map(obs.results.map((o) => [o.product_id, o]));
        const bonById = new Map(bon.results.map((b) => [b.product_id, b]));
        for (const o of obs.results) wanted.set(o.product_id, wanted.get(o.product_id) || null);

        const ids = [...wanted.keys()];
        const prods = ids.length
          ? await env.DB.prepare(
              `SELECT id, canonical_name, brand, category, package_size, package_unit, bio_status FROM products WHERE id IN (${ids.map(() => "?").join(",")})`
            )
              .bind(...ids)
              .all()
          : { results: [] };
        const now = new Date();
        const rows = prods.results.map((p) => {
          const o = obsById.get(p.id);
          const b = bonById.get(p.id);
          let current = null;
          const bonDate = b ? b.purchase_date : null;
          if (o && (!bonDate || o.observed_at >= bonDate)) {
            current = {
              source: o.source,
              observed_at: o.observed_at,
              price: fromCents(o.price_cents),
              pack_qty: o.pack_qty,
              pack_unit: o.pack_unit,
              bio_status: o.bio_status,
              is_offer: !!o.is_offer,
              offer_until: o.offer_until,
              offer_expired: !!o.is_offer && !!o.offer_until && o.offer_until < todayIso(),
              note: o.note,
              ...priceInfo(o.price_cents, o.pack_qty, o.pack_unit),
            };
          } else if (b) {
            const weighed = !Number.isInteger(b.quantity);
            const priceCents = weighed ? b.unit_price_cents : b.unit_price_cents != null ? b.unit_price_cents : b.quantity > 0 ? Math.round(b.total_price_cents / b.quantity) : null;
            const packQty = weighed ? 1 : b.pack_qty;
            const packUnit = weighed ? "kg" : b.pack_unit;
            current = {
              source: "bon",
              observed_at: b.purchase_date,
              price: fromCents(priceCents),
              pack_qty: packQty > 0 ? packQty : null,
              pack_unit: packQty > 0 ? packUnit : null,
              bio_status: null,
              is_offer: false,
              note: weighed ? "lose Ware (Preis je kg)" : null,
              ...(packQty > 0 ? priceInfo(priceCents, packQty, packUnit) : { base_price: null, base_unit: null }),
            };
          }
          if (current) current.stale = isStale(current.observed_at, now, 60);
          const defUnit = normalizeUnit(p.package_unit);
          return {
            product_id: p.id,
            name: p.canonical_name,
            brand: p.brand,
            category: p.category,
            bio_status: p.bio_status,
            bio_suggestion: p.bio_status ? null : bioSuggestion(p.canonical_name, p.brand),
            default_pack: p.package_size > 0 && defUnit ? { qty: p.package_size, unit: defUnit } : null,
            status: wanted.get(p.id) ? wanted.get(p.id).status : null,
            current,
          };
        });
        rows.sort((a, b) => Number(!a.category) - Number(!b.category) || (a.category || "").localeCompare(b.category || "", "de") || a.name.localeCompare(b.name, "de"));
        return json({ store_id: storeId, rows });
      }

      // POST /api/prices — Marktpreis erfassen (ohne Bon). Hängt immer einen neuen Eintrag
      // an; ältere Stände bleiben als Verlauf erhalten. Mit name wird eine abweichende
      // Variante/Eigenmarke angelegt bzw. zugeordnet (alt_for_product_id verweist auf das
      // Stammprodukt, für das sie eine Alternative ist — Vergleichsgruppen folgen später).
      if (method === "POST" && path === "/api/prices") {
        const body = await request.json();
        let storeId = parseInt(body.store_id, 10);
        const store = storeId ? await env.DB.prepare(`SELECT id, merged_into_id FROM stores WHERE id = ?`).bind(storeId).first() : null;
        if (!store) return err("Markt nicht gefunden", 404);
        if (store.merged_into_id) storeId = store.merged_into_id;
        const unit = normalizeUnit(body.pack_unit);
        const qty = Number(body.pack_qty);
        const priceCents = toCents(Number(body.price));
        if (!(qty > 0) || !unit) return err("Menge (> 0) und Einheit (g, kg, ml, l, Stück) erforderlich", 400);
        if (!(priceCents > 0)) return err("Preis (> 0) erforderlich", 400);
        const bio = BIO_VALUES.includes(body.bio_status) ? body.bio_status : null;

        let productId = body.product_id != null ? parseInt(body.product_id, 10) : null;
        const altFor = body.alt_for_product_id != null ? parseInt(body.alt_for_product_id, 10) : null;
        const altName = typeof body.name === "string" ? body.name.trim() : "";
        if (altName) {
          const cat = altFor ? (await env.DB.prepare(`SELECT category FROM products WHERE id = ?`).bind(altFor).first())?.category : null;
          productId = await findOrCreateProduct(env, normalize(altName), altName, null, cat || null, null, null);
        }
        if (!productId) return err("product_id oder name erforderlich", 400);
        const prod = await env.DB.prepare(`SELECT id FROM products WHERE id = ?`).bind(productId).first();
        if (!prod) return err("Produkt nicht gefunden", 404);

        // Wiederholte Sendungen derselben Eingabe (z. B. nach Verbindungsabbruch) nicht doppelt speichern.
        const clientImportId = body.client_id ? `app-${String(body.client_id).slice(0, 64)}` : null;
        if (clientImportId) {
          const dup = await env.DB.prepare(`SELECT id, product_id FROM price_observations WHERE import_id = ?`).bind(clientImportId).first();
          if (dup) return json({ id: dup.id, product_id: dup.product_id, store_id: storeId, duplicate: true }, 200);
        }
        const observedAt = /^\d{4}-\d{2}-\d{2}$/.test(body.observed_at || "") ? body.observed_at : todayIso();
        const row = await env.DB.prepare(
          `INSERT INTO price_observations (store_id, product_id, alt_for_product_id, pack_qty, pack_unit, price_cents, bio_status,
                                           observed_at, source, is_offer, offer_until, note, import_id)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`
        )
          .bind(
            storeId,
            productId,
            altName ? altFor : null,
            qty,
            unit,
            priceCents,
            bio,
            observedAt,
            body.source === "online_recherche" ? "online_recherche" : "manuell_im_markt",
            body.is_offer ? 1 : 0,
            body.is_offer && /^\d{4}-\d{2}-\d{2}$/.test(body.offer_until || "") ? body.offer_until : null,
            body.note ? String(body.note).slice(0, 300) : null,
            clientImportId
          )
          .first();
        return json({ id: row.id, product_id: productId, store_id: storeId, ...priceInfo(priceCents, qty, unit) }, 201);
      }

      // GET /api/prices/export.csv — alle Preispunkte (manuelle Beobachtungen + Bonpositionen)
      // mit Grundpreis, Bio, Quelle und Datum. Spalten "Produktgruppe"/"Freigabestatus" sind für
      // die Vergleichsgruppen der nächsten Lieferung vorbereitet.
      if (method === "GET" && path === "/api/prices/export.csv") {
        const observed = await env.DB.prepare(
          `SELECT p.canonical_name, p.brand, p.category, s.name AS store_name, o.pack_qty, o.pack_unit, o.price_cents, p.bio_status AS prod_bio,
                  o.bio_status, o.source, o.observed_at AS day, o.is_offer
           FROM price_observations o JOIN products p ON p.id = o.product_id JOIN stores s ON s.id = o.store_id
           ORDER BY o.observed_at DESC, o.id DESC`
        ).all();
        const bonRows = await env.DB.prepare(
          `SELECT p.canonical_name, p.brand, p.category, s.name AS store_name, i.quantity, i.unit_price_cents, i.total_price_cents,
                  i.pack_qty, i.pack_unit, i.pack_status, p.bio_status AS prod_bio, r.purchase_date AS day
           FROM items i JOIN receipts r ON r.id = i.receipt_id JOIN stores s ON s.id = r.store_id JOIN products p ON p.id = i.product_id
           WHERE (i.item_type IS NULL OR i.item_type = 'product') AND r.purchase_date IS NOT NULL
           ORDER BY r.purchase_date DESC, i.id DESC`
        ).all();
        const cell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
        const dec = (v) => (v == null ? "" : Number(v).toFixed(2).replace(".", ","));
        const bioLabel = (b, sug) => (b === "ja" ? "ja" : b === "nein" ? "nein" : sug ? "ungeklärt (Vorschlag: ja)" : "ungeklärt");
        const head = ["Produktgruppe", "Variante", "Marke", "Kategorie", "Markt", "Menge", "Einheit", "Preis (EUR)", "Grundpreis (EUR)", "Grundpreis je", "Bio", "Quelle", "Datum", "Angebot", "Hinweis", "Freigabestatus"];
        const out = [head];
        for (const o of observed.results) {
          const g = basePrice(o.price_cents, o.pack_qty, o.pack_unit);
          const bio = o.bio_status || o.prod_bio;
          out.push(["", o.canonical_name, o.brand, o.category, o.store_name, String(o.pack_qty).replace(".", ","), o.pack_unit, dec(o.price_cents / 100), dec(g?.value), g?.unit, bioLabel(bio, bioSuggestion(o.canonical_name, o.brand)), o.source, o.day, o.is_offer ? "ja" : "nein", "", "unklar"]);
        }
        for (const b of bonRows.results) {
          const weighed = !Number.isInteger(b.quantity);
          const priceCents = weighed ? b.unit_price_cents : b.unit_price_cents != null ? b.unit_price_cents : b.quantity > 0 ? Math.round(b.total_price_cents / b.quantity) : null;
          const qty = weighed ? 1 : b.pack_qty;
          const unit = weighed ? "kg" : b.pack_unit;
          const g = qty > 0 && priceCents != null ? basePrice(priceCents, qty, unit) : null;
          const hint = weighed ? "lose Ware (Preis je kg)" : !(b.pack_qty > 0) ? "Menge fehlt" : b.pack_status !== "bestaetigt" ? "Menge nicht bestätigt" : "";
          out.push(["", b.canonical_name, b.brand, b.category, b.store_name, qty > 0 ? String(qty).replace(".", ",") : "", qty > 0 ? unit : "", dec(priceCents == null ? null : priceCents / 100), dec(g?.value), g?.unit, bioLabel(b.prod_bio, bioSuggestion(b.canonical_name, b.brand)), "bon", b.day, "", hint, "unklar"]);
        }
        const csv = "﻿" + out.map((r) => r.map(cell).join(";")).join("\r\n") + "\r\n";
        return new Response(csv, {
          headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": 'attachment; filename="marktpreise.csv"',
            ...CORS,
          },
        });
      }

      // ---------- V2 Lieferung 2: Vergleichsgruppen ---------------------------------------
      // GET /api/groups — alle Gruppen mit Mitgliederzahl und bestem gültigem Grundpreis.
      if (method === "GET" && path === "/api/groups") {
        const groups = (await env.DB.prepare(`SELECT * FROM product_groups WHERE active = 1 ORDER BY name`).all()).results;
        const out = [];
        for (const g of groups) {
          const c = await buildGroupCompare(env, g);
          const open = c.members.filter((m) => !APPROVED.includes(m.approval)).length;
          out.push({ ...c.group, member_count: c.members.length, not_approved: open, tests_open: c.members.filter((m) => m.approval === "test_offen").length, best: c.best, nonbio_hint: c.nonbio_hint });
        }
        return json({ groups: out });
      }

      // POST /api/groups — neue Vergleichsgruppe.
      if (method === "POST" && path === "/api/groups") {
        const body = await request.json();
        const name = String(body.name || "").trim();
        if (!name) return err("name required", 400);
        const baseUnit = BASE_UNITS.includes(body.base_unit) ? body.base_unit : "kg";
        const cat = ITEM_CATEGORIES.includes(body.category) ? body.category : null;
        const row = await env.DB.prepare(
          `INSERT INTO product_groups (name, category, base_unit, require_bio, note) VALUES (?, ?, ?, ?, ?) RETURNING id`
        )
          .bind(name, cat, baseUnit, body.require_bio ? 1 : 0, body.note ? String(body.note).slice(0, 300) : null)
          .first();
        return json({ id: row.id }, 201);
      }

      let gm = path.match(/^\/api\/groups\/(\d+)$/);
      if (gm && method === "PUT") {
        const g = await env.DB.prepare(`SELECT * FROM product_groups WHERE id = ?`).bind(gm[1]).first();
        if (!g) return err("Not found", 404);
        const body = await request.json();
        const has = (k) => Object.prototype.hasOwnProperty.call(body, k);
        await env.DB.prepare(
          `UPDATE product_groups SET name = ?, category = ?, base_unit = ?, require_bio = ?, note = ?, active = ? WHERE id = ?`
        )
          .bind(
            has("name") && String(body.name).trim() ? String(body.name).trim() : g.name,
            has("category") ? (ITEM_CATEGORIES.includes(body.category) ? body.category : null) : g.category,
            has("base_unit") && BASE_UNITS.includes(body.base_unit) ? body.base_unit : g.base_unit,
            has("require_bio") ? (body.require_bio ? 1 : 0) : g.require_bio,
            has("note") ? (body.note ? String(body.note).slice(0, 300) : null) : g.note,
            has("active") ? (body.active ? 1 : 0) : g.active,
            gm[1]
          )
          .run();
        return json({ updated: true });
      }

      // GET /api/groups/:id/compare
      gm = path.match(/^\/api\/groups\/(\d+)\/compare$/);
      if (gm && method === "GET") {
        const g = await env.DB.prepare(`SELECT * FROM product_groups WHERE id = ?`).bind(gm[1]).first();
        if (!g) return err("Not found", 404);
        return json(await buildGroupCompare(env, g));
      }

      // PUT/DELETE /api/groups/:id/members/:productId — Mitglied aufnehmen bzw. Freigabe ändern.
      gm = path.match(/^\/api\/groups\/(\d+)\/members\/(\d+)$/);
      if (gm && method === "PUT") {
        const g = await env.DB.prepare(`SELECT id FROM product_groups WHERE id = ?`).bind(gm[1]).first();
        const prod = await env.DB.prepare(`SELECT id FROM products WHERE id = ?`).bind(gm[2]).first();
        if (!g || !prod) return err("Gruppe oder Produkt nicht gefunden", 404);
        const body = await request.json();
        const approval = APPROVALS.includes(body.approval) ? body.approval : "unklar";
        const before = await env.DB.prepare(`SELECT approval FROM product_group_members WHERE group_id = ? AND product_id = ?`).bind(gm[1], gm[2]).first();
        await env.DB.batch([
          env.DB.prepare(
            `INSERT INTO product_group_members (product_id, group_id, approval, approved_at, note) VALUES (?, ?, ?, datetime('now'), ?)
             ON CONFLICT(product_id, group_id) DO UPDATE SET approval = excluded.approval, approved_at = excluded.approved_at,
               note = COALESCE(excluded.note, product_group_members.note)`
          ).bind(gm[2], gm[1], approval, body.note ? String(body.note).slice(0, 300) : null),
          env.DB.prepare(
            `INSERT INTO audit_log (entity, entity_id, field, old_value, new_value, source) VALUES ('group_member', ?, ?, ?, ?, 'nutzer')`
          ).bind(parseInt(gm[2], 10), `group:${gm[1]}:approval`, before ? before.approval : null, approval),
        ]);
        return json({ product_id: parseInt(gm[2], 10), group_id: parseInt(gm[1], 10), approval });
      }
      if (gm && method === "DELETE") {
        await env.DB.prepare(`DELETE FROM product_group_members WHERE group_id = ? AND product_id = ?`).bind(gm[1], gm[2]).run();
        return new Response(null, { status: 204, headers: CORS });
      }

      // ---------- V2 Lieferung 3: Einstellungen und Einkaufsoptimierung -------------------
      if (method === "GET" && path === "/api/settings") {
        const stores = (
          await env.DB.prepare(
            `SELECT s.id, s.name, s.address, COUNT(r.id) AS n FROM stores s LEFT JOIN receipts r ON r.store_id = s.id
             WHERE s.merged_into_id IS NULL AND s.category = 'Supermarkt' GROUP BY s.id ORDER BY n DESC LIMIT 40`
          ).all()
        ).results;
        return json({ settings: await loadSettings(env), defaults: SETTING_DEFAULTS, stores });
      }
      if (method === "PUT" && path === "/api/settings") {
        const body = await request.json();
        const stmts = [];
        for (const [key, [lo, hi]] of Object.entries(SETTING_RANGES)) {
          if (!Object.prototype.hasOwnProperty.call(body, key)) continue;
          const v = Number(body[key]);
          if (!Number.isFinite(v) || v < lo || v > hi) return err(`${key} muss zwischen ${lo} und ${hi} liegen`, 400);
          stmts.push(env.DB.prepare(`INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`).bind(key, String(v)));
        }
        if (Object.prototype.hasOwnProperty.call(body, "base_store_id")) {
          const st = await env.DB.prepare(`SELECT id, merged_into_id FROM stores WHERE id = ?`).bind(parseInt(body.base_store_id, 10)).first();
          if (!st) return err("Markt nicht gefunden", 404);
          stmts.push(env.DB.prepare(`INSERT INTO settings (key, value) VALUES ('base_store_id', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`).bind(String(st.merged_into_id || st.id)));
        }
        if (stmts.length) await env.DB.batch(stmts);
        return json({ settings: await loadSettings(env) });
      }
      // POST /api/shopping/parse-list — Foto eines (handgeschriebenen) Einkaufszettels -> Zeilen. Nichts wird gespeichert.
      if (method === "POST" && path === "/api/shopping/parse-list") {
        const body = await request.json();
        if (!body.image_base64) return err("image_base64 required", 400);
        try {
          return json({ items: await readShoppingList(env, body.image_base64, body.media_type || "image/jpeg") });
        } catch (e) {
          return err(String(e.message || e), 502);
        }
      }
      // POST /api/shopping/plan — { lines: ["2x Milch", "Quark", ...] } -> Produktzuordnung, Preise je Markt, Empfehlung.
      if (method === "POST" && path === "/api/shopping/plan") {
        const body = await request.json();
        const lines = (Array.isArray(body.lines) ? body.lines : []).map((x) => String(x || "").trim()).filter(Boolean);
        if (!lines.length) return err("lines required", 400);
        return json(await computeShoppingPlan(env, lines));
      }
      // GET /api/optimize?mode=few_visits|max_saving — feste, nach Kategorien sortierte Marktlisten.
      if (method === "GET" && path === "/api/optimize") {
        const mode = url.searchParams.get("mode") === "max_saving" ? "max_saving" : "few_visits";
        const scope = url.searchParams.get("scope") === "plan" ? "plan" : "stamm";
        return json(await computeOptimization(env, mode, scope));
      }

      // ---------- V2 Lieferung 4: serverseitige Planungsauswahl ----------------------------
      // GET /api/plan — aktuelle Auswahl (inkl. "gekauft"-Haken). initialized = false, solange
      // das Gerät seine bisherige lokale Auswahl noch nicht übernommen hat.
      if (method === "GET" && path === "/api/plan") {
        const rows = (
          await env.DB.prepare(
            `SELECT pi.product_id, pi.qty, pi.checked, p.canonical_name AS name, p.brand
             FROM plan_items pi JOIN products p ON p.id = pi.product_id ORDER BY pi.rowid`
          ).all()
        ).results;
        const init = await env.DB.prepare(`SELECT value FROM settings WHERE key = 'plan_initialized'`).first();
        return json({
          initialized: !!init,
          items: rows.map((r) => ({ product_id: r.product_id, name: r.name, brand: r.brand, qty: r.qty, checked: !!r.checked })),
        });
      }
      // PUT /api/plan — ersetzt die Auswahl komplett: { items: [{ product_id, qty, checked }] }
      if (method === "PUT" && path === "/api/plan") {
        const body = await request.json();
        const items = Array.isArray(body.items) ? body.items : [];
        const seen = new Set();
        const stmts = [env.DB.prepare(`DELETE FROM plan_items`)];
        for (const it of items.slice(0, 300)) {
          const pid = parseInt(it.product_id, 10);
          if (!pid || seen.has(pid)) continue;
          seen.add(pid);
          const qty = it.qty != null && Number(it.qty) > 0 ? Number(it.qty) : null;
          stmts.push(
            env.DB.prepare(`INSERT INTO plan_items (product_id, qty, checked) SELECT id, ?, ? FROM products WHERE id = ?`).bind(qty, it.checked ? 1 : 0, pid)
          );
        }
        stmts.push(env.DB.prepare(`INSERT INTO settings (key, value) VALUES ('plan_initialized', '1') ON CONFLICT(key) DO UPDATE SET value = '1', updated_at = datetime('now')`));
        await env.DB.batch(stmts);
        return json({ saved: seen.size });
      }

      // GET /api/products/prices?search=bio honig — Preissuche: alle Treffer mit dem letzten bekannten Preis je Markt
      // (Bon oder manuell), Grundpreis (€/kg, €/l, €/Stück) nur bei bestätigter Packungsmenge. Alle Suchwörter müssen
      // vorkommen (Reihenfolge egal); „bio" passt auch auf Produkte mit Bio = ja.
      if (method === "GET" && path === "/api/products/prices") {
        const words = normalize(url.searchParams.get("search") || "").split(" ").filter(Boolean).slice(0, 5);
        if (!words.length) return json({ products: [], points: [], stale_days: (await loadSettings(env)).stale_days });
        const conds = [];
        const binds = [];
        for (const w of words) {
          const like = `%${w}%`;
          conds.push(`(p.normalized_name LIKE ? OR lower(p.canonical_name) LIKE ? OR lower(COALESCE(p.brand, '')) LIKE ?${w === "bio" ? " OR p.bio_status = 'ja'" : ""})`);
          binds.push(like, like, like);
        }
        const prods = (
          await env.DB.prepare(
            `SELECT p.id, p.normalized_name, p.canonical_name, p.brand, p.category, p.package_size, p.package_unit, p.package_source, p.bio_status,
                    COALESCE(pc.n, 0) AS purchase_count
             FROM products p
             LEFT JOIN (SELECT product_id, COUNT(*) AS n FROM items GROUP BY product_id) pc ON pc.product_id = p.id
             WHERE ${conds.join(" AND ")} ORDER BY purchase_count DESC LIMIT 80`
          )
            .bind(...binds)
            .all()
        ).results;
        const settings = await loadSettings(env);
        const byId = new Map(prods.map((p) => [p.id, p]));
        const pts = await loadPricePoints(env, prods.map((p) => p.id));
        const today = new Date().toISOString().slice(0, 10);
        const points = pts.map((pt) => {
          const p = byId.get(pt.product_id);
          const bp = pt.pack_ok ? basePrice(pt.price_cents, pt.pack_qty, pt.pack_unit) : null;
          return {
            product_id: pt.product_id,
            name: p.canonical_name,
            brand: p.brand,
            bio: effectiveBio(p.bio_status, p.canonical_name, p.brand) || (bioSuggestion(p.canonical_name, p.brand) === "ja" ? "vermutet" : null),
            store_id: pt.store_id,
            store_name: pt.store_name,
            price: fromCents(pt.price_cents),
            pack_qty: pt.pack_qty,
            pack_unit: pt.pack_unit,
            base_price: bp ? bp.value : null,
            base_unit: bp ? bp.unit : null,
            observed_at: pt.observed_at,
            source: pt.source,
            is_offer: !!pt.is_offer,
            offer_expired: !!pt.is_offer && !!pt.offer_until && pt.offer_until < today,
            stale: isStale(pt.observed_at, new Date(), settings.stale_days),
          };
        });
        return json({
          stale_days: settings.stale_days,
          products: prods.map((p) => ({
            id: p.id,
            normalized_name: p.normalized_name,
            canonical_name: p.canonical_name,
            brand: p.brand,
            category: p.category,
            package_size: p.package_size,
            package_unit: p.package_unit,
            package_source: p.package_source,
            bio_status: p.bio_status,
            bio_suggestion: p.bio_status ? null : bioSuggestion(p.canonical_name, p.brand),
          })),
          points,
        });
      }

      // GET /api/products — Produktverwaltung list: every canonical product with purchase
      // stats, searchable by name. Sorted by spend so the products that actually matter surface
      // first instead of an arbitrary 620-row dump.
      if (method === "GET" && path === "/api/products") {
        const search = normalize(url.searchParams.get("search") || "");
        const limit = Math.min(parseInt(url.searchParams.get("limit") || "50", 10), 500);
        const conditions = [];
        const binds = [];
        if (search) {
          conditions.push("p.normalized_name LIKE '%' || ? || '%'");
          binds.push(search);
        }
        const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
        const rows = await env.DB.prepare(
          `SELECT p.id, p.normalized_name, p.canonical_name, p.brand, p.category, p.package_size, p.package_unit,
                  p.package_source, p.bio_status,
                  COUNT(i.id) AS purchase_count, SUM(i.total_price_cents) AS total_cents,
                  COUNT(DISTINCT r.store_id) AS store_count, MAX(r.purchase_date) AS last_purchase
           FROM products p
           LEFT JOIN items i ON i.product_id = p.id
           LEFT JOIN receipts r ON r.id = i.receipt_id
           ${where}
           GROUP BY p.id
           ORDER BY total_cents DESC
           LIMIT ?`
        )
          .bind(...binds, limit)
          .all();
        return json({
          products: rows.results.map((r) => ({
            id: r.id,
            normalized_name: r.normalized_name,
            canonical_name: r.canonical_name,
            brand: r.brand,
            category: r.category,
            package_size: r.package_size,
            package_unit: r.package_unit,
            package_source: r.package_source,
            bio_status: r.bio_status,
            bio_suggestion: r.bio_status ? null : bioSuggestion(r.canonical_name, r.brand),
            purchase_count: r.purchase_count,
            total_amount: fromCents(r.total_cents),
            store_count: r.store_count,
            last_purchase: r.last_purchase,
          })),
        });
      }

      // PUT /api/products/:id — manual correction for the Produktverwaltung tab. The
      // canonical_name/brand/category backfill is a best-effort model guess (documented as
      // such); this is the escape hatch when it's wrong.
      let mp = path.match(/^\/api\/products\/(\d+)$/);
      if (method === "PUT" && mp) {
        const productId = mp[1];
        const existing = await env.DB.prepare(`SELECT id, normalized_name FROM products WHERE id = ?`).bind(productId).first();
        if (!existing) return err("Not found", 404);

        const body = await request.json();
        const cat = ITEM_CATEGORIES.includes(body.category) ? body.category : null;
        const packageSize = body.package_size != null && body.package_size !== "" ? parseFloat(body.package_size) : null;
        const packageUnit = body.package_unit ? normalizeUnit(body.package_unit) || body.package_unit : null;
        const before = await env.DB.prepare(`SELECT package_size, package_unit, package_source, bio_status FROM products WHERE id = ?`)
          .bind(productId)
          .first();
        // Eine geänderte Standardpackung gilt als manuell bestätigt; unverändert behält sie ihre Herkunft.
        const packChanged = packageSize !== before.package_size || packageUnit !== before.package_unit;
        const packageSource = packageSize == null ? null : packChanged ? "manuell" : before.package_source;
        // bio_status nur ändern, wenn mitgeschickt (ja | nein | ungeklaert | null = zurücksetzen).
        const bioGiven = Object.prototype.hasOwnProperty.call(body, "bio_status");
        const bioStatus = bioGiven ? (["ja", "nein", "ungeklaert"].includes(body.bio_status) ? body.bio_status : null) : before.bio_status;
        const bioSource = bioGiven ? (bioStatus ? "nutzer" : null) : undefined;

        await env.DB.prepare(
          `UPDATE products SET canonical_name = ?, brand = ?, category = ?, package_size = ?, package_unit = ?, package_source = ?,
                  bio_status = ?, bio_source = COALESCE(?, bio_source) WHERE id = ?`
        )
          .bind(
            (body.canonical_name || existing.normalized_name).trim(),
            body.brand || null,
            cat,
            packageSize,
            packageUnit,
            packageSource,
            bioStatus,
            bioSource === undefined ? null : bioSource,
            productId
          )
          .run();
        if (bioGiven && bioStatus !== before.bio_status) {
          await env.DB.prepare(
            `INSERT INTO audit_log (entity, entity_id, field, old_value, new_value, source) VALUES ('product', ?, 'bio_status', ?, ?, 'nutzer')`
          )
            .bind(productId, before.bio_status, bioStatus)
            .run();
        }

        const updated = await env.DB.prepare(
          `SELECT id, normalized_name, canonical_name, brand, category, package_size, package_unit, package_source, bio_status FROM products WHERE id = ?`
        )
          .bind(productId)
          .first();
        return json({ product: updated });
      }


      // GET /api/analytics/store-categories — breaks down BY category, so store_category
      // itself isn't a meaningful filter here.
      if (method === "GET" && path === "/api/analytics/store-categories") {
        const { conditions, binds } = analyticsFilter(url, { includeStoreCategory: false });
        const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
        const rows = await env.DB.prepare(
          `SELECT COALESCE(s.category, 'Sonstiges') AS category, COUNT(r.id) AS receipt_count, SUM(r.total_amount_cents) AS total_cents
           FROM stores s JOIN receipts r ON r.store_id = s.id
           ${where}
           GROUP BY category ORDER BY total_cents DESC`
        )
          .bind(...binds)
          .all();
        return json({
          categories: rows.results.map((r) => ({
            category: r.category,
            receipt_count: r.receipt_count,
            total_amount: fromCents(r.total_cents),
          })),
        });
      }

      // GET /api/analytics/item-categories — Lebensmittel-Kategorien; only items whose
      // category was set (i.e. Supermarkt/Bäckerei purchases, see classifyCategories()), and
      // only actual products — Pfand/Rabatt/etc. would otherwise muddy the food breakdown.
      if (method === "GET" && path === "/api/analytics/item-categories") {
        const { conditions, binds } = analyticsFilter(url);
        conditions.push("i.category IS NOT NULL", "i.category != ''", "(i.item_type IS NULL OR i.item_type = 'product')");
        const rows = await env.DB.prepare(
          `SELECT i.category AS category, COUNT(*) AS item_count, SUM(i.total_price_cents) AS total_cents
           FROM items i JOIN receipts r ON r.id = i.receipt_id JOIN stores s ON s.id = r.store_id
           WHERE ${conditions.join(" AND ")}
           GROUP BY i.category ORDER BY total_cents DESC`
        )
          .bind(...binds)
          .all();
        return json({
          categories: rows.results.map((r) => ({
            category: r.category,
            item_count: r.item_count,
            total_amount: fromCents(r.total_cents),
          })),
        });
      }

      // GET /api/analytics/products — Preisvergleich; enriched with the canonical product's
      // brand/package info where known, plus a computed Grundpreis (price per package_size) —
      // computed on the fly rather than stored, since it depends on the price actually paid at
      // that purchase, not a fixed product attribute.
      if (method === "GET" && path === "/api/analytics/products") {
        const name = normalize(url.searchParams.get("name") || "");
        if (!name) return err("name query param required", 400);
        const rows = await env.DB.prepare(
          `SELECT i.name, i.quantity, i.unit_price_cents, i.total_price_cents, r.purchase_date, s.name AS store_name,
                  p.canonical_name, p.brand, p.package_size, p.package_unit
           FROM items i
           JOIN receipts r ON r.id = i.receipt_id
           JOIN stores s ON s.id = r.store_id
           LEFT JOIN products p ON p.id = i.product_id
           WHERE i.normalized_name LIKE '%' || ? || '%' AND (i.item_type IS NULL OR i.item_type = 'product')
           ORDER BY r.purchase_date DESC`
        )
          .bind(name)
          .all();
        return json({
          product: name,
          entries: rows.results.map((r) => {
            const unitPrice = fromCents(r.unit_price_cents);
            const pricePerBaseUnit =
              unitPrice != null && r.package_size ? Math.round((unitPrice / r.package_size) * 10000) / 10000 : null;
            return {
              name: r.name,
              canonical_name: r.canonical_name,
              brand: r.brand,
              quantity: r.quantity,
              unit_price: unitPrice,
              total_price: fromCents(r.total_price_cents),
              purchase_date: r.purchase_date,
              store_name: r.store_name,
              package_size: r.package_size,
              package_unit: r.package_unit,
              price_per_base_unit: pricePerBaseUnit,
            };
          }),
        });
      }

      // GET /api/analytics/top-products
      if (method === "GET" && path === "/api/analytics/top-products") {
        const limit = Math.min(parseInt(url.searchParams.get("limit") || "10", 10), 100);
        const by = url.searchParams.get("by") === "spend" ? "total_spend_cents" : "occurrences";
        const rows = await env.DB.prepare(
          `SELECT normalized_name, COUNT(*) AS occurrences, SUM(total_price_cents) AS total_spend_cents
           FROM items GROUP BY normalized_name ORDER BY ${by} DESC LIMIT ?`
        )
          .bind(limit)
          .all();
        return json({
          products: rows.results.map((r) => ({
            name: r.normalized_name,
            occurrences: r.occurrences,
            total_spend: fromCents(r.total_spend_cents),
          })),
        });
      }

      return err("Not found", 404);
    } catch (e) {
      return err(e.message || "Internal error", 500);
    }
  },
};
