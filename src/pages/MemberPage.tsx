import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { abilitiesInGen, type MoveData } from "../data/fiche";
import { useDataFile, useLearnsets } from "../data/hooks";
import { statsInGen, typesInGen } from "../data/logic";
import { spriteForGame, useMedia } from "../data/media";
import type { Names, Pokemon } from "../data/schema";
import { useData } from "../data/store";
import { TYPE_NAMES, typeKey } from "../data/types";
import { useUndo } from "../state/undo";
import { learnsetKeysFor, teamContext } from "../team/context";
import type { Member } from "../team/model";
import {
  EV_PRESETS,
  finalStats,
  IV_PRESETS,
  natureMultiplier,
  setTraining,
  SP_PRESETS,
  trainingMax,
  trainingTotal,
} from "../team/rules";
import { setMember, updateTeam, useTeam } from "../team/store";
import { BallLoader } from "../components/BallLoader";
import { PokemonVisual } from "../components/pokedex/PokemonImage";
import {
  ItemSheet,
  MoveSheet,
  type ItemData,
} from "../components/team/Pickers";
import { TypeChip } from "../components/ui/TypeChip";
import { Toggle } from "../components/ui/Toggle";
import { IconBack } from "../components/icons";
import styles from "./pages.module.css";
import tm from "../components/team/team.module.css";

const STAT_SHORT = ["PV", "Atq", "Déf", "Atq. Spé.", "Déf. Spé.", "Vit"];
type Ability = { id: number; n: Names; d?: string };

/** Édition d'un membre : tous les champs, adaptés au jeu de l'équipe ; enregistrement immédiat. */
export function MemberPage() {
  const { id, index } = useParams();
  const slot = Number(index);
  const team = useTeam(id);
  const { core } = useData();
  const navigate = useNavigate();
  const undo = useUndo();
  const media = useMedia();
  const moves = useDataFile<MoveData[]>("moves.json");
  const items = useDataFile<ItemData[]>("items.json");
  const abilities = useDataFile<Ability[]>("abilities.json");
  const [sheet, setSheet] = useState<
    null | { kind: "move"; slot: number } | { kind: "item" }
  >(null);

  const member = team?.members[slot];
  const p =
    member && core
      ? core.pokemon.find((x) => x.id === member.pokemonId)
      : undefined;
  const s = p && core ? core.species.find((x) => x.id === p.sp) : undefined;
  const lsKeys = core && team && s ? learnsetKeysFor(core, team, s.dex) : [];
  const { data: learnsets } = useLearnsets(lsKeys);

  // Attaques apprenables : la variété, sinon sa forme de base (Méga, formes de combat)
  const learnable = useMemo(() => {
    if (!learnsets || !p || !core) return new Set<number>();
    const base = core.pokemon.find((x) => x.sp === p.sp && x.def);
    let list = learnsets.flatMap((ls) => ls.p[p.id] ?? []);
    if (!list.length && base)
      list = learnsets.flatMap((ls) => ls.p[base.id] ?? []);
    return new Set(list.map(([m]) => m));
  }, [learnsets, p, core]);

  if (!core || team === undefined) return <BallLoader label="Chargement…" />;
  if (!team || !member || !p || !s)
    return (
      <div className={`glass hud ${styles.empty}`}>
        <h2>Membre introuvable</h2>
        <button
          className={styles.primary}
          onClick={() => navigate(team ? `/equipes/${team.id}` : "/equipes")}
        >
          Retour
        </button>
      </div>
    );

  const { ctx, rules } = teamContext(core, team);
  const save = (patch: Partial<Member>) =>
    setMember(team, slot, { ...member, ...patch });
  const varieties = s.v
    .map((vid) => core.pokemon.find((x) => x.id === vid)!)
    .filter(Boolean);
  const megas = varieties.filter(
    (v) => v.kind === "mega" || v.kind === "primal",
  );
  const hasGmax = varieties.some((v) => v.kind === "gmax");
  const battleForm: Pokemon =
    (member.mega && core.pokemon.find((x) => x.id === member.mega)) || p;
  const types = typesInGen(battleForm, ctx.gen);
  const nature = core.natures.find((n) => n.id === member.nature);
  const name = p.def ? s.n.fr : (p.n?.fr ?? s.n.fr);

  // Stats : Gén. 1 → la stat Spécial sert d'Atq. Spé. et de Déf. Spé.
  const base = statsInGen(battleForm, ctx.gen);
  if (rules.special) {
    const special = battleForm.stp?.find(
      (x) => x.until >= 1 && x.s[8] !== undefined,
    )?.s[8];
    if (special !== undefined) base[3] = base[4] = special;
  }
  const level = rules.fixedLevel ?? member.level;
  const stats = finalStats({
    base,
    level,
    evs: member.evs,
    ivs: member.ivs,
    nature,
    rules,
  });
  const evTotal = member.evs.reduce((a, b) => a + b, 0);
  const statRows = rules.special ? [0, 1, 2, 3, 5] : [0, 1, 2, 3, 4, 5];
  const trainingLabel = {
    ev: "EV",
    statexp: "Stat exp",
    av: "AV",
    effort: "Effort",
    sp: "PS",
  }[rules.training];
  const total = trainingTotal(rules);
  const presets =
    rules.training === "ev"
      ? EV_PRESETS
      : rules.training === "sp"
        ? SP_PRESETS
        : [];
  const step =
    rules.training === "statexp"
      ? 1024
      : rules.training === "av" || rules.training === "sp"
        ? 1
        : 4;

  const abilityList = abilitiesInGen(p, ctx.gen);
  const sprite =
    media && ctx.game
      ? spriteForGame(
          media,
          ctx.game.key,
          battleForm.id,
          member.shiny,
          "",
          true,
        )
      : null;
  const gameOrder = ctx.game ? ctx.maxOrder : Infinity;
  const usedItems = new Set(
    team.members
      .filter((_, i) => i !== slot)
      .map((m) => m.item)
      .filter((x): x is number => x !== null),
  );
  const itemName = items?.find((i) => i.id === member.item)?.n.fr;

  return (
    <div style={{ ["--t" as string]: `var(--type-${typeKey(types[0])})` }}>
      <div className={tm.teamTop}>
        <button
          className={`glass ${styles.iconButton}`}
          onClick={() => navigate(`/equipes/${team.id}`)}
          aria-label="Retour à l'équipe"
        >
          <IconBack />
        </button>
        <span className="readout">
          {team.name} · membre {slot + 1}
        </span>
      </div>

      {/* En-tête : visuel et identité */}
      <div className={`glass hud ${tm.memberHero}`}>
        <span className={`display ${tm.heroImg}`}>
          <PokemonVisual
            id={battleForm.id}
            kind="art"
            sprite={sprite ? { url: sprite.url, pixel: sprite.pixel } : null}
            className={tm.memberArt}
          />
        </span>
        <div className={tm.heroInfo}>
          <h1>{member.nickname || name}</h1>
          {member.nickname && <span className={tm.hint}>{name}</span>}
          <span className={tm.chips}>
            {types.map((t) => (
              <TypeChip key={t} type={typeKey(t)} size="sm" />
            ))}
          </span>
          <button
            className={tm.linkButton}
            onClick={() => navigate(`/pokemon/${p.id}`)}
          >
            Voir la fiche
          </button>
        </div>
      </div>

      {varieties.filter(
        (v) => v.kind !== "mega" && v.kind !== "gmax" && v.kind !== "primal",
      ).length > 1 && (
        <>
          <h2 className={styles.sectionTitle}>Forme</h2>
          <div className={tm.chipRow}>
            {varieties
              .filter(
                (v) =>
                  v.kind !== "mega" && v.kind !== "gmax" && v.kind !== "primal",
              )
              .map((v) => (
                <button
                  key={v.id}
                  className={tm.choice}
                  aria-pressed={v.id === member.pokemonId}
                  onClick={() =>
                    save({
                      pokemonId: v.id,
                      ability: rules.abilities
                        ? (abilitiesInGen(v, ctx.gen)[0]?.[0] ?? null)
                        : null,
                      mega: null,
                    })
                  }
                >
                  {v.def
                    ? (v.fn?.fr ?? "Forme normale")
                    : (v.fn?.fr ?? v.n?.fr ?? v.key)}
                </button>
              ))}
          </div>
        </>
      )}

      <h2 className={styles.sectionTitle}>Identité</h2>
      <div className={`glass hud ${styles.group}`}>
        <label className={tm.field}>
          <span>Surnom</span>
          <input
            className={tm.input}
            value={member.nickname}
            maxLength={12}
            placeholder={name}
            onChange={(e) => save({ nickname: e.target.value })}
          />
        </label>
        {rules.fixedLevel !== null ? (
          <div className={tm.field}>
            <span>Niveau</span>
            <span className={tm.mono}>{rules.fixedLevel} (imposé)</span>
          </div>
        ) : (
          <label className={tm.field}>
            <span>Niveau</span>
            <span className={tm.levelRow}>
              <input
                type="range"
                min={1}
                max={100}
                value={member.level}
                onChange={(e) => save({ level: Number(e.target.value) })}
                className={tm.slider}
                aria-label="Niveau"
              />
              <input
                className={tm.numInput}
                inputMode="numeric"
                value={member.level}
                onChange={(e) =>
                  save({
                    level: Math.max(
                      1,
                      Math.min(
                        100,
                        Number(e.target.value.replace(/\D/g, "")) || 1,
                      ),
                    ),
                  })
                }
                aria-label="Niveau (saisie)"
              />
            </span>
          </label>
        )}
        {rules.gender && s.gender >= 0 && s.gender !== 0 && s.gender !== 8 && (
          <div className={tm.field}>
            <span>Sexe</span>
            <span className={tm.segment}>
              {(["M", "F"] as const).map((g) => (
                <button
                  key={g}
                  aria-pressed={member.gender === g}
                  onClick={() => save({ gender: g })}
                >
                  {g === "M" ? "Mâle" : "Femelle"}
                </button>
              ))}
            </span>
          </div>
        )}
        {rules.gender && (s.gender < 0 || s.gender === 0 || s.gender === 8) && (
          <div className={tm.field}>
            <span>Sexe</span>
            <span className={tm.hint}>
              {s.gender < 0
                ? "Asexué"
                : s.gender === 0
                  ? "Mâle uniquement"
                  : "Femelle uniquement"}
            </span>
          </div>
        )}
        {rules.shiny && (
          <Toggle
            label="Shiny"
            checked={member.shiny}
            onChange={(v) => save({ shiny: v })}
          />
        )}
      </div>

      {(rules.abilities || rules.items || rules.natures) && (
        <>
          <h2 className={styles.sectionTitle}>Talent, objet, nature</h2>
          <div className={`glass hud ${styles.group}`}>
            {rules.abilities && (
              <div className={tm.field}>
                <span>Talent</span>
                <span className={tm.chipRow}>
                  {abilityList.map(([aid, hidden]) => (
                    <button
                      key={aid}
                      className={tm.choice}
                      aria-pressed={member.ability === aid}
                      onClick={() => save({ ability: aid })}
                    >
                      {core.abilityNames[aid]?.fr ?? "—"}
                      {hidden && <span className={tm.hidden}> (caché)</span>}
                    </button>
                  ))}
                </span>
              </div>
            )}
            {rules.abilities && member.ability !== null && (
              <p className={tm.desc}>
                {abilities?.find((a) => a.id === member.ability)?.d ?? ""}
              </p>
            )}
            {rules.items && (
              <button
                className={tm.fieldButton}
                onClick={() => setSheet({ kind: "item" })}
              >
                <span>Objet</span>
                <span className={tm.value}>
                  {member.item === null ? "Aucun" : (itemName ?? "…")}
                </span>
              </button>
            )}
            {rules.natures && (
              <label className={tm.field}>
                <span>Nature</span>
                <select
                  className={tm.miniSelect}
                  value={member.nature ?? ""}
                  onChange={(e) =>
                    save({
                      nature: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                >
                  <option value="">Neutre (non précisée)</option>
                  {[...core.natures]
                    .sort((a, b) => a.n.fr.localeCompare(b.n.fr, "fr"))
                    .map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.n.fr}
                        {n.up !== n.down
                          ? ` (+${STAT_SHORT[n.up]} −${STAT_SHORT[n.down]})`
                          : " (neutre)"}
                      </option>
                    ))}
                </select>
              </label>
            )}
          </div>
        </>
      )}

      {(rules.tera ||
        (rules.mega && megas.length > 0) ||
        (rules.gmax && hasGmax)) && (
        <>
          <h2 className={styles.sectionTitle}>Mécaniques du jeu</h2>
          <div className={`glass hud ${styles.group}`}>
            {rules.tera && (
              <label className={tm.field}>
                <span>Type Téracristal</span>
                <select
                  className={tm.miniSelect}
                  value={member.tera ?? ""}
                  onChange={(e) =>
                    save({
                      tera: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                >
                  <option value="">Aucun</option>
                  {core.types.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.key === "stellar"
                        ? "Stellaire"
                        : TYPE_NAMES[typeKey(t.id)]?.fr}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {rules.mega && megas.length > 0 && (
              <div className={tm.field}>
                <span>Méga-Évolution</span>
                <span className={tm.chipRow}>
                  <button
                    className={tm.choice}
                    aria-pressed={member.mega === null}
                    onClick={() => save({ mega: null })}
                  >
                    Non
                  </button>
                  {megas.map((v) => (
                    <button
                      key={v.id}
                      className={tm.choice}
                      aria-pressed={member.mega === v.id}
                      onClick={() => save({ mega: v.id, gmax: false })}
                    >
                      {v.n?.fr ?? v.key}
                    </button>
                  ))}
                </span>
              </div>
            )}
            {rules.gmax && hasGmax && (
              <Toggle
                label="Gigamax"
                description="Forme Gigamax en Dynamax"
                checked={member.gmax}
                onChange={(v) => save({ gmax: v, mega: null })}
              />
            )}
          </div>
        </>
      )}

      <h2 className={styles.sectionTitle}>Attaques</h2>
      <div className={`glass hud ${styles.group}`}>
        {member.moves.map((mv, k) => {
          const m = moves?.find((x) => x.id === mv);
          return (
            <button
              key={k}
              className={tm.fieldButton}
              onClick={() => setSheet({ kind: "move", slot: k })}
              disabled={!moves || !learnsets}
            >
              <span className={tm.moveSlot}>{k + 1}</span>
              <span className={tm.value} data-empty={!m || undefined}>
                {m ? m.n.fr : "Choisir une attaque"}
              </span>
              {m && <TypeChip type={typeKey(m.t)} size="sm" />}
            </button>
          );
        })}
      </div>
      {learnsets && learnable.size === 0 && (
        <p className={tm.hint}>
          Attaques non disponibles pour ce Pokémon dans ce jeu.
        </p>
      )}
      {team.gameKey === "all" && (
        <p className={tm.hint}>
          Équipe « Tous les jeux » : attaques du jeu le plus récent où ce
          Pokémon apparaît.
        </p>
      )}

      <h2 className={styles.sectionTitle}>Statistiques</h2>
      <div className={`glass hud ${styles.group} ${tm.statsBlock}`}>
        {rules.training === "effort" ? (
          <p className={tm.hint}>
            Légendes Arceus utilise des niveaux d'effort : stats de base
            seulement.
          </p>
        ) : (
          <>
            <div className={tm.presets}>
              {presets.map((pr) => (
                <button
                  key={pr.label}
                  className={tm.choice}
                  onClick={() => save({ evs: pr.evs })}
                >
                  {pr.label}
                </button>
              ))}
              <button
                className={tm.choice}
                onClick={() => save({ evs: [0, 0, 0, 0, 0, 0] })}
              >
                {trainingLabel} à zéro
              </button>
              {total === null && (
                <button
                  className={tm.choice}
                  onClick={() =>
                    save({ evs: Array(6).fill(trainingMax(rules)) })
                  }
                >
                  {trainingLabel} au maximum
                </button>
              )}
              {!rules.fixedIvs &&
                IV_PRESETS.map((pr) => (
                  <button
                    key={pr.label}
                    className={tm.choice}
                    onClick={() => save({ ivs: pr.ivs(rules.ivMax) })}
                  >
                    {rules.ivMax === 15
                      ? pr.label.replace("IV", "DV")
                      : pr.label}
                  </button>
                ))}
            </div>
            {total !== null && (
              <p
                className={tm.evTotal}
                data-full={evTotal === total || undefined}
              >
                {rules.training === "sp" ? "Points de stats" : "EV"} : {evTotal}{" "}
                / {total}
              </p>
            )}
            {rules.fixedIvs && (
              <p className={tm.hint}>
                Champions : niveau 50 et IV au maximum, imposés par le jeu.
              </p>
            )}
          </>
        )}
        <div className={tm.statTable}>
          <span className={tm.statHead}>Stat</span>
          <span className={tm.statHead}>Base</span>
          <span className={tm.statHead}>
            {rules.training === "effort" ? "" : trainingLabel}
          </span>
          <span className={tm.statHead}>
            {rules.training === "effort"
              ? ""
              : rules.ivMax === 15
                ? "DV"
                : "IV"}
          </span>
          <span className={tm.statHead}>Final</span>
          {statRows.map((i) => {
            const mult = rules.natures ? natureMultiplier(nature, i) : 1;
            return (
              <div key={i} className={tm.statLine}>
                <span
                  className={tm.statName}
                  data-nature={mult > 1 ? "up" : mult < 1 ? "down" : undefined}
                >
                  {rules.special && i === 3 ? "Spécial" : STAT_SHORT[i]}
                </span>
                <span className={tm.mono}>{base[i]}</span>
                {rules.training === "effort" ? (
                  <>
                    <span />
                    <span />
                  </>
                ) : (
                  <>
                    <span className={tm.evCell}>
                      <input
                        type="range"
                        min={0}
                        max={trainingMax(rules)}
                        step={step}
                        value={member.evs[i]}
                        className={tm.slider}
                        aria-label={`${trainingLabel} ${STAT_SHORT[i]}`}
                        onChange={(e) => {
                          let evs = setTraining(
                            member.evs,
                            i,
                            Number(e.target.value),
                            rules,
                          );
                          if (rules.special && i === 3)
                            evs = setTraining(evs, 4, evs[3], rules);
                          save({ evs });
                        }}
                      />
                      <input
                        className={`${tm.numInput} ${tm.evInput}`}
                        inputMode="numeric"
                        value={member.evs[i]}
                        aria-label={`${trainingLabel} ${STAT_SHORT[i]} (saisie)`}
                        onChange={(e) => {
                          let evs = setTraining(
                            member.evs,
                            i,
                            Number(e.target.value.replace(/\D/g, "")) || 0,
                            rules,
                          );
                          if (rules.special && i === 3)
                            evs = setTraining(evs, 4, evs[3], rules);
                          save({ evs });
                        }}
                      />
                    </span>
                    <input
                      className={tm.numInput}
                      inputMode="numeric"
                      readOnly={rules.fixedIvs}
                      value={rules.fixedIvs ? rules.ivMax : member.ivs[i]}
                      aria-label={`${rules.ivMax === 15 ? "DV" : "IV"} ${STAT_SHORT[i]}`}
                      onChange={(e) => {
                        const v = Math.max(
                          0,
                          Math.min(
                            rules.ivMax,
                            Number(e.target.value.replace(/\D/g, "")) || 0,
                          ),
                        );
                        const ivs = [...member.ivs];
                        ivs[i] = v;
                        if (rules.special && i === 3) ivs[4] = v;
                        save({ ivs });
                      }}
                    />
                  </>
                )}
                <span className={`${tm.mono} ${tm.final}`}>
                  {stats ? stats[i] : "—"}
                </span>
              </div>
            );
          })}
        </div>
        {rules.natures && (
          <p className={tm.hint}>
            En rouge : stat augmentée par la nature ; en bleu : diminuée.
          </p>
        )}
      </div>

      <button
        className={`glass ${tm.removeButton}`}
        onClick={async () => {
          const before = team.members;
          await setMember(team, slot, null);
          undo(`${member.nickname || name} retiré de l’équipe`, () =>
            updateTeam(team.id, { members: before }),
          );
          navigate(`/equipes/${team.id}`, { replace: true });
        }}
      >
        Retirer de l'équipe
      </button>

      {sheet?.kind === "move" && moves && (
        <MoveSheet
          core={core}
          learnable={learnable}
          moves={moves}
          gameOrder={gameOrder}
          gen={ctx.gen}
          taken={member.moves}
          current={member.moves[sheet.slot]}
          onPick={(mid) => {
            const next = [...member.moves];
            next[sheet.slot] = mid;
            save({ moves: next });
          }}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet?.kind === "item" && items && (
        <ItemSheet
          items={items}
          gen={team.gameKey === "all" ? null : ctx.gen}
          current={member.item}
          usedElsewhere={usedItems}
          clause={team.constraints.itemClause}
          onPick={(iid) => save({ item: iid })}
          onClose={() => setSheet(null)}
        />
      )}
    </div>
  );
}
