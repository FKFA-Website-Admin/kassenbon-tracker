// Vergleichslogik (V2, Lieferung 2) als reine Funktionen — ohne Datenbank, mit Tests.
// Grundsatz: Ein Preis zählt nur dann als Sparalternative, wenn Menge, Bio-Anforderung und
// Freigabe geklärt sind. Alles andere wird mit einem ausdrücklichen Status angezeigt, aber
// nie in eine Ersparnis eingerechnet.
import { basePrice, isStale } from "./pack.js";

export const APPROVALS = ["identisch", "gleichwertig_freigegeben", "test_offen", "abgelehnt", "unklar"];
export const APPROVED = ["identisch", "gleichwertig_freigegeben"];
export const BASE_UNITS = ["kg", "l", "Stück"];

export const STATUS = {
  OK: "vergleichbar",
  TEST: "Geschmackstest offen",
  BIO: "Bio-Abweichung",
  QTY: "Menge fehlt",
  STALE: "Preis veraltet",
  NO: "nicht vergleichbar",
};

// "Bio Greno" / "Biogreno" impliziert Bio auch ohne gesetztes Bio-Feld. Sonst zählt nur ein
// ausdrücklich gesetzter Status; ein fehlender Wert ist "ungeklärt" (null), nicht "nein".
export function effectiveBio(status, name, brand) {
  if (status === "ja" || status === "nein") return status;
  const t = `${name || ""} ${brand || ""}`.toLowerCase();
  if (/(^|[^a-zäöüß])(bio ?)?greno([^a-zäöüß]|$)/.test(t)) return "ja";
  return null;
}

// Bewertet EINEN Preispunkt (Markt × Produktvariante) im Kontext einer Vergleichsgruppe.
// point: { price_cents, pack_qty, pack_unit, pack_ok, observed_at, is_offer, offer_until, bio_status, name, brand }
// pack_ok = Menge ist bestätigt (bzw. lose Ware mit sicherem Gewicht).
export function evaluatePoint(point, member, group, now = new Date(), staleDays = 60) {
  const bp = point.pack_ok ? basePrice(point.price_cents, point.pack_qty, point.pack_unit) : null;
  const base = { base_price: bp ? bp.value : null, base_unit: bp ? bp.unit : null };
  const offerExpired = !!point.is_offer && !!point.offer_until && point.offer_until < now.toISOString().slice(0, 10);
  const mk = (status, detail, extra) => ({ status, detail: detail || null, ...base, offer_expired: offerExpired, counts: status === STATUS.OK, ...(extra || {}) });

  if (!bp) return mk(STATUS.QTY, "Packungsmenge nicht bestätigt");
  if (group.base_unit && bp.unit !== group.base_unit) return mk(STATUS.NO, `Einheit ${bp.unit} passt nicht zu ${group.base_unit}`);

  if (group.require_bio) {
    const bio = effectiveBio(point.bio_status || member.bio_status, point.name, point.brand);
    // bio_blocked: Bio ist hier das EINZIGE Hindernis — daraus kann ein Nicht-Bio-Hinweis werden.
    if (bio !== "ja") return mk(STATUS.BIO, bio === "nein" ? "kein Bio" : "Bio ungeklärt", { bio_blocked: true });
  }

  const approval = member.approval || "unklar";
  if (approval === "test_offen") return mk(STATUS.TEST);
  if (approval === "abgelehnt") return mk(STATUS.NO, "abgelehnt");
  if (!APPROVED.includes(approval)) return mk(STATUS.NO, "Freigabe unklar");

  if (offerExpired) return mk(STATUS.STALE, "Angebot abgelaufen");
  if (isStale(point.observed_at, now, staleDays)) return mk(STATUS.STALE);
  return mk(STATUS.OK);
}

// Bester gültiger Grundpreis (nur Status "vergleichbar"), getrennt nach Normalpreis und Angebot.
export function bestValid(points) {
  const pick = (arr) => arr.reduce((b, p) => (b == null || p.base_price < b.base_price ? p : b), null);
  const valid = points.filter((p) => p.counts && p.base_price != null);
  return { normal: pick(valid.filter((p) => !p.is_offer)), offer: pick(valid.filter((p) => p.is_offer)) };
}

// Bio bevorzugt, Nicht-Bio nur als Hinweis: Ein Nicht-Bio-Preis, der sonst alle Kriterien erfüllt
// (Menge, Freigabe, frisch), aber an der Bio-Anforderung scheitert, zählt NICHT als Ersparnis.
// Er wird jedoch angezeigt, wenn er deutlich günstiger ist als der beste Bio-Preis
// (mindestens `percent` Prozent) bzw. wenn es gar keinen Bio-Preis gibt.
export function nonBioHint(evaluated, groupBase, member, group, now, staleDays, percent, bestBioBasePrice) {
  const alt = evaluatePoint(evaluated.point, member, { ...group, require_bio: 0 }, now, staleDays);
  if (!evaluated.ev.bio_blocked || !alt.counts || alt.base_price == null) return null;
  if (bestBioBasePrice != null) {
    const cheaperBy = ((bestBioBasePrice - alt.base_price) / bestBioBasePrice) * 100;
    if (cheaperBy < percent) return null;
    return { base_price: alt.base_price, base_unit: alt.base_unit, percent_cheaper: Math.round(cheaperBy), bio_detail: evaluated.ev.detail };
  }
  return { base_price: alt.base_price, base_unit: alt.base_unit, percent_cheaper: null, bio_detail: evaluated.ev.detail };
}
