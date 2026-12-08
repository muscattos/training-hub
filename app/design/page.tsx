import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Clock, Footprints, Heart, Mountain, Timer, Zap } from "lucide-react";
import { ZoneBars } from "@/components/activity/zone-bars";
import { SegmentedDemo } from "@/components/design/segmented-demo";
import { Brand } from "@/components/layout/brand";
import { EmptyState } from "@/components/layout/empty-state";
import { TalonMark } from "@/components/layout/talon-mark";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StatTile } from "@/components/ui/stat-tile";
import { ACTIVITY_TYPES, type ActivityType } from "@/lib/activities/activity-type";
import { CATEGORY_COLORS } from "@/lib/calendar/category";
import { SERIES, ZONE_COLORS } from "@/lib/design/palette";
import { SAMPLE_ZONES } from "@/lib/design/sample";
export const metadata: Metadata = {
  title: "Design",
  description: "TALON design language: logo, barvy, písmo, komponenty",
  robots: { index: false, follow: false },
};

const NEUTRALS = [
  ["--background", "Podklad stránky"],
  ["--card", "Karta, panel"],
  ["--popover", "Vyskakovací vrstva"],
  ["--muted", "Tlumená plocha"],
  ["--accent", "Hover, výběr"],
  ["--border", "Linka"],
  ["--muted-foreground", "Vedlejší text"],
  ["--foreground", "Text"],
] as const;

const SEMANTIC = [
  ["--primary", "Akce, aktuální výběr"],
  ["--success", "Splněno, připravený"],
  ["--warning", "Opatrně"],
  ["--destructive", "Chyba, vynecháno"],
  ["--info", "Informace"],
] as const;

const TYPE_SCALE = [
  { name: "Display", cls: "font-display text-[2.5rem] leading-none font-semibold", spec: "Barlow Condensed 600 · 40/40 · čísla", sample: "4:35 /km" },
  { name: "H1", cls: "font-display text-[2rem] leading-tight font-semibold", spec: "Barlow Condensed 600 · 32/40", sample: "Dnes" },
  { name: "H2 / karta", cls: "font-display text-xl font-semibold", spec: "Barlow Condensed 600 · 20/28 (karta 18)", sample: "Plán na dnes" },
  { name: "Popisek", cls: "label-caps", spec: "Barlow Condensed 600 · 12 · kapitálky +6 %", sample: "Ø tep" },
  { name: "Text", cls: "text-base", spec: "Barlow 400 · 16/24 (UI 14/20)", sample: "Příliš žluťoučký kůň úpěl ďábelské ódy." },
  { name: "Drobný", cls: "text-muted-foreground text-xs", spec: "Barlow 400 · 12/16 · vedlejší text", sample: "Klepni na den a otevře se v kalendáři" },
];

const VOICE = [
  ["Prázdný plán", "Dnes nic naplánováno. Vyber jednotku, nebo si dej volno."],
  ["Chybějící check-in", "Dnešní check-in ještě chybí. Zabere 20 vteřin."],
  ["Po uložení série", "Uloženo. Pauza 2:00, pak další série."],
  ["Varování", "Tři dny pod průměrem. Zvaž lehčí den."],
  ["Chyba synchronizace", "Garmin teď neodpovídá. Zkusím to znovu za hodinu, nic se neztratí."],
];

function Section({ id, title, intro, children }: { id: string; title: string; intro?: string; children: ReactNode }) {
  return (
    <section id={id} className="flex scroll-mt-20 flex-col gap-5 border-t pt-10">
      <div className="flex max-w-2xl flex-col gap-1.5">
        <h2 className="font-display text-[1.75rem] leading-tight font-semibold">{title}</h2>
        {intro && <p className="text-muted-foreground">{intro}</p>}
      </div>
      {children}
    </section>
  );
}

function Swatch({ token, label }: { token: string; label: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="size-10 shrink-0 rounded-md border" style={{ background: `var(${token})` }} />
      <div className="min-w-0">
        <p className="font-mono text-xs">{token}</p>
        <p className="text-muted-foreground text-xs">{label}</p>
      </div>
    </div>
  );
}

/** Desktop workout-detail sample: header, readouts, zones and laps, built from the production pieces. */
function WorkoutDetailSample() {
  const laps = [
    ["1", "2,00 km", "11:42", "5:51", "128"],
    ["2", "0,80 km", "3:02", "3:48", "168"],
    ["3", "0,80 km", "3:00", "3:45", "171"],
    ["4", "0,80 km", "2:59", "3:44", "173"],
  ];
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <p className="text-muted-foreground text-sm">
            Středa 9. prosince · 6:12 · <span style={{ color: SERIES.blue }}>Běh</span>
          </p>
          <h3 className="font-display text-[2rem] leading-tight font-semibold">Intervaly 6×800 m</h3>
        </div>
        <span className="bg-success/15 text-success rounded-sm px-2.5 py-1 text-sm font-semibold">Splněno podle plánu</span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        <StatTile label="Čas" value="58:20" icon={Clock} />
        <StatTile label="Vzdálenost" value="10,4 km" icon={Footprints} />
        <StatTile label="Tempo" value="5:37 /km" icon={Timer} />
        <StatTile label="Ø tep" value="152 bpm" icon={Heart} accent={ZONE_COLORS[3]} />
        <StatTile label="Převýšení" value="86 m" icon={Mountain} />
        <StatTile label="hrTSS" value="78" icon={Zap} hint="Zátěž podle tepu" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Čas v zónách</CardTitle>
            <CardDescription>%HRR podle zón platných v den tréninku</CardDescription>
          </CardHeader>
          <CardContent>
            <ZoneBars seconds={SAMPLE_ZONES.seconds} lowerBounds={SAMPLE_ZONES.lowerBounds} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Kola</CardTitle>
            <CardDescription>Automatická kola z hodinek</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-hidden rounded-md border">
              <table className="num w-full text-sm">
                <thead className="bg-muted/50">
                  <tr className="text-left">
                    {["Kolo", "Vzdálenost", "Čas", "Tempo", "Ø tep"].map((h, i) => (
                      <th key={h} className={`label-caps px-3 py-2 ${i ? "text-right" : ""}`}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {laps.map((l) => (
                    <tr key={l[0]} className="border-t">
                      {l.map((c, i) => (
                        <td key={i} className={`px-3 py-2 ${i ? "text-right" : "text-muted-foreground"}`}>
                          {c}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function DesignPage() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="bg-background sticky top-0 z-20 border-b pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-4 px-4">
          <Brand href="/design" />
          <div className="flex items-center gap-3">
            <span className="label-caps hidden sm:inline">Design language</span>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-col gap-12 px-4 pt-10 pb-24">
        <div className="flex max-w-3xl flex-col gap-4">
          <h1 className="font-display text-5xl leading-none font-bold">Talon</h1>
          <p className="text-muted-foreground text-lg">
            Tréninkový deník pro hybridního sportovce před výběrem: běh, pochod se zátěží, síla, mobilita a ranní
            připravenost. Přesný, klidný a rychlý jako dobře seřízená výstroj. Sebevědomí z přesnosti, ne z hluku.
          </p>
          <p className="text-muted-foreground text-sm">Všechna čísla a jména na této stránce jsou ukázková data.</p>
        </div>

        <Section id="logo" title="Logo" intro="Jeden geometrický dráp: rovná základna, zahnutý hrot. Čitelný od 16 px, funguje v barvě i jednobarevně.">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="bg-card notch flex h-36 items-center justify-center rounded-lg border">
              <TalonMark className="text-primary size-20" />
            </div>
            <div className="bg-card flex h-36 flex-col items-center justify-center gap-4 rounded-lg border">
              <div className="flex items-end gap-4">
                {(["size-4", "size-6", "size-8", "size-12"] as const).map((s) => (
                  <TalonMark key={s} className={`text-primary ${s}`} />
                ))}
              </div>
              <div className="flex items-end gap-3">
                {(["size-4", "size-6", "size-8", "size-12"] as const).map((s) => (
                  <span key={s} className="bg-primary text-primary-foreground grid place-items-center rounded-sm p-1">
                    <TalonMark className={s} />
                  </span>
                ))}
              </div>
            </div>
            <div className="flex h-36 items-center justify-center gap-2.5 rounded-lg border bg-[#f6f6f3] text-[#171913]">
              <TalonMark className="size-8 text-[#9d6311]" />
              <span className="font-display text-2xl font-bold tracking-[0.14em] uppercase">Talon</span>
            </div>
            <div className="flex h-36 items-center justify-center gap-2.5 rounded-lg border bg-[#0e0f0b] text-[#f0eee9]">
              <TalonMark className="size-8" />
              <span className="font-display text-2xl font-bold tracking-[0.14em] uppercase">Talon</span>
            </div>
          </div>
          <p className="text-muted-foreground text-sm">
            Varianty: značka (ikona aplikace, favicon), slovní značka v Barlow Condensed 700 s prostrkáním 14 % a jejich spojení.
            Světlá, tmavá a jednobarevná verze. Kolem značky nech volné místo aspoň polovinu její výšky.
          </p>
        </Section>

        <Section
          id="barvy"
          title="Barvy"
          intro="Olivový grafit jako eloxovaná výstroj, kostní bílá pro text a jantar dravčích pařátů jako jediný akcent. Akcent patří akcím a aktuálnímu výběru, nikdy dekoraci. Tmavé téma je výchozí; přepni vpravo nahoře."
        >
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="grid grid-cols-2 gap-4">
              {NEUTRALS.map(([t, l]) => (
                <Swatch key={t} token={t} label={l} />
              ))}
            </div>
            <div className="grid grid-cols-2 gap-4 content-start">
              {SEMANTIC.map(([t, l]) => (
                <Swatch key={t} token={t} label={l} />
              ))}
            </div>
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="flex flex-col gap-2">
              <h3 className="font-display text-lg font-semibold">Tepové zóny Z1–Z5</h3>
              <div className="flex overflow-hidden rounded-md border">
                {ZONE_COLORS.slice(1).map((c, i) => (
                  <div key={c} className="flex h-16 flex-1 items-end p-2" style={{ background: c }}>
                    <span className="font-display text-sm font-semibold text-[#0e0f0b]">Z{i + 1}</span>
                  </div>
                ))}
              </div>
              <p className="text-muted-foreground text-sm">
                Jeden odstín, seřazený od světlé po tmavou: pořadí přečte i barvoslepý. Ověřeno validátorem palety v obou tématech.
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <h3 className="font-display text-lg font-semibold">Kategorie a grafy</h3>
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
                {(Object.keys(CATEGORY_COLORS) as ActivityType[])
                  .filter((k) => k !== "mtb" && k !== "karate")
                  .map((k) => (
                    <div key={k} className="flex flex-col gap-1">
                      <span className="h-8 rounded-sm" style={{ background: CATEGORY_COLORS[k] }} />
                      <span className="text-muted-foreground truncate text-xs">{ACTIVITY_TYPES[k]}</span>
                    </div>
                  ))}
              </div>
              <p className="text-muted-foreground text-sm">
                Pevné pořadí osmi odstínů, nikdy se necyklí. Sport má vždy stejnou barvu: v kalendáři, seznamu i grafu.
              </p>
            </div>
          </div>
        </Section>

        <Section id="pismo" title="Písmo" intro="Barlow na text a ovládání, Barlow Condensed na nadpisy a odečty čísel. Obě mají českou diakritiku a tabulkové číslice, takže tempo a časy neskáčou.">
          <div className="divide-y rounded-lg border">
            {TYPE_SCALE.map((t) => (
              <div key={t.name} className="grid gap-1 px-4 py-4 sm:grid-cols-[10rem_1fr_16rem] sm:items-baseline">
                <span className="label-caps">{t.name}</span>
                <span className={t.cls}>{t.sample}</span>
                <span className="text-muted-foreground text-xs">{t.spec}</span>
              </div>
            ))}
          </div>
        </Section>

        <Section id="komponenty" title="Komponenty" intro="Ostré rohy (4–6 px), vlasové linky místo stínů, jeden zkosený roh u karet. Dotykové cíle aspoň 40 px na telefonu.">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Tlačítka a přepínač</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <div className="flex flex-wrap gap-2">
                  <Button>Odcvičit</Button>
                  <Button variant="outline">Plánování</Button>
                  <Button variant="secondary">Zrušit</Button>
                  <Button variant="ghost">Detail</Button>
                  <Button variant="destructive">Smazat</Button>
                </div>
                <SegmentedDemo />
                <div className="flex flex-wrap gap-2 text-xs font-semibold">
                  <span className="bg-success/15 text-success rounded-sm px-2 py-0.5">Splněno</span>
                  <span className="bg-warning/15 text-warning rounded-sm px-2 py-0.5">Částečně</span>
                  <span className="bg-destructive/15 text-destructive rounded-sm px-2 py-0.5">Vynecháno</span>
                  <span className="bg-secondary rounded-sm px-2 py-0.5">Naplánováno</span>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Formulář</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="d-load">Zátěž (kg)</Label>
                  <Input id="d-load" inputMode="decimal" defaultValue="15" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="d-note">Poznámka</Label>
                  <Input id="d-note" placeholder="Jak se to šlo?" aria-describedby="d-note-hint" />
                  <p id="d-note-hint" className="text-muted-foreground text-xs">
                    Vidí ji i trenér.
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <StatTile label="Fitness" value="54" icon={Zap} accent={SERIES.blue} size="lg" />
            <StatTile label="Běh tento týden" value="32,5 km" icon={Footprints} />
            <StatTile label="Tempo" value="4:35 /km" icon={Timer} />
            <StatTile label="Klidový tep" value="47 bpm" icon={Heart} hint="Ø 7 dní" />
          </div>
          <EmptyState title="Zatím žádné aktivity">
            <Button size="sm" variant="outline">
              Nahrát FIT soubor
            </Button>
          </EmptyState>
        </Section>

        <Section id="dnes" title="Ukázka: Dnes na telefonu" intro="Skutečné komponenty aplikace s ukázkovými daty, vykreslené v šířce telefonu (390 px) i tabletu.">
          <div className="flex flex-wrap items-start justify-center gap-6">
            <iframe
              src="/design/today"
              title="Ukázka obrazovky Dnes na telefonu"
              className="bg-background h-[844px] w-[390px] max-w-full rounded-[22px] border-4 border-[#2d2e29]"
            />
            <iframe
              src="/design/today"
              title="Ukázka obrazovky Dnes na tabletu"
              className="bg-background hidden h-[844px] w-[820px] max-w-full rounded-[18px] border-4 border-[#2d2e29] xl:block"
            />
          </div>
        </Section>

        <Section id="detail" title="Ukázka: detail tréninku na počítači">
          <WorkoutDetailSample />
        </Section>

        <Section id="hlas" title="Hlas a tón" intro="Krátce, přímo, jako dobrý trenér. Tykáme. Žádné vykřičníky ani emoji. Chyba říká, co se stalo a co dál.">
          <dl className="divide-y rounded-lg border">
            {VOICE.map(([k, v]) => (
              <div key={k} className="grid gap-1 px-4 py-3 sm:grid-cols-[14rem_1fr]">
                <dt className="label-caps pt-0.5">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </Section>

        <Section id="pohyb" title="Pohyb" intro="Pohyb jen hlásí změnu stavu. Žádné nástupy stránek ani poskakování.">
          <ul className="text-muted-foreground grid gap-2 text-sm sm:grid-cols-3">
            <li className="rounded-md border p-3">
              <b className="text-foreground">150 ms</b> hover a stisk, ease-out. Stisk tlačítka = posun o 1 px.
            </li>
            <li className="rounded-md border p-3">
              <b className="text-foreground">200 ms</b> rozbalení panelu, přepnutí záložky. Jen transform a opacity.
            </li>
            <li className="rounded-md border p-3">
              <b className="text-foreground">prefers-reduced-motion</b>: všechny přechody se vypnou, obsah zůstane.
            </li>
          </ul>
        </Section>
      </main>
    </div>
  );
}
