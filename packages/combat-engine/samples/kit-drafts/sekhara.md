# Sekhara

Export de la fiche Notion, source de vérité du kit :
https://app.notion.com/p/2d0908559db981b9a1d5e7d97dafc4cc (exportée le 2026-12-08).

Brouillon : la carte n'est pas encore dans `samples/cards.json`. Une fois intégrée,
ce fichier passe dans `samples/kits/` et `test/fight/sekhara-kit.e2e-spec.ts`
porte un test `it('[ID] …')` par identifiant.

```json kit-stats
{
  "attack": 85,
  "defense": 55,
  "health": 540,
  "speed": 75,
  "agility": 60,
  "accuracy": 80,
  "criticalChance": 0.07,
  "regeneration": 40,
  "resistance": 45,
  "element": "FIRE",
  "specialEnergy": 60
}
```

## Attaque : Griffes Solaires

- [SEK-ATK-1] Inflige 80 % d'Attaque en dégâts physiques et 70 % d'Attaque en dégâts élémentaires (Feu).
- [SEK-ATK-2] Applique une Marque Solaire sur la cible pendant 2 tours.
- [SEK-ATK-3] Les alliés qui attaquent une cible marquée infligent +15 % de dégâts.
- [SEK-ATK-4] Génère 15 points d'énergie au lieu des 10 du tour normal.

## Compétence spéciale : Rugissement de Ralliement

- [SEK-SPE-1] Coûte 60 points d'énergie ; Inspiration de Meute : +25 % d'Attaque à tous les alliés pendant 2 tours.
- [SEK-SPE-2] Flammes Partagées : les attaques des alliés infligent des dégâts de Feu supplémentaires égaux à 60 % de l'Attaque de Sekhara.
- [SEK-SPE-3] Coordination Solaire : l'énergie nécessaire aux compétences alliées baisse de 20 %.
- [SEK-SPE-4] Particularité : les alliés gagnent +15 % de Vitesse.

## Œil Stratégique (passif)

- [SEK-OEI-1] Lorsqu'elle attaque une cible, Sekhara révèle un point faible pendant 2 tours.
- [SEK-OEI-2] Les alliés qui attaquent ce point faible infligent +20 % de dégâts.
- [SEK-OEI-3] Chaque ennemi ne porte qu'un seul point faible révélé à la fois.

## Esprit de Meute (passif)

- [SEK-MEU-1] Pour chaque allié vivant, Sekhara gagne +8 % de Vitesse et +5 % de Défense.
- [SEK-MEU-2] Lorsqu'un allié voisin (à gauche ou à droite) tombe à 30 % de Santé, Sekhara gagne 30 points d'énergie.
- [SEK-MEU-3] Sa prochaine attaque inflige alors +50 % de dégâts.

## Assaut Coordonné

- [SEK-ASS-1] Sekhara marque une cible ennemie : pendant 2 tours, elle et ses alliés gagnent +30 % de dégâts de Feu contre cette cible.
- [SEK-ASS-2] Si la cible marquée subit 3 coups pendant ces 2 tours, elle subit une explosion de flammes de 150 % de l'Attaque de Sekhara en dégâts de Feu.
- [SEK-ASS-3] Temps de recharge : 3 tours.
- [SEK-ASS-4] Nécessite au moins un allié vivant.

## Héritage de la Lionne Solaire (ultime)

- [SEK-ULT-1] Se déclenche lorsqu'un allié ou Sekhara elle-même descend sous 40 % de vie.
- [SEK-ULT-2] Transformation de 2 tours : +40 % d'Attaque, +30 % de Défense et +50 % de Vitesse.
- [SEK-ULT-3] Aura de Flammes Partagées : tous les alliés dans l'aura gagnent 30 % des bonus de Sekhara.
- [SEK-ULT-4] Les attaques des alliés dans l'aura appliquent la Marque Solaire.
- [SEK-ULT-5] Chasse Coordonnée : les dégâts critiques des alliés dans l'aura augmentent de 40 %.
- [SEK-ULT-6] Si Sekhara tombe pendant l'ultime, l'aura persiste 2 tours de plus.
- [SEK-ULT-7] À cette mort, les alliés dans l'aura gagnent un bouclier de 30 % de la Santé maximale de Sekhara.
- [SEK-ULT-8] À cette mort, les alliés dans l'aura gagnent Rage de Vengeance (+50 % de dégâts).

## Écarts avec Notion

Prévus le 2026-12-08, à confirmer à l'intégration.

- SEK-ATK-3, SEK-OEI-2 : Notion réserve le bonus aux alliés ; le moteur le donne à tout attaquant de la cible, Sekhara comprise (`damageMultiplier` du point faible), comme LYS-ATK-3.
- SEK-MEU-2 : le moteur n'a pas de grille ; les voisins sont les positions −1 et +1 du deck, fixes, comme l'aura de Lysandra.

## Précisions

Décidées le 2026-12-08 et le 2026-12-10.

- SEK-ATK-2, SEK-OEI-1 : la Marque Solaire et le point faible sont deux points faibles distincts (deux noms), retirables indépendamment. Les deux sont posés par la même attaque.
- SEK-OEI-3 : un point faible par nom ; une nouvelle attaque de Sekhara remplace celui de la cible et relance ses 2 tours.
- SEK-SPE-1 à SEK-SPE-4 : Sekhara n'est pas comprise dans « les alliés » ; les quatre effets durent 2 tours.
- SEK-ATK-4 : les 5 points en plus arrivent après l'attaque, dans une étape `energy_gained` à part.
- SEK-ASS-1 : l'Assaut part au début du tour de Sekhara, sans prendre son action.
- SEK-ASS-2 : « 3 attaques différentes » = 3 coups portés à la cible par des personnages, quel que soit l'attaquant : chaque frappe d'une attaque multiple compte, ni les coups esquivés ni les ticks des effets. L'explosion part juste après le 3e coup, ne compte que l'Attaque de Sekhara et passe par la défense et l'esquive.
- SEK-SPE-2 : toutes les attaques des alliés en profitent.
- SEK-SPE-3 : seul le coût de la spéciale des alliés baisse.
- SEK-ULT-3 à SEK-ULT-5 : l'aura ne couvre que les alliés de Sekhara, pas elle.
- SEK-ULT-8 : Rage de Vengeance dure 2 tours.

- SEK-ASS-1 : Sekhara désigne l'ennemi qui a le moins de PV (en valeur, pas en ratio).
- SEK-SPE-2 : le bonus s'applique à chaque frappe et s'ajoute à chaque Rugissement (60 % de l'Attaque de Sekhara au premier, 120 % au deuxième…).

## Points encore ouverts

- SEK-ASS-2, choix du moteur à confirmer : l'explosion part une fois par Assaut, ne peut pas être critique, part même si Sekhara est tombée, et un ennemi qu'elle tue est crédité à l'auteur du 3e coup. Un nouvel Assaut sur la même cible remet le compte à zéro.
- SEK-SPE-2, choix du moteur à confirmer : chaque Rugissement relance les 2 tours de tout le cumul, qui disparaît d'un bloc quand ils s'écoulent. Les dégâts en plus passent par l'élément et la défense de la cible, comme toute composante de dégâts du moteur. Le montant est figé au lancement (60 % de l'Attaque de Sekhara à ce moment).
- SEK-SPE-2, SEK-SPE-3 : Flammes Partagées et Coordination Solaire n'ont pas d'étape dans le rapport de combat (seul `special_stance` annonce le Rugissement). Leur en donner une demande un nouveau `StepKind`, donc de toucher au fight-replayer.
