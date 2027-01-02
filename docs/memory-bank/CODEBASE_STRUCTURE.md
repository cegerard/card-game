# Codebase Structure

Mechanics are described once, in [backend/ARCHITECTURE.md](backend/ARCHITECTURE.md); this file only maps the files.

## Root

```
card-game/ # pnpm workspace
├── packages/
│   ├── combat-engine/ # NestJS fight simulation backend
│   └── shared-types/ # Fight contract shared with the clients: request (FightRequest, CardConfig…), report (fight-report.ts), enum values, CardDefinition, toCombatConfig; built to dist/ for Node
├── clients/
│   ├── fight-replayer/ # Static HTML/JS fight replay viewer (Vitest on the parser)
│   └── gasha/ # SvelteKit arcade client (Phaser + Web renderer)
├── docs/ # Documentation and memory bank
├── scripts/ # check-memory-bank-size.sh
├── .claude/ # Claude commands, configuration, templates
├── .github/ # Workflows (Node.js CI, Heroku deploy)
├── Dockerfile # Multi-stage production build (Node 26 Alpine)
├── pnpm-workspace.yaml
└── package.json # Root workspace scripts
```

## Combat Engine (`packages/combat-engine/src/`)

```
src/
├── main.ts, app.module.ts, logger-middleware.ts
└── fight/
    ├── fight.module.ts
    ├── core/ # Domain logic
    ├── http-api/ # REST layer
    └── tools/ # math-randomizer.ts (Math.random()), seeded-randomizer.ts (request seed)
```

### `fight/core/`

```
core/
├── player.ts # Player entity managing card decks (protectorOf, threeCardsFromCenter…)
├── randomizer.ts # Randomization abstraction
├── cards/ # Fighting card entities and types
├── card-action/ # Action resolution logic
├── fight-simulator/ # Fight orchestration
├── targeting-card-strategies/
├── trigger/ # Event triggers
└── __tests__/
```

### `cards/`

```
cards/
├── fighting-card.ts # Card entity: stats, state, buffers (shield, stance, concealment, protection, marks, bleed)
├── skills/
│   ├── simple-attack.ts, multiple-attack.ts, attack-skill.ts # Attacks (attack-skill = base)
│   ├── alteration-skill.ts # Triggered stat alteration
│   ├── special.ts # Special base class
│   ├── special-attack.ts, special-healing.ts
│   ├── special-stance.ts # Special that strikes nobody: stance + alterations + shield + concealment
│   ├── skill.ts # Skill interface + SkillKind enum
│   ├── healing.ts, heal-basis.ts # applyHealing(), RateBasis
│   ├── conditional-attack.ts # Event-triggered attack (splash, execution, hit alterations…)
│   ├── targeting-override.ts
│   ├── shield.ts, transformation.ts, reactive-skill.ts # HealthReactiveSkill implementors + interface
│   ├── protection.ts, stance.ts, concealment.ts, concealment-duration.ts
│   ├── buff-transfer.ts, bleed-explosion.ts (BLEED_DETONATION)
│   ├── survive.ts, damage-reduction.ts, dodge-bonus-denial.ts,
│   │   bleed-stack-scaling.ts, low-health-target-bonus.ts, bleed-empowerment.ts,
│   │   poisoned-enemy-agility.ts, aura.ts, innate-vulnerability.ts, status-immunity.ts, damage-type-agility.ts # Card-bound passives, not Skill implementors
│   ├── real-damage.ts, affliction.ts # REAL_DAMAGE (real damage on targets), AFFLICTION (effect without attack)
│   ├── analysis.ts, aftershock.ts, weak-point-legacy.ts # ANALYSIS, AFTERSHOCK, WEAK_POINT_LEGACY
│   ├── support.ts, energy-gain.ts, empowerment.ts # SUPPORT, ENERGY_GAIN, EMPOWERMENT
│   ├── attacker-insight.ts, special-echo.ts # ATTACKER_INSIGHT (card-bound), SPECIAL_ECHO
│   ├── card-bound-passives.ts # CardBoundPassives: the passives a card holds
│   └── power-id-consistency.ts # Composite power validation
├── behaviors/ # dodge-behaviors.ts, simple-dodge.ts, random-dodge.ts
├── damage/ # damage-calculator.ts, elemental-matrix.ts (5x5)
└── @types/
    ├── count-down.ts # countDown(): one turn off a timed buffer
    ├── action-result/ # special-result, attack-result, named-attack-result, healing-result, buff-results, shield-result
    ├── attack/ # attack-effect + poison/burn/freeze/stunt/mark/bleed effects, stacked-poison effect, damage-type-bonus (base of bleed-stack-bonus, concealed-bonus, poisoned-target-bonus, battlefield-bonus, healthy-attacker-bonus), entangle/energy-drain/vulnerability/support-block effects, energy-refund, bleed-detonation, splash, weak-point/hypothermia effects, frozen-target-bonus, low-health-debuff, hit-alterations, hit-streak, strike (what a dodge roll reads of the attack), execution, conditions/
    ├── alteration/ # alteration-detail (Buff | Debuff), card-alterations (a card buffs and debuffs), alteration-condition, buff-application, live-rate, conditions/ (ally-presence, health-threshold, probability)
    ├── mark/ # elemental-mark, elemental-marks (per card), marked-target-bonus
    ├── weak-point/ # weak-point (WeakPoint, spec), weak-points (per card), weak-point-strike (penetration helper)
    ├── shield/ # shield, shield-slot, shield-application
    ├── stance/ # stance (name, remainingTurns, immunities), StanceActivation, stances (per card), ramping-chance (STANCE skill chance)
    ├── concealment/ # concealment (name, optional remainingTurns)
    ├── skill-activation-conditions/ # health-threshold-condition
    ├── damage/ # damage-composition
    ├── battlefield/ # Battlefield, deployment, exposure
    ├── vulnerability/ # vulnerability (timed weakness to one damage type, detonation)
    ├── boon/ # boons (hit damage bonus and special cost discount granted by allies)
    ├── heal-over-time/ # heals-over-time
    └── state/ # card-statuses (a card statuses), card-state-frozen/stunted/bleeding/stacked-poison/hypothermia/entangled, poison (what both poisons share), status-category
```

### `fight-simulator/`

```
fight-simulator/
├── fight.ts # Orchestrator
├── turn-manager.ts # Turn end: durations, regeneration, status ticks, shield/stance/concealment/protection/transformation
├── action_stage.ts # Attacks, specials, healing; reactive skills; damage-taken + ally-health events
├── card-death-subscriber.ts, death-skill-handler.ts # Death notifications and death cascade
├── end-event-processor.ts # Removes event-bound buffs/effects on end events
├── skill-results-to-steps.ts, effect-results-to-steps.ts, battlefield-steps.ts # Pure fns → Step[]
├── reactive-skill-checker.ts # triggerReactiveSkills()
├── reactive-kill-steps.ts # reactiveKillSteps(): death cascade of the cards a reactive attack killed
├── survived-reactions.ts # survivedReactions(), fightSurvivedReactor(): `survived` skills of a SURVIVE holder, shared by every attack path
├── hit-steps.ts # The steps of one hit, shared by ActionStage and skillResultsToSteps: damage line, defense layers, SURVIVE, executions
├── concealment-steps.ts, stance-steps.ts, execution-steps.ts, healing-tick-step.ts # Step helpers
├── card-selectors/ # card-selector.ts, player-by-player.ts, speed-weighted.ts
└── @types/ # internal action/attack/special-stance reports; the step types and StepKind come from shared-types
```

### `targeting-card-strategies/`

```
targeting-card-strategy.ts (interface)
targeted-from-position.ts, targeted-card.ts, targeted-all.ts, targeted-line-three.ts, target-and-neighbors.ts
all-owner-cards.ts, all-allies.ts, launcher.ts (self)
allied-card-by-id.ts, last-attacker-of-ally.ts # [] if dead; last-attacker-of-ally.ts also holds LastDodgedAttackerStrategy
most-wounded-ally.ts, ranked-ally.ts (fastest, strongest, lowest-health-points), protected-ally.ts, first-bleeding-enemy.ts, lowest-health-enemy.ts, most-poisoned-enemy.ts, random-enemies.ts, no-targets.ts
```

### `trigger/`

`trigger.ts`, `activatable-trigger.ts`, `turn-end`, `next-action`, `turn-start`, `fight-start`, `death-trigger` (ally/enemy death), `self-death`, `enemy-bleed-death`, `enemy-killed`, `survived`, `dynamic-trigger`, `bleed-stacks-applied`, `damage-taken`, `dodge`, `poisoned-enemy-death`, `enemy-attack`, `after-attack`, `transformed`, `enemies-analysed`, `any-ally-death`, `ally-skill-used`, `ally-health-below-threshold-trigger`, `any-ally-health-below-threshold-trigger`, `adjacent-ally-health-below-threshold-trigger`, `buffed-ally-kill`, `poison-applied`, `enemy-turn-start`, `transformation-ended`, `attack-intercepted`.

### `http-api/`

```
http-api/
├── fight.controller.ts # POST /fight (startFight only)
├── fighting-card-factory.ts # FightingCardDto → FightingCard, CARD_BOUND_SKILL_KINDS
├── skill-kind-fields.ts # RESERVED_FIELDS (kind → fields), OtherSkillOf<K>, rejectMisplacedFields()
├── special-factory.ts, attack-skill-factory.ts # Special / simple-multiple attack builders (+ damage bonuses, energy refund, execution)
├── attack-effect-factory.ts # EffectDto → AttackEffect, triggered debuff
├── card-bound-skill-factory.ts # Passives kept on the card (survive, reduction, dodge denial, bleed scaling/empowerment, low-health bonus)
├── other-skill-factory.ts # createOtherSkill: BUILDERS table, one builder per SkillKind
├── offensive-skill-factory.ts, supportive-skill-factory.ts, posture-skill-factory.ts # The builders by family: attacks and afflictions; heals, alterations, support; shield, protection, stance, concealment, transformation, targeting override
├── battlefield-factory.ts # BattlefieldDto → Battlefield
├── skill-wiring-factory.ts # Shared skill helpers: triggers, targeting, activation condition, stacking, alteration type, asBadRequest
├── card-selector-factory.ts # CardSelectorStrategy → CardSelector
├── dto/fight-data.dto.ts, dto/shared-contract.ts # Request validation; compile-time checks against shared-types
├── dodge-strategy-factory.ts, targeting-strategy-factory.ts, trigger-factory.ts
└── buff-condition-factory.ts # BuffConditionType → BuffCondition
```

### Tests

Unit tests next to the source in `__tests__/`; e2e in `packages/combat-engine/test/` (`jest-e2e.json`, `fight/`, `kits/`, `helpers/`); kit exports in `samples/kits/`.

### Configuration

`packages/combat-engine/`: `package.json`, `tsconfig(.build).json`, `nest-cli.json`, `eslint.config.js`, `.prettierrc`. Root: `AGENTS.md` (single agent entry point, `CLAUDE.md` symlinks to it), `.devcontainer/`, `.vscode/settings.json`.

## Gasha Client (`clients/gasha/src/`)

SvelteKit 2 + Phaser, Web and Phaser renderers.

```
├── routes/ # +page (menu), arcade/ (renderer and end screens, flow through arcade-run), deck/ (Deck Builder)
└── lib/
    ├── arcade/ # session.ts (phase, currentLevel, fightResult), levels.ts (ARCADE_LEVELS, 5), types.ts, arcade-run.ts (fightLevel; settleFight: difficulty, XP, next phase)
    ├── deck/ # roster.ts (CHARACTER_ROSTER), deck-store.ts (selectedDeckCards: XP applied, then toCombatConfig), RosterCard.svelte
    ├── combat/ # engine-client.ts (fetchFight), outcome.ts, rendererMode.ts, combatStats.ts, CombatScene.ts, PhaserRenderer, CombatReportRenderer
    ├── experience/ # attribute-experience.ts (XP per fight), apply-experience.ts (XP → effective stats)
    ├── progression/ # progression-store.ts + local-storage-repository.ts (XP and tier), fuse-card.ts, convertible-experience.ts
    ├── score/ # combat-power.ts (team power, difficulty), global-score.ts
    ├── components/ # VictoryScreen, GameOverScreen, LevelIndicator, XpGainList
    └── design-system/ # tokens, primitives/, composites/
```

- **Renderers**: `?mode=phaser` → `PhaserRenderer` (lazy-imported, 300 ms a step, ends by itself); default `web` → `CombatReportRenderer` (waits for Continue, needs `playerCardIds` to split teams).
- **State**: the deck lives in module stores (lost on a hard reload, default = first 5 roster ids); the progression lives in `localStorage` (`card-game:progression:v1`).
- **Tests**: Vitest in `src/**/__tests__`; Playwright in `tests/` (`pnpm test:e2e:gasha`, port 5179, Chromium needed: `pnpm --filter gasha exec playwright install chromium`). `tests/helpers/arcade.ts` answers `/fight` with `tests/fixtures/level-<n>-<victory|defeat>.json`, real reports recorded by `pnpm --filter gasha record:fights` against a running engine. `packages/combat-engine/test/fight/gasha-contract.e2e-spec.ts` fights every roster card and level through `toCombatConfig`.

## Fight Replayer (`clients/fight-replayer/`)

Static ES-module app (`pnpm replayer`), fight JSON pasted in, no build step. `js/parser.js` (the only real logic, tested by Vitest in `js/__tests__/`) turns a report into `events`, `snapshots` (card state after each step), `teams`, `cardsMeta`.

- Snapshots carry every buffer: `shield`, `stance`, `concealment`, `protecting`, `transformation`, `marks`, `weakPoints`, `bleedStacks`, `statuses`, `buffs`/`debuffs`; death clears them.
- The shield is drawn down per hit from `shieldAbsorbed`; a hit with `consumedBleedStacks` clears the target bleed.
- `fight_start` (step 0) is the initial state, not an event; without it (old reports) a card is sized from its first hit, else 1000.
- `js/icons.js` needs an icon and colour for every `StepKind` (`describe-event.spec.js` fails otherwise).
