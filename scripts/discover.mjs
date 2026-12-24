import { writeFileSync } from "node:fs";
const area = process.argv[2] || "Salt Lake";
const headers = { "user-agent": "ELORAStudioLeadFinder/1.0 (contact.elorastudio@gmail.com)" };
async function json(url, init = {}) {
  const res = await fetch(url, { ...init, headers, signal: AbortSignal.timeout(90000) });
  if (!res.ok) throw new Error(`${new URL(url).host} answered ${res.status}. Wait a few minutes and try again.`);
  return res.json();
}

const [place] = await json("https://nominatim.openstreetmap.org/search?" + new URLSearchParams({ q: `${area}, Kolkata, West Bengal`, format: "json", limit: "1" }));
if (!place) throw new Error(`Area "${area}" not found. Try another spelling.`);
const near = `(around:1500,${place.lat},${place.lon})["name"]`;
const query = `[out:json][timeout:60];(
  nwr["shop"]${near}; nwr["office"~"^(company|estate_agent|logistics|lawyer|accountant|architect|educational_institution)$"]${near};
  nwr["amenity"~"^(restaurant|cafe|clinic|dentist|prep_school|training)$"]${near};
  nwr["tourism"~"^(hotel|guest_house)$"]${near}; nwr["craft"]${near}; );out tags center;`;
const { elements } = await json("https://overpass-api.de/api/interpreter", { method: "POST", body: new URLSearchParams({ data: query }) });

function industry(t) {
  if (t.shop === "wholesale") return "Wholesale distributor";
  if (t.shop) return "Retail store";
  if (t.craft) return "Manufacturer";
  if (t.tourism) return "Hospitality";
  if (["restaurant", "cafe"].includes(t.amenity)) return "Restaurant";
  if (["clinic", "dentist"].includes(t.amenity)) return "Clinic";
  if (["prep_school", "training"].includes(t.amenity) || t.office === "educational_institution") return "Coaching institute";
  if (t.office === "estate_agent") return "Real estate";
  if (t.office === "logistics") return "Logistics";
  return "Professional services";
}
const rows = elements.filter(e => !e.tags.brand).map(({ type, id, tags: t }) => ({
  business_name: t.name, industry: industry(t), category: t.shop || t.amenity || t.office || t.tourism || t.craft, location: area,
  website: t.website || t["contact:website"], email: t.email || t["contact:email"],
  phone: (t.phone || t["contact:phone"] || t["contact:mobile"])?.split(";")[0],
  source_url: `https://www.openstreetmap.org/${type}/${id}`, notes: "From OpenStreetMap, verify before contact",
}));
const reach = r => (r.phone ? 1 : 0) + (r.email ? 1 : 0) + (r.website ? 1 : 0);
rows.sort((a, b) => reach(b) - reach(a));
const cols = ["business_name", "industry", "category", "location", "website", "email", "phone", "source_url", "notes"];
const cell = v => `"${String(v ?? "").replace(/^([=@\t\r-])/, "'$1").replaceAll('"', '""')}"`;
const file = `leads-${area.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.csv`;
writeFileSync(file, "\ufeff" + [cols.join(","), ...rows.slice(0, 100).map(r => cols.map(c => cell(r[c])).join(","))].join("\n"));
console.log(`Saved ${Math.min(rows.length, 100)} businesses to ${file} (${rows.filter(r => reach(r)).length} of ${rows.length} found have a phone, email or website)`);
