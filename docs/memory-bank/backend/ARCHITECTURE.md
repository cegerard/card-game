# Architecture

DDD / hexagonal NestJS service: the domain (`src/fight/core/`) is isolated from HTTP (`src/fight/http-api/`, DTOs in `dto/fight-data.dto.ts`). Stateless, one `POST /fight` ([API_DOCS.md](API_DOCS.md)). Versions in STACK.md, paths in [CODEBASE_STRUCTURE.md](../CODEBASE_STRUCTURE.md), naming in [CODING_ASSERTIONS.md](CODING_ASSERTIONS.md).

## Fight Simulation Flow

```mermaid
sequenceDiagram
    participant Client
    participant Controller as FightController
    participant Fight
    participant ActionStage
    participant TurnManager
    participant CardSelector
    participant Card as FightingCard
    participant DeathHandler as DeathSkillHandler

    Client->>Controller: POST /fight (FightDataDto)
    Controller->>Controller: DTOs -> domain objects, Players with decks
    Controller->>Fight: build via FIGHT_SIMULATOR_BUILDER, start()

    loop Until winner or 100 turns
        Fight->>CardSelector: nextCards()
        Fight->>ActionStage: computeNextAction(cards)
        loop For each non-frozen card
            ActionStage->>Card: launchAttack() / launchSpecial()
            ActionStage->>ActionStage: apply damage/healing, check deaths
            ActionStage->>DeathHandler: notifyDeath(player, deadCard)
            DeathHandler->>Card: launch death skills on survivors (+ end events)
            DeathHandler-->>ActionStage: drainSteps()
        end
        Fight->>TurnManager: endTurn(cards)
        loop For each card
            TurnManager->>Card: durations, 'turn-end' skills, regeneration, status ticks
            TurnManager->>DeathHandler: notifyDeath(...) + drainSteps()
        end
    end
    Fight-->>Controller: FightResult (step-by-step log)
    Controller-->>Client: JSON
```

## Key Patterns

- **Factory**: `FIGHT_SIMULATOR_BUILDER` builds `Fight` with its dependencies. `buildTargetingStrategy()`, `buildDodgeStrategy()`, `buildTriggerStrategy()` map DTO enums to domain objects.
- **Strategy**: card selectors (`PlayerByPlayer`, `SpeedWeighted`), targeting strategies, dodge behaviors.
- **Speed-weighted order** (`SpeedWeightedCardSelector`): every living card fills a gauge at its `actualSpeed` (floor 1), the first full one plays and restarts from empty. Speed is read at each turn, so a buff or debuff counts at once, in proportion. A card enters with a random gauge, at the first turn as after a revival; nothing else is drawn.
- **Observer**: `CardDeathSubscriber`; `DeathSkillHandler` implements it (see Death cascade).
- **Value objects**: immutable attack effects, buffs, debuffs, damage compositions.
- **Rich domain model**: `FightingCard` owns stats, behaviors, element and every state mutation (shield, stance, concealment, protection, marks, bleed…), the larger ones delegated to parts it holds: `CardStatuses`, `CardAlterations`, `Stances`, `ElementalMarks`, `ShieldSlot`, `CardBoundPassives`. A hit runs through `damageLayers` (amplifiers → reduction → sharing → shield), then SURVIVE.
- **Separation of concerns**: `Fight` orchestrates · `ActionStage` resolves attacks/heals, fires reactive skills and damage events · `TurnManager` handles turn end · `CardSelector` orders turns · `EndEventProcessor` removes event-bound buffs/effects · `skillResultsToSteps()` and `triggerReactiveSkills()` are shared pure functions; both attack paths (an action, a skill attack) report each hit through `hit-steps.ts`.
- **Fail fast**: invalid input throws (unknown kind, unknown basis, missing property); no silent fallback.
- **Shared contract**: `shared-types` holds the request (`FightRequest`…), the report (`fight-report.ts`) and the enum values (`as const` objects with a type of the same name: `StepKind`, `DamageType`, `SkillKind`, `TargetingStrategy`…). The engine has no enum of its own for them: it builds steps and validates DTOs (`@IsEnum`) with the shared values. Each request DTO `implements` its shared interface and `dto/shared-contract.ts` asserts the reverse (same keys), so a drift fails `pnpm check` and the build. `requireBuffType()` / `requireElement()` (`skill-wiring-factory.ts`) still refuse an unknown value in the factories.
- **Randomness**: the controller builds one `Randomizer` per fight (`SeededRandomizer` for a request `seed`, else `MathRandomizer`) and hands it to every factory, the card selector and the cards; no other `Math.random()`.

## Damage and Stats

- **Multi-damage**: `DamageCalculator` sums `DamageComposition` (type + rate); `ElementalMatrix` multiplies per attacker type vs defender element; the defender mark and vulnerability amplifiers apply after the matrix and before defense.
- **Defense penetration**: optional `defensePenetration` in `[0, 1]` (throws outside); defense subtracted = `actualDefense × (1 − p)`. Default 0. Exposed by `CONDITIONAL_ATTACK` and ATTACK specials.
- **Damage type bonuses**: `DamageTypeBonus` (abstract, multiplier > 0) rewrites the composition rate of one damage type. Subclasses say when it is earned: `BleedStackBonus` (defender bleed stacks ≥ `minStacks`), `ConcealedBonus` (attacker concealed), `FrozenTargetBonus` / `PoisonedTargetBonus` (defender already under that status), `HealthyAttackerBonus` (attacker health ratio strictly above `threshold`, read at each strike). `damageBonuses[]` on `SimpleAttack`/`MultipleAttack` (finisher included)/`SpecialAttack`, applied in order, so two bonuses on one type multiply. Read before the hit applies its own effects.
- **Attack power**: every read of the striker attack goes through `FightingCard.attackPower(context, defender?)` = `actualAttack × multipliers`. Heals read `actualAttack`. Poison/burn/bleed effects and `BleedExplosionSkill` pass no defender.
- **Alterations**: `AlterationDetail = Buff | Debuff` (`polarity`), types attack/defense/agility/accuracy/speed/criticalChance/regeneration/resistance, all through `computeActualStat` (critical rate capped at 1; speed changes turn order). `terminationEvent?` keeps a buff until an event fires.
- **Live alterations**: `live` (`LiveRate`) makes the value re-read at every stat read: `LivingAllyScaling` (rate per living ally of the bearer, capped), `HealthCeiling` (only under a health ratio), `ShieldHold` (only while the bearer holds the shield its named SHIELD skill raised: a `ShieldSkill` names its shield, so another shield in the single slot, or a broken one, grants nothing).
- **Stack caps**: `stackId` on an alteration names a pile; `applyBuff()`/`applyDebuff()` take `AlterationStacking { id, maxStacks }`. At the cap the application returns `undefined`, nothing changes, no step. Piles are counted per polarity. No `stackId` = uncapped. Only `AlterationSkill` and `EffectTriggeredDebuff` pass a budget.
- **Conditional buffs**: `BuffApplication.condition` + `conditionMultiplier` multiply the rate when true at application time (`buff-condition-factory.ts`, e.g. `AllyPresenceCondition`). `ProbabilityCondition` gates a triggered `AlterationSkill` per event (failed roll: no target, no activation spent, no step).
- **Regeneration**: optional base stat; `FightingCard.regenerate()` heals `actualRegeneration` at turn end, before status ticks; emits `regenerated` when non-zero.
- **Resistance**: optional base stat; chance to refuse a status or debuff = `resistance / 200`. `FightingCard.resists()` is checked in `setState()` (after immunity) and `applyDebuff()` (after the stack cap), so every source is covered. Buffs are never opposed. The roll is why `FightingCard` takes a `Randomizer`.

## Skills and Events

- **Triggers**: events are strings (`turn-end`, `turn-start`, `next-action`, `fight-start`, `ally-death:<id>`, `enemy-death:<id>`, `self-death:<ownerId>`, `damage-taken-<id>`, `ally-health-<id>`, `dodge-<id>`, `poisoned-enemy-death`, …). `DeathTrigger` is one class parameterized by prefix and card id. `DynamicTrigger` wraps an activation and a replacement trigger and stays dormant until the activation event.
- **Skill interface**: optional `tick()` and `lifecycleEndEvent()`; `launch()` takes an optional targeting override. Skills with `activationLimit` stop at the limit and emit their `endEvent`; `SkillResults.endEvent` makes the caller run `EndEventProcessor`, which removes matching buffs (`buff_removed`) and status effects (`effect_removed`) and reverts targeting overrides.
- **Gating in `launchSkills()`**: `requiredStance`, `requiresUndamaged`, `requiresAlly`, `ownerHealthCondition` and `fromTurn` filter skills there rather than in `isTriggered()` — triggers stay about events and a blocked skill emits no empty step. A blocked cooldown keeps its counter.
- **Empty results report nothing**: `skillResultsToSteps()` skips empty heals/attacks/alterations/shields and attacks that struck nobody (legitimate when targeting is empty).
- **Card-bound passives** are extracted from `others[]` in `fighting-card-factory.ts` (`CARD_BOUND_SKILL_KINDS`), stored on `FightingCard`, and have no event or targeting: SURVIVE, DAMAGE_REDUCTION, DODGE_BONUS_DENIAL, BLEED_STACK_SCALING, BLEED_EMPOWERMENT, LOW_HEALTH_TARGET_BONUS, POISONED_ENEMY_AGILITY, ATTACKER_INSIGHT, AURA, INNATE_VULNERABILITY, STATUS_IMMUNITY, DAMAGE_TYPE_AGILITY.
- **DTO guards** (`skill-kind-fields.ts`): `RESERVED_FIELDS` lists which kinds may carry each reserved field; any other kind gets a 400 (`rejectMisplacedFields()`). The same table types each builder: `OtherSkillOf<K>` hides the fields reserved to other kinds. `STANCE_SPECIAL_FORBIDDEN_FIELDS` and `HEALING_SPECIAL_FORBIDDEN_FIELDS` (`special-factory.ts`) do the same for STANCE and HEALING specials.
- **Event owning its `activationCondition`**: `any-ally-health-below`, `adjacent-ally-health-below` and `enemy-killed` read `activationCondition.threshold` as their own trigger threshold (`ownsActivationCondition()`), so the generic ALTERATION path must not also build a condition from it (it would gate the skill on the caster health).
- **Reactive health skills**: `HealthReactiveSkill` (`isHealthReactive`, `onHealthChanged(card)`) is edge-triggered on `healthRatio` crossing a threshold, rearming on recovery. `triggerReactiveSkills()` runs after every HP change. Implemented by `ShieldSkill` and `TransformationSkill`.
- **Special result**: `Special.launch()` returns `SpecialResult { name, actionResults, buffResults, … }` for `SpecialAttack`, `SpecialHealing` and `SpecialStance`. Optional effects (buffs, shield) use their own targeting (`special-targets` on a HEALING special shield: the healed targets), apply after the primary action, and are skipped as a whole if one parameter is missing.
- **Ally boons** (`allyBoons` of a STANCE special, `Boons` on the card, ticked like a buff, support block refuses them, no step): `hitDamage` adds `rate × caster attack` of its type to every hit of a target (`hitBonusDamageAgainst()`, through element and defense), each cast adding to it and restarting the duration; `energyDiscount` lowers the target special cost (gauge cap included).
- **Multi-effect attacks**: `SimpleAttack`/`MultipleAttack` take `effects?: AttackEffect[]` (`MultipleAttack` also `comboFinisherEffects`); each effect rolls its optional `probability` independently (randomizer injected in the effect). `SpecialAttack` keeps one `effect`. `AttackResult.effects` carries every applied effect; `effect-results-to-steps.ts` maps them to steps.
- **Multi-hit special**: `SpecialAttack.hits` (default 1); each hit re-targets, rolls one shared critical and resolves through `strike()` (protector swap, dodge, damage, effect). Alterations, shield and stance apply once after the last hit.
- **Energy refund**: `EnergyRefund { amount, minAccuracyMargin }` on `SpecialAttack`; if caster accuracy − `FightingCard.agilityAgainst()` of the primary target (first defender struck, protector included) is strictly above the margin, the gauge is set to `amount` instead of 0 (`SpecialResult.energyRefund`).
- **Marked target bonus**: `MarkedTargetBonus` multiplies a special attack power when the defender already carries a mark of that type, read before the special applies its own effects.
- **Lifesteal**: `{ name, rate, remainingTurns }` buffer; `ActionStage` calls `stealLife()` per landed hit and emits one aggregated healing step.
- **Heal basis**: `applyHealing(source, target, rate, basis?)` (`skills/heal-basis.ts`) is the only heal computation. `RateBasis` (`source-attack` default | `target-max-health`) is shared with the bleed; unknown value throws. HEALING skills and specials expose it (`healBasis`).
- **Heal over time** (`HealsOverTime`, one per name): `healOverTime` of a HEALING special, on the healed targets; at each turn start of the bearer, frozen or not, it heals `rate × max health` (`healing` step) for `duration` turns. Support block refuses it. While it runs, its `survivalRate` makes a fatal hit or execution leave the bearer at that share of max health (`survived` under its name), once per fight and bearer, before its own SURVIVE.
- **Aura** (AURA): while its owner lives, its two deck neighbours (`Player.aurasAround()`, fixed positions) heal `healRate × max health` at their turn start, after their heals over time (`healing` step; support block refuses it), and their ticks of the `statusDamageReduction` statuses (damage-over-time only) lose `rate`; auras multiply.

## Status Effects

- Level statuses (POISON, BURN, FREEZE, STUNT) last `2 × level − 1` turns; a BURN or FREEZE `duration` replaces it. POISON/BURN tick damage; FREEZE and STUNT skip the action (`frozenLevel > 0 || isStunted`) and add +20% incoming damage via `applyDamageRate()`; STUNT has no tick and does not apply to a frozen or stunted card. HYPOTHERMIA ticks `rate × max health` (fixed when laid) for `duration` turns, and lands on and ticks through a freeze.
- **Immunity**: `setState()` returns whether the state was accepted. `StatusCategory` (`control` = freeze/stunt, `damage-over-time` = poison/burn/bleed, via `statusCategoryOf()`). `isImmuneTo()` is true under a transformation (all) or a stance listing the category. STATUS_IMMUNITY refuses single statuses all fight long; `refusesStatus()` reads both. Refusals emit nothing. `FreezeAttackEffect` checks immunity before its burn interaction.
- **BLEED (stacked)**: the only status holding several stacks. `CardStateBleeding` keeps per-stack remaining turns, damage (`rate × source attack`, or `× target max health` with basis `target-max-health`, fixed at application) and termination event. It ticks the sum at turn end and drops expired stacks. `setState()` merges into the running bleed; `BleedAttackEffect` trims to `maxStacks` (nothing at the cap). A frozen card cannot receive a bleed and a freeze pauses it. `status_change` carries the stack count, `state_effect` the `remainingStacks`; an end event removes only the stacks it bound. `FightingCard.bleedStacksApplied` counts stacks actually laid.
- **Stacked poison**: a POISON with `maxStacks` builds a `StackedPoisonAttackEffect` (`CardStateStackedPoison`, type `poison`): tick = `rate × basis × stackMultiplier^(stacks − 1)` × its surge amplifier, real damage; each application adds `stacks` up to its own cap (a poison already above it stays), restarts the whole duration, and is reported at the cap too. It remembers its `source` (`poisoner`); a card the poison killed keeps it for the death cascade. `ignoresImmunity` bypasses immunities, not resistance. A frozen card cannot receive it and a freeze pauses it. A level poison replaces it. `surgePoison(stacks, multiplier)` raises and amplifies it; the amplifier survives later applications.
- **Level poison options**: `poisonedExtraTurns` lengthens the poison laid on a target already poisoned, or the running one when its level keeps the new one out (resistance rolls, reported as a `status_change`, triggered debuff rolled). `cleanseLock` makes it withstand cleanses and purges for `turns` of its bearer turns, on its own chance, rolled for a poison laid or prolonged (a running lock is never shortened); an end event still removes it.
- **Poison peak** (`poisonPeak` of a TRANSFORMATION): every poison on the board, allies included, whoever laid it, goes to level 3 and restarts for 5 turns; a level poison then ticks at least `rate` × the owner attack, a stacked one goes to 3 stacks on its own damage.
- **Elemental mark**: `MarkAttackEffect` applies an `ElementalMark` (type, `ratePerStack`, `maxStacks`); `FightingCard` keeps one counter per type (`applyMark`, `markStacks`, `markAmplifier`). Never expires; at the cap it is a no-op. Emits `mark_applied`. It may carry a `triggeredDebuff`. Marks are not statuses: no immunity refuses them.

## Defensive Buffers (on `FightingCard`)

- **Shield**: `applyShield(rate, duration)` gives `rate × maxHealth` points. `applyFinalDamage()` returns `{ damageToHealth, shieldAbsorbed }`; the shield absorbs first. Emits `shield_broken` at 0 and `shield_expired` when `TurnManager` runs the duration out. Specials apply shields through `shieldApplication` (own targeting).
- **SURVIVE**: `SurviveSkill.tryConsume()` inside `applyFinalDamage()` absorbs a fatal blow once and leaves 1 HP (`AttackResult.survived`, `survived` step). Fires `survived` skills of the defender.
- **DAMAGE_REDUCTION**: `tryMitigate(damage)` inside `applyFinalDamage()` removes `rate` of the hit (or `undefined` when its `probability` roll fails). Order: freeze/stunt amplifiers → reduction → shield. Status ticks use `addRealDamage()` and bypass shield and reduction. Emits `damage_mitigated`.
- **PROTECTION**: `ProtectionSkill` puts its owner in front of one ally (`protect()`). The three attack skills call `Player.protectorOf(target, attacker)` right after targeting and swap the defender **before** any roll, so dodge, defense, element, shield and reduction are the guardian's. A dead guardian, or one concealed and unseen by the attacker, protects nobody. The buffer ticks on the guardian turns; recasting refreshes or moves it. An attack on all hits the guardian and its ward separately. `AttackResult.interceptedFor` → `attack_intercepted`. Emits `protection_started` / `protection_ended`. Empty targeting is a no-op that spends no `activationLimit`.
- **TRANSFORMATION**: a temporary change of state of a card, one-shot `HealthReactiveSkill`, which brings several effects at once (alterations, lifesteal, immunity, stances, …; see API_DOCS). `TurnManager` ends it and charges an optional `endCostRate` (never below 1 HP). An `activationTrigger` sets it off too (still once); with `eventOnly` it alone does, and `activationCondition` gates it on the owner health instead (`ownerHealthCondition`). `criticalDamageRate` scales `criticalMultiplier()` while it runs. `activationTurn` (with `eventOnly`) holds the event back until that turn of its owner (`beginTurn()`, skipped turns included, back to 0 on a revival). Once started, its owner hears `transformed`; once over, `transformation-ended` at that turn end, then `EndEventProcessor` runs `transformation-ended-<id>`, so a buff bound to it falls after the last strike. A duration counts the turns after the current one: set off at a `turn-start`, 3 covers 4 actions. Emits `transformation_started` / `transformation_ended`.
- **Stance**: a named posture held for N turns (`activateStance()`, `hasStance()`, `decreaseStanceDurations()`), optionally granting immunities, `revealsConcealed` and `evasionChance` (one roll in `dodge()` before the dodge behavior, best chance among stances; an `undodgeable` ATTACK special skips both). Reactivating refreshes. Opened by a special (`stanceActivation`, `SpecialResult.stanceStarted`) or a `STANCE` skill. A `STANCE` skill can apply `statAlterations` and roll a `RampingChance` (nothing before `fromTurn` events, then `startChance` + `increment` per event that did not fire, blocked ones included; 0 after firing; blocked while its stance runs). `TurnManager` decrements it and emits `stance_ended`. `endStance()` closes it early.
- **Concealment**: `FightingCard.isTargetableBy(attacker)` (alive, and not concealed unless the attacker holds a `revealsConcealed` stance) replaces `!isDead()` in every strategy reading the defending player, so area attacks skip it, a position attack falls back to the next card, and allies still reach it. `revealAttacker()` (`concealment-steps.ts`) ends it when the card attacks somebody (even a dodged hit); a bonus read during the attack still sees it concealed. `TurnManager` ends a timed one (`expired`). `fight-start` (launched by `Fight.start()` after step 0) opens a fight concealed.

## Battlefield (`@types/battlefield/`)

Laid by a STANCE special or a TRANSFORMATION. `deploy()` first revives the allies dead for fewer than `withinTurns` turns of their side (`countTurnDead()` in `TurnManager`, `revive()` clears the card), then exposes every living card: allies get the aura (alterations tagged `origin`, `healRate`, damage sharing), enemies the hazard (debuffs, `rate × caster attack` through the elemental matrix). Each card carries its `BattlefieldExposure` on its own clock like a buff; heals and hits tick at its turn end, before the statuses (`healing` / `attack` steps); a recast refreshes. When its caster dies (cascade phase after `self-death`), a legacy prolongs exposures and `origin` alterations once (with `prolongsCasts`, the buffs and heals over time the caster laid on its living allies too) and `empower()`s the living allies: their next action attack is multiplied, consumed in `handleAttackResult()`.
- **Damage sharing**: inside `applyFinalDamage()` after the reduction, before the shield: with a living partner, the hit loses `rate`; each partner takes `min(rate / n, maxShareRate)` of it as real damage, never fatal (`damage_shared`, then their reactive skills).

- **Battlefield bonus**: optional `element`; `BattlefieldBonus` (a `DamageTypeBonus`) holds while the attacker or the defender stands in a battlefield of that element.
- **Restricted deploy**: `deploy(caster, context, enemies)` exposes only those enemies; `adjacentTargetsBattlefield` on an ATTACK special lays it on its living defenders standing next to another one in their deck (2 at least), reported after the attack.
- **Decoys** (`allies.decoys`): one pool per cast shared by the allies; `missedBy()` (every strike path) rolls it before `dodge()`, a taken hit is a dodge reported `decoy_struck`. **Energy surcharge** (`enemies.energySurcharge`): added to the special cost and gauge cap of each exposed enemy.
- **Allies only** (`allies.excludesCaster`): the caster stays out. `hitEffects` are laid by each landed hit of an exposed ally (`landedHitEffects()`), `criticalDamageRate` multiplies its critical damage.

## Control

- **Entangle**: control status (`CardStateEntangled`, no clock, immunity and resistance apply). `ActionStage` calls `failsOffensiveAction()` before an attack special or the regular action (plain attack or `next-action` skill, presumed offensive): it consumes the entanglement and rolls its chance; a failure reports `action_failed`, launches nothing and charges no energy.
- **Energy drain**: `drainEnergy()`, never below 0, no roll. **Vulnerability**: one per damage type, replaced by a new one, resisted, timed like a weak point. INNATE_VULNERABILITY is a permanent one on its owner, never rolled, multiplying the timed one (`vulnerabilityAmplifier()`). Its `detonation` counts the hits landed on the bearer (`landedHitEffects()`); the `hits`-th explodes once, `rate` × the attack power of its layer, of its type, through dodge and defense: an `attack` step of the layer right after the hit (`detonationSteps()`), a kill credited to the hit attacker.
- **Support block**: `refusesSupportFrom(source)` turns away heals (`applyHealing()`, battlefield heal) and buffs (alteration skills, special alterations, SUPPORT, battlefield aura, BUFF_TRANSFER) cast by another card. Shield, cleanse and purge still land. Resisted, timed.
- **Heavy-hit termination**: an alteration with `terminationDamageRate` ends on its `terminationEvent` only when `EndEventProcessor` gets a hit rate (`damage-taken-<id>`: health lost / max health) strictly above it.
- **Insight** (ATTACKER_INSIGHT): accuracy and agility bonus against an enemy whose `hasAttacked` is set by `revealAttacker()` (any attack that targeted somebody).
- **Random enemies**: `RandomEnemiesStrategy` draws `targetCount` targetable enemies per launch.
- **Special echo** (SPECIAL_ECHO): `echoSpecial()` casts the ATTACK special again, gauge untouched (no refund to apply), reported as a reactive attack with all it did (hits, effects, executions, battlefield, stance; alterations and shield as follow-ups). Paired with `self-death` + `requiresStance` of a transformation stance, a fallen caster casts it once more.

## Death Cascade (`DeathSkillHandler`)

Phases on each death, in order: end events of lifecycle-limited skills → `self-death` on the dead card alone (what it leaves lands first) → battlefield legacy → `ally-death:<id>` then `any-ally-death` on its surviving allies → `enemy-death:<id>` on the opposing survivors → `enemy-bleed-death` on the opposing survivors if a bleed tick killed it → `poisoned-enemy-death` on the living enemy that laid its stacked poison → `enemy-killed:<ratio>` on the living killer → `buffed-ally-kill` on the allies whose buff the killer carries (a buff remembers its `caster` when a skill or special lays it, a battlefield aura does not).

- A revived card dies anew (`revivals` count). `notifyDeath(player, card, cause?)`: `cause` is the `StateEffectType` of a lethal tick (bleed credited as soon as it ticked); a status tick has no killer. A card already notified is ignored.
- Steps accumulate and callers drain them with `drainSteps()` right after each death, which keeps ordering inside the action phase. `ActionStage` also takes `EndEventProcessor` (optional last parameter).
- `enemy-killed` ratio is `healthRatioBeforeLastDamage` (set at the start of `applyFinalDamage()`/`addRealDamage()`); the trigger fires only strictly under its optional threshold.
- **Reactive kills**: `defendersKilled()` (main strike, splash, executions) lists the cards a reactive attack left dead. Every path that launches skills runs their cascade with the firing card as killer: each `DeathSkillHandler` phase (through `notifyKill`, the whole event broker), `ActionStage` reactions, `survived` and `bleed-stacks-applied` skills, `turn-end` skills (`TurnManager`) and `fight-start` skills (`Fight`).
- A dead card keeps its stances and buffs until turn end, so `self-death` skills with `requiresStance` still run. `ProtectedAllyStrategy` and `FastestAllyStrategy` deliberately do not check the caster is alive.

## Weak Points and Analysis

- **Weak point** (`@types/weak-point/`): a named weakness on a card, not a status (no immunity, no resistance), one per name. A `WEAK_POINT` effect lays it, its attacker being the revealer. Every attacker reads `damageMultiplier` (`exposedDamage()`, before the freeze amplifier), `criticalChanceBonus` (`criticalChanceAgainst()`: one roll per hit against a per-defender chance) and `accuracyRate` (`accuracyAgainst()`); the revealer alone reads `revealerBonus` (accuracy in `accuracyAgainst()`, attack in `targetBonusAgainst()`, damage). Timed ones tick at turn end. A consumable one goes at the next attack aimed at its bearer (`strikeWeakPoints()`, landed or dodged); a landed one lays its `exploitEffect`, credited to the revealer. `weakPointPenetration` replaces the defense penetration against a bearer. All reported through `EffectResult` (`weak_point_revealed` / `weak_point_ended`).
- **Analysis** (`AnalysisSkill`): one charge on `lastAttacker` per event, up to `maxCharges`; the filling charge lays its effect; once every living enemy is full, its owner hears `enemies-analysed`.
- **Follow-ups**: `SkillResults.followUps` holds the skills a result set off (`transformed`, `enemies-analysed`); `skillResultsToSteps()` reports them right after it, `defendersKilled()` reads them.
- **Legacy** (`WeakPointLegacySkill`): makes the weak points of its owner permanent and amplified, reported as revealed again without duration.

## Reactive Events (`ActionStage`)

- After each attack that targeted somebody, `handleAttackResult()` fires `enemy-attack` on the defending team (`lastAttacker`), then `after-attack` on the attacker (`attackTarget` = card aimed at; `AftershockSkill` strikes its neighbors). Reactive attacks fire neither.
- After each landed hit, `dispatchDamageReactions()` fires `damage-taken-<id>` then `ally-health-<id>` on every playable card of the damaged team, with `FightingContext.lastAttacker` set. `DamageTakenTrigger` fires on every hit (not edge-triggered); `AllyHealthBelowThresholdTrigger` fires once per downward crossing of one named ally, `AnyAllyHealthBelowThresholdTrigger` once per crossing for any ally except its owner, `AdjacentAllyHealthBelowThresholdTrigger` the same for its two deck neighbours (`Player.areAdjacent()`).
- Reactions launch through `AttackSkill.launch()` directly, never `handleAttackResult()`, so a counter attack cannot recurse. `reactionDeathSteps()` notifies deaths caused by a reactive attack (main hit, splash, execution) with the caster as killer.
- `FightingCard.lastAttacker` is set after each hit; `LastAttackerOfAllyTargetingStrategy` resolves it at launch.
- **Dynamic ally targeting**: `MostWoundedAllyStrategy` picks the caster's most wounded living ally below the threshold (caster excluded, ties in deck order, nobody on a healthy team). Paired with `any-ally-health-below` it builds a guardian power without a hard-coded id.
- **Bleed stacks applied**: after each attack of its action, `dispatchBleedStacksApplied()` launches `bleed-stacks-applied:<count>`; `BleedStacksAppliedTrigger` fires once at `stackThreshold` (own once-flag per skill instance).
- **Poison applied**: after each attack of its action that laid or prolonged a poison, the attacker hears `poison-applied` once. An AFFLICTION or a reactive attack fires nothing, so a skill it opened cannot sustain itself.
- **Enemy turn start**: every living opponent of a card hears `enemy-turn-start` at its turn start, skipped or not, after its heals over time and before its `turn-start` skills. AFFLICTION only (400 elsewhere): it reaches that card alone (`FightingContext.startingEnemy`), if its targeting covers it. A mist is a STANCE on `poison-applied` plus such an AFFLICTION with `requiresStance`: it falls with its owner.
- **Skill actions**: a `next-action` SUPPORT that helps somebody takes the action like a dive; a target refusing every buff is not helped. A special, a `next-action` skill or a `turn-start` strike fires `ally-skill-used` on the living allies.
- **Energy cost** (`energyCost` on CONDITIONAL_ATTACK and SUPPORT, `FightingCard.canAfford()`): nothing fires below it; it is paid only when the attack struck or the support helped somebody, the only case where a support restarts its cooldown. `poisonedTargetEnergy` (CONDITIONAL_ATTACK) is the reverse: gained once per attack that hits a target poisoned before it (`energy_gained` after the attack step, whose `energy` already counts it).
- **Turn-start**: `launchTurnStartSkills()` runs after `tickSkills()` and before `isSpecialReady()`; in firing order, before the action report, an attack that struck becomes its own `AttackReport` through `handleAttackResult()`, any other skill reports its steps and death cascade like a `turn-end` skill. A card skipping its turn never sees it. Its steps, deaths included, are emitted right after the strike; if it killed the card or its last opponent, the card takes no normal action.
- **Dodges**: a dodged hit (evasion included) sets `FightingCard.lastDodgedAttacker` (`lastAttacker` stays for landed hits) and fires `dodge-<id>` on the dodging card team, like `damage-taken-<id>`; `last-dodged-attacker` targets it. A landed hit first runs `EndEventProcessor` on `damage-taken-<id>`, so alterations bound to that event end at the first hit (status ticks do not count).
- **Undamaged since last action**: `FightingCard.beginAction()` (before `tickSkills()`) compares `receivedDamages` to its previous snapshot; `damagedSinceLastAction` holds for the whole action. Shield-absorbed hits and dodges do not count.

## Attack Add-ons (all on `ConditionalAttack` unless noted)

Order after the main hit: hit effects → execution → hit alterations → low-health debuff → splash.

- **Hit alterations** (also on `SimpleAttack`, reported by the plain attack): `HitAlterations` buff/debuff each distinct defender that was hit, not dodged and still alive, once per defender (debuffs through `applyDebuff()`). Reported as `buff`/`debuff` steps after the attack step. Dedicated field because `statAlterations` requires targeting.
- **Hit streak** (`hitStreak`, `SimpleAttack` only): each landed hit adds a buff to the attacker, up to `maxStacks` (pile named after the attack), and restarts the whole pile, at the cap too (no step then); the streak falls once its `duration` passes without a landed hit. A `buff` step after the attack.
- **Accuracy of one attack** (`accuracyRate`): share of the base accuracy added to the dodge roll of this attack alone, splash excluded.
- **Execution** (`ConditionalAttack` and `SpecialAttack`; threshold in `]0, 1[`): each distinct defender hit, not dodged and strictly under the threshold, loses all remaining health through `execute()` → `addRealDamage()` (shield and reduction ignored) unless an unconsumed SURVIVE holds 1 HP. Runs inside `launch()`, so the defender is already dead when the result is read and the cascade follows with the attacker as killer. Reports `executed` (+ `survived`) via `executionSteps()`.
- **Low-health debuff**: debuffs the main defender (not dodged, alive, `healthRatio < threshold` after the hit) before the splash; resistance applies; reported as a `debuff` step.
- **Splash**: builds a `SimpleAttack` on `TargetAndNeighborsStrategy(center)` (primary target `interceptedFor ?? defender` and its deck neighbors, living only) when the main strike targeted somebody; dodge, protection and shield apply; reported as a second attack step.
- **Bleed detonation** (`SimpleAttack`): after the dodge roll, consumes the target stacks into one PHYSICAL composition of `ratePerStack × stacks` (`consumedBleedStacks`); combines with `defensePenetration`; target picked by `first-bleeding-enemy` (API_DOCS).
- **Stance on fire**: optional `stanceActivation` opens only when the attack fires; `endsStance` closes `requiresStance` after the attack (`stanceEnded`), so it fires once per stance.
- **Dive and strike**: the dive is a `ConcealmentSkill` with `stanceActivation`, an `interval` cooldown and `requiresUndamaged`; on `next-action` `diveReport()` makes the action a `skill_steps` report (no attack, stays concealed). The strike is a `turn-start` `ConditionalAttack` with `requiresStance` + `endsStance`; striking lifts the concealment. A card stunned or frozen underground skips `turn-start`.
- **Activation limit**: `ConditionalAttack` counts only attacks that struck somebody (`activationLimit: 1` on `ally-health-below` = once per fight).

## Card-Bound Passive Details

- **DODGE_BONUS_DENIAL**: `FightingCard.dodge(attacker)` asks `attacker.deniesDodgeBonusOf(this)`; a bleeding defender then dodges with `agilityWithoutBuffs`. `agilityAgainst(attacker, damageTypes)` is the same value `dodge()` rolls with.
- **DAMAGE_TYPE_AGILITY**: agility + `rate` × base agility against an attack dealing only `damageType` (a mixed one gets nothing). Not removed by DODGE_BONUS_DENIAL.
- **BLEED_STACK_SCALING**: attack × (1 + `rate` × every bleed stack on a living card of either team, capped at `maxRate`), read via `attackPower(context)`. A bleed detonation (add-on or skill) reads it before consuming the stacks.
- **LOW_HEALTH_TARGET_BONUS**: × `1 + rate` when `defender.healthRatio < threshold` before the hit; `MultipleAttack` reads it per defender, finisher included. Multiplies with the other bonuses.
- **BLEED_EMPOWERMENT**: reads its owner stance itself (`empower(owner, { stacks, rate })`). `BleedAttackEffect` asks the **source** via `empowerBleed()` before computing damage and room; extra stacks stop at `maxStacks`; the rate is replaced, and `duration`, `basis`, `triggeredDebuff` overrides replace the effect values.
- **BUFF_TRANSFER**: `takeBuffs(type)` removes, `receiveBuffs()` copies on the heir (value, remaining duration, `stackId` kept; the heir stack pile counts them). Target resolved first: nobody targeted, buffs stay.
- **Bleed explosion** (`BLEED_DETONATION`): every living bleeding card takes `rate × attackPower(context)` once as real damage and loses its stacks (`consumedBleedStacks`).
- **POISONED_ENEMY_AGILITY**: agility + `round2(base agility × min(rate × poisonedCardCount, maxRate))`, counting living cards carrying a stacked poison the owner laid. Not removed by DODGE_BONUS_DENIAL.
- **REAL_DAMAGE** (`RealDamageSkill`): `rate × basis` (`RateBasis`) via `addRealDamage()` on its targets, reported as an `attack` step; kills cascade like other reactive kills. **AFFLICTION** (`AfflictionSkill`): lays its `effect` on its targets with no attack (`status_change` steps). Both honor `requiresStance`, as do ALTERATION and HEALING.
