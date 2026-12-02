# PROJEKT 102 – datový kontrakt (Excel → PDF → Training Hub)

**Jeden soubor `.xlsx` = jediný zdroj pravdy.** Claude projekt ho vytváří, Training Hub ho importuje a PDF se z něj generuje. Názvy listů a sloupců jsou **závazné** a nemění se bez změny verze `schema_version`.

ID: malá písmena, číslice a pomlčky (`front-squat`, `w03-s1`). Všechny reference mezi listy jsou přes ID. Listy, jejichž název začíná `_` (např. `_README`), importér ignoruje. Datum ve formátu `YYYY-MM-DD`. Vzor je v `program-template.xlsx`.

## List `Meta` (klíč / hodnota)
| key | příklad |
|---|---|
| schema_version | 1 |
| program_id | projekt-102-v2 |
| title | Projekt 102 – síla & mobilita |
| start_date | 2026-11-30 |
| target_date | 2027-04-26 |
| version_note | Release v2, navazuje na framework 2026-11-12 |

## List `Phases`
`phase_id` · `name` · `week_from` · `week_to` · `goal` · `notes`

## List `Weeks`
`week_no` · `start_date` · `phase_id` · `type` (`build`/`deload`/`test`/`taper`) · `focus` · `ruck_plan` · `notes`

## List `Sessions`
`session_id` · `week_no` · `day` (`Po`…`Ne`) · `date` · `kind` (`strength`/`mobility`/`mobility-micro`/`gpp`/`ruck`/`test`) · `title` · `duration_min` · `gate_required` (`G0`…`G3`, prázdné = žádná) · `notes`

## List `SessionItems` (pořadí cviků v jednotce)
| sloupec | význam |
|---|---|
| session_id | → Sessions |
| order | 1, 2, 3… |
| block | `warmup`/`knee-prep`/`main`/`accessory`/`gpp`/`mobility`/`cooldown` |
| superset | písmeno pro supersérie (`A`, `B`…) nebo prázdné |
| exercise_id | → Exercises |
| sets | celé číslo |
| reps | `5`, `8-10`, `max`, `30s`, `3x/strana`… |
| load | `RIR 2`, `80 %`, `+20 kg`, `BW`, `14 kg vesta` |
| tempo | `3-1-X-0` nebo prázdné |
| rest_s | pauza mezi sériemi v sekundách |
| side | `both`/`each`/`left`/`right` |
| evidence | `Silné`/`Střední`/`Slabé`/`Praxe`/`Experimentální` |
| note | krátká instrukce pro dnešek |

## List `Exercises` (knihovna)
`exercise_id` · `name_cs` · `name_en` · `category` (`squat`/`hinge`/`pull`/`push`/`carry`/`core`/`plyo`/`mobility`/`locomotion`/`prehab`/`test`) · `equipment` · `what` (co to je) · `purpose` (k čemu je v našem plánu) · `setup` · `execution` (kroky oddělené `|`) · `cues` · `common_errors` · `knee_notes` · `regression_id` · `progression_id` · `video_url` · `sources`

## List `Alternatives` (přesně 5 na cvik)
`exercise_id` · `rank` (1–5, 1 = nejbližší stimul) · `alt_exercise_id` (musí existovat v `Exercises`) · `equipment` · `when` (např. „stroj obsazený“, „jen jednoručky“, „venku“)

## List `Tests` a `Gates`
- `Tests`: `test_id` · `name` · `protocol` · `unit` · `better` (`higher`/`lower`) · `target_c1`…`target_c4` · `norm_spec_l1` · `norm_annual`
- `Gates`: `gate_id` · `unlocks` · `criteria` · `evidence`

## List `Sources`
`source_id` (R73, T07, DOI…) · `citation` · `url` · `evidence_rating`

## Validace (musí projít před exportem)
- Každý `exercise_id` v `SessionItems` a `Alternatives` existuje v `Exercises`.
- Každý cvik použitý v `SessionItems` s blokem `main`, `accessory` nebo `gpp` má právě 5 alternativ.
- Žádná jednotka s `gate_required` vyšší než aktuálně splněná brána se nepoužije bez varování.
- Data v `Weeks` a `Sessions` sedí s `start_date`.
