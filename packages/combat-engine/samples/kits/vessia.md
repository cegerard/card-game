# Vessia

Export de la fiche Notion, source de vérité du kit :
https://app.notion.com/p/2cb908559db98177a82ce51ded2432ca (exportée le 2026-12-25).

Chaque effet testable porte un identifiant. `test/kits/kit-traceability.e2e-spec.ts`
exige au moins un test `it('[ID] …')` par identifiant dans `test/fight/vessia-kit.e2e-spec.ts`,
et compare les caractéristiques ci-dessous à `samples/cards.json`.

```json kit-stats
{
  "attack": 70,
  "defense": 50,
  "health": 500,
  "speed": 70,
  "agility": 70,
  "accuracy": 75,
  "criticalChance": 0.08,
  "regeneration": 55,
  "resistance": 60,
  "element": "WATER",
  "specialEnergy": 50
}
```

## Attaque : Crocs Boueux

- [VSS-ATK-1] Inflige 60 % d'Attaque en dégâts physiques, 70 % en dégâts d'Eau et 70 % en dégâts de Terre.
- [VSS-ATK-2] 80 % de chances d'appliquer Poison niveau 1 (8 % d'Attaque pendant 3 tours).
- [VSS-ATK-3] Chaque coup réussi augmente la Précision de Vessia de 2 % pour son prochain tour (cumulable jusqu'à 3 fois).

## Compétence spéciale : Étreinte du Serpent des Marais

- [VSS-SPE-1] Coûte 50 points d'énergie.
- [VSS-SPE-2] Constriction toxique : inflige 100 % d'Attaque à l'ennemi ciblé.
- [VSS-SPE-3] Poison virulent : applique Poison niveau 3 (25 % d'Attaque pendant 5 tours).
- [VSS-SPE-4] 65 % de chances que ce poison ne puisse pas être dissipé avant 2 tours.
- [VSS-SPE-5] Paralysie rampante : 70 % de chances de réduire la Vitesse de la cible de 25 % pendant 3 tours.
- [VSS-SPE-6] Marque du serpent : +20 % de Précision contre cette cible jusqu'à la fin du combat.
- [VSS-SPE-7] Si la cible est déjà empoisonnée, les dégâts augmentent de 40 %.
- [VSS-SPE-8] Si la cible est déjà empoisonnée, le poison dure 1 tour de plus.

## Sang Froid (passif)

- [VSS-SAN-1] Vessia est immunisée au poison et aux altérations d'état liées à l'eau ou la terre (boue, enlisement, noyade).
- [VSS-SAN-2] +15 % d'Esquive contre les attaques physiques directes.

## Brume Venimeuse (passif)

- [VSS-BRU-1] Chaque fois que Vessia applique un poison, une brume toxique se forme autour d'elle.
- [VSS-BRU-2] Les trois ennemis en face ont 20 % de chances d'être empoisonnés au niveau 1 au début de leur tour.
- [VSS-BRU-3] La brume persiste 2 tours après l'application du dernier poison.

## Morsure Fulgurante

- [VSS-MOR-1] Inflige 150 % d'Attaque en dégâts physiques.
- [VSS-MOR-2] +30 % de Précision.
- [VSS-MOR-3] Ignore 50 % de la Défense de la cible.
- [VSS-MOR-4] Applique Poison niveau 2 avec 100 % de chances.
- [VSS-MOR-5] Si la cible est déjà empoisonnée, Vessia récupère 20 points d'énergie.
- [VSS-MOR-6] Se déclenche tous les 5 tours à la place de l'attaque normale.

## Pazienza Mortale (ultime)

- [VSS-PAZ-1] Se déclenche automatiquement si Vessia reste en vie pendant 8 tours consécutifs.
- [VSS-PAZ-2] Marécage empoisonné pendant 4 tours : les ennemis subissent 12 % d'Attaque par tour.
- [VSS-PAZ-3] Le marécage réduit la Vitesse des ennemis de 20 %.
- [VSS-PAZ-4] Apothéose du poison : tous les poisons passent au niveau 3 et leur durée revient à 5 tours.
- [VSS-PAZ-5] Régénération serpentine : Vessia récupère 8 % de PV par tour tant que l'ultime est actif.
- [VSS-PAZ-6] Vitesse ascendante : +10 % de Vitesse à chaque tour où l'ultime est actif (cumulable).
- [VSS-PAZ-7] Frappe finale : au dernier tour, une Morsure Fulgurante gratuite sur l'ennemi le plus empoisonné.

## Écarts avec Notion

Décidés du 2026-12-23 au 2026-12-25, à l'intégration.

- VSS-ATK-2 : les poisons suivent la règle générale des niveaux ; le niveau 1 dure 1 tour, et non 3.
- VSS-ATK-3 : +5 % de Précision par coup au lieu de 2 % ; +2 % ne changeait aucun combat contre le roster.
- VSS-SAN-1 : seule l'immunité au poison existe ; boue, enlisement et noyade ne sont pas des états du moteur.
- VSS-BRU-2 : 50 % de chances au lieu de 20 %, pour que la brume se sente en combat.
- VSS-PAZ-1 : au 6e tour de Vessia au lieu de 8 tours ; la Morsure Fulgurante occupe déjà le 5e.

## Précisions

Décidées du 2026-12-23 au 2026-12-25.

- VSS-ATK-3 : le cumul tombe d'un bloc après un tour sans Crocs réussis, donc aussi quand la Morsure ou l'Étreinte prend l'action.
- VSS-SPE-2 : l'Étreinte inflige des dégâts d'Eau.
- VSS-SPE-5 : le ralentissement accompagne le poison ; une cible qui refuse le poison ne ralentit pas.
- VSS-SPE-6 : la marque est un point faible lu par Vessia seule, sans durée.
- VSS-SAN-2 : ne vaut que contre une attaque entièrement physique.
- VSS-BRU-1, VSS-BRU-3 : seuls les poisons posés ou prolongés par une action de Vessia forment ou relancent la brume, ni ceux de la brume elle-même, ni celui de la Frappe finale. Elle tombe avec Vessia.
- VSS-BRU-2 : un poison en cours refuse celui de la brume, de même niveau ou plus faible.
- VSS-MOR-4 : le poison de niveau 2 inflige 15 % d'Attaque, pendant 3 tours.
- VSS-MOR-5 : l'énergie ne dépasse pas les 50 points de l'Étreinte.
- VSS-MOR-6 : l'Étreinte passe devant quand la jauge est pleine.
- VSS-PAZ-1 : une fois par combat, avant l'action ; les tours sautés comptent, et l'ultime attend le premier tour où Vessia peut agir. Il couvre 4 de ses tours.
- VSS-PAZ-2 : le marécage inflige des dégâts de Terre.
- VSS-PAZ-4 : touche tous les poisons du terrain, alliés compris, quel qu'en soit l'auteur.
- VSS-PAZ-6 : +10 % dès le tour du déclenchement, +40 % au quatrième ; tout tombe avec l'ultime.
- VSS-PAZ-7 : part à la fin du 4e tour, en plus de l'action. L'ennemi le plus empoisonné est celui dont le poison a encore le plus de dégâts à infliger ; sans poison, elle ne part pas.
