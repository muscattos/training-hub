/**
 * Plain-language explanations of the program's notation (reps, load, tempo, rest, tags…),
 * shown when a value in the program document is tapped. Pure and unit tested.
 */
import { BLOCK_LABELS } from "./workout";
import { KIND_LABELS } from "./summary";
import { WEEK_TYPE_LABELS } from "./document";

export type Explanation = { title: string; body: string[] };

const RIR =
  "RIR (reps in reserve) = kolik opakování ti po sérii ještě zbývá v zásobě s čistou technikou. RIR 0 je selhání, RIR 2 znamená, že bys dal ještě 2 opakování.";

const range = (s: string) => s.replace(/(\d)\s*[-–]\s*(\d)/g, "$1–$2");

export function explainReps(reps: string, sets?: number | null): Explanation {
  const r = reps.trim();
  const body: string[] = [];
  if (sets) body.push(`${sets} ${sets === 1 ? "série" : sets < 5 ? "série" : "sérií"}, v každé ${range(r)}.`);
  const perSide = /\/\s*strana/i.test(r);
  const perDir = /\/\s*směr/i.test(r);
  const core = r.replace(/\/\s*(strana|směr)/i, "").trim();
  if (/^max$/i.test(core)) body.push("Tolik opakování, kolik zvládneš s čistou technikou. Série končí, když se technika začne rozpadat, ne až úplným selháním.");
  else if (/^\d+\s*RM$/i.test(core)) body.push(`${core} = zátěž, se kterou uděláš právě ${parseInt(core)} opakování a víc už ne. Hledá se postupně od lehčích sérií.`);
  else if (/^\d+\s*[-–]\s*\d+$/.test(core))
    body.push(`Rozsah opakování ${range(core)}: zvol zátěž, se kterou se do rozsahu vejdeš. Když zvládneš horní hranici s rezervou, příště přidej.`);
  else if (/^\d+$/.test(core)) body.push(`Přesně ${core} ${Number(core) === 1 ? "opakování" : "opakování"} v sérii.`);
  else if (/^\d+\s*s$/i.test(core)) body.push(`Výdrž nebo práce po dobu ${parseInt(core)} sekund (izometrie, držení pozice nebo práce na čas).`);
  else if (/min/i.test(core)) body.push(`Práce na čas: ${core}.`);
  else if (/km/i.test(core)) {
    body.push(`Vzdálenost ${core}.`);
    if (/≤\s*\d+:\d+/.test(core)) body.push("Číslo za ≤ je cílové tempo v minutách na kilometr (nejpomalejší povolené).");
  } else if (/\d+\s*m\b/.test(core)) body.push(`Vzdálenost ${core} (typicky nošení břemene nebo chůze).`);
  else if (/%/.test(core)) body.push(`${core}: počet opakování jako podíl tvého maxima v daném cviku.`);
  else body.push(`Předpis: ${r}.`);
  if (perSide) body.push("Uvedený počet platí pro každou stranu zvlášť (nejdřív jedna, pak druhá).");
  if (perDir) body.push("Uvedený počet platí pro každý směr pohybu.");
  return { title: `Opakování: ${r}`, body };
}

export function explainLoad(load: string): Explanation {
  const l = load.trim();
  const body: string[] = [];
  if (/RIR/i.test(l)) body.push(RIR);
  if (/\d+\s*%(?!\s*úsilí)/.test(l) && !/úsilí/.test(l)) body.push("Procento z tvého maxima (1RM) v tomhle cviku.");
  if (/úsilí/.test(l)) body.push("Procento úsilí = subjektivně, jak moc se snažíš vůči maximu. 70 % je svižné, ale pohodlné; 90 % už je skoro naplno.");
  if (/^\+/.test(l)) body.push("Přídavná zátěž navíc k vlastní váze (vesta, opasek s kotoučem, jednoručka mezi nohama).");
  else if (/\bkg\b/.test(l)) body.push("Doporučená hmotnost činky, kettlebellu, vesty nebo batohu.");
  if (/\bBW\b/.test(l)) body.push("BW (body weight) = jen vlastní váha.");
  if (/\bJR\b/.test(l)) body.push("JR = jednoručky.");
  if (/\d+\s*RM/i.test(l)) body.push("3RM = nejtěžší zátěž, se kterou uděláš 3 opakování. „k 3RM“ = v sériích postupně dojdi k ní.");
  if (/batoh/.test(l)) body.push("Hmotnost batohu včetně obsahu.");
  if (/guma/.test(l)) body.push("Odporová guma, síla podle popisu.");
  if (/lehk|lehce/.test(l)) body.push("Lehká zátěž: jde o techniku a prokrvení, ne o únavu.");
  if (/submax/.test(l)) body.push("Submaximálně = těžce, ale s rezervou, nikdy do selhání.");
  if (/progresivně/.test(l)) body.push("Progresivně = každou sérii o kousek přidej.");
  if (/ostře/.test(l)) body.push("Ostře = rychle a výbušně, každé opakování s maximální rychlostí.");
  if (/video/.test(l)) body.push("Natoč si sérii na video a zkontroluj techniku.");
  if (!body.length) body.push(`Zátěž podle popisu: ${l}.`);
  return { title: `Zátěž: ${l}`, body };
}

export function explainTempo(tempo: string): Explanation {
  const parts = tempo.split("-").map((p) => p.trim());
  const phase = ["spouštění (excentrická fáze)", "pauza dole", "zvedání (koncentrická fáze)", "pauza nahoře"];
  const sec = (p: string) => (/^x$/i.test(p) ? "výbušně, co nejrychleji" : p === "0" ? "bez pauzy" : `${p} s`);
  const body =
    parts.length === 4
      ? [
          "Tempo jsou čtyři čísla v sekundách pro jednotlivé fáze opakování:",
          ...parts.map((p, i) => `${i + 1}. ${phase[i]}: ${sec(p)}`),
          "Pomalé spouštění zvyšuje čas pod napětím a kontrolu, X na zvedání trénuje rychlost.",
        ]
      : [`Tempo ${tempo}.`];
  return { title: `Tempo ${tempo}`, body };
}

export function explainRest(restS: number): Explanation {
  const m = Math.floor(restS / 60);
  const s = restS % 60;
  const t = m ? `${m} min${s ? ` ${s} s` : ""}` : `${s} s`;
  return {
    title: `Pauza ${t}`,
    body: [
      `Odpočinek ${t} mezi sériemi. Měří se od konce série do začátku další.`,
      "U supersérie se pauza dělá až po posledním cviku kola.",
      "V tréninkovém režimu se pauza po odškrtnutí série odpočítává sama.",
    ],
  };
}

const EVIDENCE: Record<string, string> = {
  Silné: "Podloženo více kvalitními studiemi nebo metaanalýzami s konzistentním výsledkem.",
  Střední: "Podloženo několika studiemi, ale s menšími vzorky nebo ne úplně stejnou populací.",
  Slabé: "Jen omezené nebo nepřímé důkazy; dává smysl, ale jistota je malá.",
  Praxe: "Ověřená trenérská praxe; přímý výzkum chybí, ale metoda se běžně a bezpečně používá.",
  Experimentální: "Nový nebo málo ověřený přístup; používá se opatrně a sleduje se odezva.",
};

export function explainEvidence(tag: string): Explanation {
  return { title: `Štítek důkazů: ${tag}`, body: [EVIDENCE[tag] ?? tag, "Štítek říká, jak silně je cvik nebo metoda na tomhle místě podložená výzkumem."] };
}

const BLOCKS: Record<string, string> = {
  warmup: "Zahřátí těla a kloubů před hlavní prací. Lehce, bez únavy.",
  "knee-prep": "Aktivace a příprava kolene před zátěží: izometrie, lehká práce kvadricepsu a stabilizace.",
  main: "Hlavní silová práce jednotky. Sem patří nejvíc soustředění a nejtěžší série.",
  accessory: "Doplňkové cviky na slabá místa, menší svaly a objem.",
  gpp: "Všeobecná kondiční příprava: nošení, kondice, práce celým tělem.",
  mobility: "Rozsah pohybu a kontrola v krajních polohách.",
  cooldown: "Zklidnění po tréninku, dech a lehké protažení.",
};

export function explainBlock(block: string): Explanation {
  return { title: BLOCK_LABELS[block] ?? block, body: [BLOCKS[block] ?? ""] };
}

export function explainSuperset(letter: string): Explanation {
  return {
    title: `Supersérie ${letter}`,
    body: [
      "Cviky se stejným písmenem se dělají střídavě: jedna série prvního, hned série druhého, pak pauza a další kolo.",
      "Šetří čas a obvykle se párují cviky, které se navzájem neunaví (např. tah a tlak).",
    ],
  };
}

const WEEKS: Record<string, string> = {
  build: "Budovací týden: postupně se přidává zátěž nebo objem.",
  deload: "Odlehčovací týden: méně sérií a lehčí zátěž, aby tělo vstřebalo předchozí práci.",
  test: "Testovací týden: měří se pokrok v testech a podle výsledků se upravuje další blok.",
  taper: "Ladění před cílem: objem klesá, intenzita zůstává, abys přišel čerstvý.",
};

export function explainWeekType(type: string, label: string): Explanation {
  return { title: label, body: [WEEKS[type] ?? type] };
}

const KINDS: Record<string, string> = {
  strength: "Silová jednotka v posilovně.",
  mobility: "Delší jednotka mobility a rozsahu pohybu.",
  "mobility-micro": "Krátký blok mobility na pár minut, klidně doma nebo po jiném tréninku.",
  gpp: "Všeobecná kondiční příprava.",
  ruck: "Chůze s batohem (rucking) na vzdálenost a čas.",
  test: "Testovací jednotka.",
};

export function explainKind(kind: string): Explanation {
  return { title: KIND_LABELS[kind] ?? kind, body: [KINDS[kind] ?? kind] };
}

export function explainSide(side: string): Explanation | null {
  if (side === "each") return { title: "Každá strana", body: ["Cvik se dělá zvlášť na levou i pravou stranu, počet opakování platí pro každou."] };
  if (side === "left") return { title: "Jen levá strana", body: ["Cvik se dělá jen na levou stranu."] };
  if (side === "right") return { title: "Jen pravá strana", body: ["Cvik se dělá jen na pravou stranu."] };
  return null;
}

export function explainTargets(): Explanation {
  return {
    title: "Cíle C1–C4",
    body: [
      "C1 až C4 jsou kontrolní body programu. Každý má cílovou hodnotu testu, kterou bys měl v tu chvíli zvládnout.",
      "Norma L1 je požadavek výběru, ke kterému program směřuje.",
    ],
  };
}

/** Decodes a `data-explain` value ("reps:8-10:3", "load:RIR 2", "tempo:3-1-X-0", "rest:90", …). */
export function explainKey(key: string): Explanation | null {
  const i = key.indexOf(":");
  const kind = i < 0 ? key : key.slice(0, i);
  const v = i < 0 ? "" : key.slice(i + 1);
  switch (kind) {
    case "reps": {
      const j = v.lastIndexOf(":");
      return explainReps(j < 0 ? v : v.slice(0, j), j < 0 ? null : Number(v.slice(j + 1)) || null);
    }
    case "load":
      return explainLoad(v);
    case "tempo":
      return explainTempo(v);
    case "rest":
      return explainRest(Number(v) || 0);
    case "evidence":
      return explainEvidence(v);
    case "block":
      return explainBlock(v);
    case "superset":
      return explainSuperset(v);
    case "week":
      return explainWeekType(v, WEEK_TYPE_LABELS[v] ?? v);
    case "kind":
      return explainKind(v);
    case "side":
      return explainSide(v);
    case "targets":
      return explainTargets();
    default:
      return null;
  }
}
