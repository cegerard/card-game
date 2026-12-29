# Plan : intégrer Baros

Kit : [baros.md](../../packages/combat-engine/samples/kit-drafts/baros.md). Rédigé le 2026-12-28. Lots 1 et 2 faits.

## Cadre

- Partir de `main` à jour, sur une branche `feat/baros` (pas de la branche Dependabot de TypeScript).
- Un commit par lot, tests d'abord, `pnpm verify` vert à la fin de chacun.
- Chaque lot ajoute un champ ou une mécanique générique : aucun code ne nomme Baros.
- Chemins ci-dessous relatifs à `packages/combat-engine/src/fight/`.
- Tout nouveau champ de requête touche `packages/shared-types/src/index.ts`, `http-api/dto/fight-data.dto.ts` et, pour un champ de skill, `RESERVED_FIELDS` (`http-api/skill-kind-fields.ts`). `dto/shared-contract.ts` fait échouer `pnpm check` en cas d'oubli.
- La memory bank compte 105 059 caractères sur 110 000 : environ 600 par lot au plus, sinon condenser.

## Lots

Les lots 1 à 7 ne dépendent pas les uns des autres, mais se font à la suite : ils touchent les mêmes fichiers. Le lot 8 les attend tous.

### Lot 1 : bonus d'un attaquant en bonne santé (BAR-ATK-3)

- `HealthyAttackerBonus`, sous-classe de `DamageTypeBonus` : acquis si `attacker.healthRatio > threshold`.
- Champ `healthyAttackerBonus: { threshold, multiplier, damageType? }`, construit dans `buildDamageBonuses()` ; à refuser sur les spéciales HEALING et STANCE.
- Tests : au-dessus, au seuil exact, en dessous ; seule la part physique change.

### Lot 2 : Fracture (BAR-ATK-2, BAR-PIE-2)

- `hitAlterations[]` reçoit `probability?` (un tirage par défenseur) et `exclusiveId?`.
- `exclusiveId`, dans `CardAlterations` : une seule altération par identifiant, caractéristique et polarité. Un taux supérieur ou égal remplace, un taux inférieur est refusé.
- Ordre : probabilité, exclusivité, résistance. Un refus par résistance laisse l'ancienne en place.
- Un remplacement émet `debuff_removed` puis `debuff`, pour que le replayer ne garde pas les deux.
- `HitAlterations` reçoit le `Randomizer` du combat. Baros évite ainsi la marque à 0 % d'Aegis.
- Tests : 1 puis 2, 2 puis 1, 2 puis 2, résistance, tirage raté.

### Lot 3 : bouclier selon la santé de la cible (BAR-SPE-5)

- `shieldApplication.woundedRate?` : taux d'une cible dont `healthRatio` est strictement sous celui du lanceur.
- Lu dans `ShieldApplication.apply()`, cible par cible.
- Tests : allié plus blessé, à égalité, moins blessé, lanceur lui-même.

### Lot 4 : riposte sur interception (BAR-GAR-4)

- Événement `attack-intercepted`, entendu par le seul gardien, à chaque coup intercepté qui le touche et le laisse vivant.
- Émis dans `ActionStage.handleAttackResult()`, à côté de `damage-taken`, quand `interceptedFor` est présent.
- Baros l'utilise avec un CONDITIONAL_ATTACK visant `last-attacker-of-ally` (son propre id).
- Tests : coup direct sur le gardien (silence), coup intercepté, esquive, attaque de zone, gardien tué, attaquant tué par la riposte.

### Lot 5 : immunité donnée à un allié (BAR-GAR-7)

- `immunity?: { duration }` sur SUPPORT, qui appelle `applyStatusImmunity()` déjà présent sur la carte.
- Compte comme une aide ; refusé par un blocage de soutien. Une immunité plus longue n'est pas raccourcie.
- Pas `statusImmunity` comme nom : ce champ existe déjà, en booléen, pour TRANSFORMATION.
- Pas d'étape de rapport, comme l'immunité d'une transformation.
- Tests : statut refusé, baisse de caractéristique acceptée, expiration, `self-death` + `protected-ally`.

### Lot 6 : renvoi de dégâts et mémoire (BAR-PEA, BAR-MEM)

Renvoi, par extension de REAL_DAMAGE plutôt que par un nouveau skill :

- `FightingContext.hitDamage` : dégâts du coup, bouclier compris, renseigné par `dispatchDamageReactions()`.
- Base `hit-damage` propre à REAL_DAMAGE (pas dans `RateBasis`, que lisent aussi soins et saignements), acceptée avec `damage-taken` seulement (400 sinon).
- `damageType?` sur REAL_DAMAGE : applique `ElementalMatrix`, sans Défense.
- Aucune récursion : les réactions ne repassent pas par `handleAttackResult()`. Les morts passent par `reactiveKillSteps()`.

Mémoire, par un passif `ATTACKER_MEMORY` (`rate`, `maxStacks`) rangé dans `CardBoundPassives` :

- Un compteur par ennemi, augmenté une fois par attaque dans `handleAttackResult()`, après ses coups.
- `FightingCard.defenseAgainst(attacker)` = Défense actuelle + `rate × cumuls × Défense de base`.
- `DamageCalculator.calculateDamage()` doit connaître l'attaquant : le rendre obligatoire, pour que le compilateur signale les appels oubliés (`simple-attack`, `multiple-attack` × 2, `special-attack`, bonus de coup et détonation dans `fighting-card`).
- Tests : premier coup sans bonus, plafond à 5, deux ennemis indépendants, attaque multiple comptée une fois, esquive comptée.

### Lot 7 : Santé maximale temporaire (BAR-GAR-3)

Le lot le plus risqué, à relire seul.

- Skill `MAX_HEALTH_BOOST` (`event`, `rate`, `duration`, `activationLimit?`), sur son porteur ; un seul bonus à la fois.
- Pas de nouveau `BuffType` : transfert, purge, malus et champs de bataille devraient sinon tous gérer une baisse de PV max.
- `maxHealth` devient un accesseur : base + bonus. Les PV actuels montent d'autant, puisqu'ils en dérivent.
- À la fin, viser `min(PV actuels, base)` : sans cette correction, Baros perdrait 170 PV même blessé, et pourrait mourir.
- `TurnManager` décompte le bonus ; `revive()` l'efface avant de calculer les PV rendus.
- Étape `max_health_changed` (`name`, `card`, `maxHealth`, `remainingHealth`), au début et à la fin.
- Replayer : `js/parser.js` ne lit `maxHealth` que dans `fight_start` ; il lui faut la nouvelle étape, avec une icône et une couleur dans `js/icons.js`. **Ce client ne se modifie que sur demande explicite : accord à donner.**
- Gasha ne lit pas les PV max du rapport aujourd'hui : rien à y changer.
- Tests : gain, fin au-dessus de la base, fin en dessous, fin à 1 PV, soin pendant le bonus, seuils de santé, résurrection.

### Lot 8 : la carte

- `samples/cards.json`, puis déplacer la fiche vers `samples/kits/baros.md`.
- `test/fight/baros-kit.e2e-spec.ts` : un `it('[ID] …')` par effet, chaque skill nommé.
- `test/fight/sample-cards.e2e-spec.ts` : un deck à part pour Baros, le match miroir étant limité à 5 cartes.
- `clients/gasha/src/lib/deck/roster.ts` ; `gasha-contract.e2e-spec.ts` le couvre ensuite.
- Memory bank : ARCHITECTURE, API_DOCS, CODEBASE_STRUCTURE, TESTING.

Gardien se compose de skills séparés sur `any-ally-health-below` (0,15), chacun avec `activationLimit: 1` : PROTECTION, ALTERATION de Défense et MAX_HEALTH_BOOST. PROTECTION passe en premier dans `others`. L'Héritage utilise `self-death` + `protected-ally`, muet hors protection, comme chez Aegis.

## Équilibrage, à trancher avant le lot 8

Sans critique ni altération, la Défense étant soustraite à chaque type de dégâts :

| Effet | Constat |
|---|---|
| Charge | 0 dégât contre Arionis, Aegis, Hyōki et Sekhara |
| Riposte (42 bruts) | 0 dégât contre 8 des 13 personnages |
| Peau de Basalte | L'attaque de base de 9 personnages sur 13 n'inflige rien à Baros en duel : rien à renvoyer |

Piste la plus simple pour la riposte : `defensePenetration`, déjà disponible sur CONDITIONAL_ATTACK. Toute valeur changée est à reporter dans Notion et dans la fiche.

## Hors périmètre

- Déclencher Gardien quand un effet continu fait passer un allié sous le seuil : cela changerait aussi Aegis.
- Remplacer la marque à 0 % d'Aegis par la probabilité du lot 2.
- Regrouper la Fracture de Selkhet avec celle de Baros.
