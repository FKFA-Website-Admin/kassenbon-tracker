const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...CORS },
  });
}

function err(message, status = 400) {
  return json({ error: message }, status);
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
const PACKAGE_SIZE_RE = /(\d+(?:[.,]\d+)?)\s*(ml|l|kg|g)\b/i;
function parsePackageSize(name) {
  const m = (name || "").match(PACKAGE_SIZE_RE);
  if (!m) return { size: null, unit: null };
  return { size: parseFloat(m[1].replace(",", ".")), unit: m[2].toLowerCase() };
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
    `brand is identifiable in the text (e.g. "Kerrygold", "Landliebe"), its brand name — else "". Keep ` +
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
  const row = await env.DB.prepare(
    `INSERT INTO products (normalized_name, canonical_name, brand, category, package_size, package_unit)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(normalized_name) DO UPDATE SET
       canonical_name = COALESCE(?, products.canonical_name),
       brand = COALESCE(products.brand, excluded.brand),
       category = COALESCE(products.category, excluded.category),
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
  if (/^leergut/.test(n)) return "deposit_return";
  if (/^pfand/.test(n)) return total != null && total < 0 ? "deposit_return" : "deposit";
  if (/(rabatt|coupon|gutschein)/.test(n) && total != null && total < 0) return "discount";
  return "product";
}

async function replaceItems(env, receiptId, items) {
  await env.DB.prepare(`DELETE FROM items WHERE receipt_id = ?`).bind(receiptId).run();
  const stmts = [];
  for (const it of items || []) {
    const cat = ITEM_CATEGORIES.includes(it.category) ? it.category : null;
    const itemType = correctItemType(it.name, it.total_price, it.item_type);
    const normalizedName = normalize(it.name);
    const { size: packageSize, unit: packageUnit } = parsePackageSize(it.name);
    const productId = await findOrCreateProduct(env, normalizedName, it.canonical_name, it.brand, cat, packageSize, packageUnit);
    stmts.push(
      env.DB.prepare(
        `INSERT INTO items (receipt_id, name, normalized_name, quantity, unit_price_cents, total_price_cents, category, item_type, product_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        receiptId,
        it.name,
        normalizedName,
        it.quantity ?? 1,
        toCents(it.unit_price),
        toCents(it.total_price),
        cat,
        itemType,
        productId
      )
    );
  }
  if (stmts.length) await env.DB.batch(stmts);
}

// Price-comparison alert: for each just-saved item, look for the same canonical
// product bought in the same quantity at a *different* store, and flag it when this
// price differs meaningfully from what was paid there. Deliberately conservative:
// exact product (via product_id, not just similar text) and exact quantity match —
// per the user's own framing ("gleiches Produkt mit gleicher Menge") — plus a noise
// floor (under 5 cents or under 3% is typical price/rounding variation, not a real
// difference worth surfacing). Capped to the 5 largest differences so a big shop
// doesn't produce a wall of alerts.
async function findPriceAlerts(env, receiptId, storeId) {
  const items = await env.DB.prepare(
    `SELECT i.id, i.quantity, i.unit_price_cents, i.product_id, COALESCE(p.canonical_name, i.name) AS display_name
     FROM items i LEFT JOIN products p ON p.id = i.product_id
     WHERE i.receipt_id = ? AND i.product_id IS NOT NULL AND i.unit_price_cents IS NOT NULL
       AND (i.item_type IS NULL OR i.item_type = 'product')`
  )
    .bind(receiptId)
    .all();

  const alerts = [];
  for (const item of items.results) {
    const rows = await env.DB.prepare(
      `SELECT i.unit_price_cents, s.name AS store_name, r.purchase_date
       FROM items i
       JOIN receipts r ON r.id = i.receipt_id
       JOIN stores s ON s.id = r.store_id
       WHERE i.product_id = ? AND i.quantity = ? AND r.store_id != ?
         AND i.unit_price_cents IS NOT NULL AND (i.item_type IS NULL OR i.item_type = 'product')
       ORDER BY r.purchase_date DESC, r.id DESC`
    )
      .bind(item.product_id, item.quantity, storeId)
      .all();
    if (!rows.results.length) continue;

    // Most recent price per other store — an old price from years ago is a weaker
    // signal than what that store charged the last time this exact product was seen.
    const latestByStore = new Map();
    for (const row of rows.results) {
      if (!latestByStore.has(row.store_name)) latestByStore.set(row.store_name, row.unit_price_cents);
    }

    let best = null;
    for (const [storeName, priceCents] of latestByStore) {
      const diff = item.unit_price_cents - priceCents;
      if (!best || Math.abs(diff) > Math.abs(best.diff)) best = { storeName, priceCents, diff };
    }
    if (!best) continue;

    const diffAbs = Math.abs(best.diff);
    const pct = best.priceCents ? (diffAbs / best.priceCents) * 100 : 0;
    if (diffAbs < 5 || pct < 3) continue;

    alerts.push({
      item_name: item.display_name,
      current_price: fromCents(item.unit_price_cents),
      compare_store: best.storeName,
      compare_price: fromCents(best.priceCents),
      direction: best.diff > 0 ? "teurer" : "günstiger",
      diff_amount: fromCents(diffAbs),
      diff_percent: Math.round(pct),
    });
  }

  alerts.sort((a, b) => b.diff_amount - a.diff_amount);
  return alerts.slice(0, 5);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    if (method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS });
    }

    try {
      // POST /api/receipts/parse — Phase 1: extract only, no persistence
      if (method === "POST" && path === "/api/receipts/parse") {
        const body = await request.json();
        if (!body.image_base64) return err("image_base64 required", 400);
        const extraction = await extractReceipt(env, body.image_base64, body.media_type || "image/jpeg");

        const itemNames = (extraction.items || []).map((it) => it.name);
        const categories = await classifyCategories(env, extraction.store_name, extraction.store_address, itemNames);
        extraction.store_category = categories.store_category;
        extraction.chain_name = categories.chain_name;
        (extraction.items || []).forEach((it, i) => {
          it.category = categories.item_categories[i] || "";
          it.canonical_name = categories.item_canonical_names[i] || it.name;
          it.brand = categories.item_brands[i] || "";
        });

        return json({ extraction });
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
        return json({ receipt, price_alerts: priceAlerts }, 201);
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
          `SELECT r.id, r.purchase_date, r.currency, r.total_amount_cents, s.name AS store_name, s.category AS store_category,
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
          `SELECT s.id, s.name, s.address, s.category, COUNT(r.id) AS receipt_count, SUM(r.total_amount_cents) AS total_cents
           FROM stores s LEFT JOIN receipts r ON r.store_id = s.id
           WHERE s.merged_into_id IS NULL
           GROUP BY s.id ORDER BY total_cents DESC`
        ).all();
        return json({
          stores: rows.results.map((s) => ({
            id: s.id,
            name: s.name,
            address: s.address,
            category: s.category,
            receipt_count: s.receipt_count,
            total_amount: fromCents(s.total_cents),
          })),
        });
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
        return json({ products });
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
        const packageUnit = body.package_unit || null;

        await env.DB.prepare(
          `UPDATE products SET canonical_name = ?, brand = ?, category = ?, package_size = ?, package_unit = ? WHERE id = ?`
        )
          .bind(
            (body.canonical_name || existing.normalized_name).trim(),
            body.brand || null,
            cat,
            packageSize,
            packageUnit,
            productId
          )
          .run();

        const updated = await env.DB.prepare(
          `SELECT id, normalized_name, canonical_name, brand, category, package_size, package_unit FROM products WHERE id = ?`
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
