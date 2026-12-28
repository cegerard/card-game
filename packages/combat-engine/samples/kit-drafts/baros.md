# Baros

Export de la fiche Notion, source de vérité du kit :
https://app.notion.com/p/2cb908559db9819484dac0bd7038923a (exportée le 2026-12-28).

Brouillon : la carte n'est pas encore dans `samples/cards.json`. À déplacer dans `samples/kits/`
en même temps qu'elle, avec `test/fight/baros-kit.e2e-spec.ts` (un `it('[ID] …')` par identifiant).

```json kit-stats
{
  "attack": 70,
  "defense": 80,
  "health": 680,
  "speed": 45,
  "agility": 30,
  "accuracy": 65,
  "criticalChance": 0.03,
  "regeneration": 50,
  "resistance": 70,
  "element": "EARTH",
  "specialEnergy": 45
}
```

## Attaque : Charge Tellurique

- [BAR-ATK-1] Inflige 75 % d'Attaque en dégâts physiques et 75 % en dégâts de Terre.
- [BAR-ATK-2] 30 % de chances d'appliquer Fracture : Défense −10 % pendant 2 tours.
- [BAR-ATK-3] Si Baros a plus de 70 % de ses PV, l'attaque inflige 15 % de dégâts physiques supplémentaires.

## Compétence spéciale : Résonance Ancestrale

- [BAR-SPE-1] Coûte 45 points d'énergie.
- [BAR-SPE-2] Onde de choc : inflige 120 % d'Attaque en dégâts de Terre à tous les ennemis.
- [BAR-SPE-3] 60 % de chances d'étourdir chaque ennemi touché pendant 1 tour.
- [BAR-SPE-4] Baros et tous ses alliés gagnent un bouclier de 25 % de leurs PV max pendant 2 tours.
- [BAR-SPE-5] Un allié dont la part de PV restants est inférieure à celle de Baros gagne un bouclier de 40 % au lieu de 25 %.
- [BAR-SPE-6] Ancrage profond : Baros est immunisé aux effets de contrôle pendant 3 tours.

## Peau de Basalte (passif)

- [BAR-PEA-1] Un ennemi qui touche Baros subit en retour 15 % des dégâts qu'il lui inflige, en dégâts de Terre.

## Mémoire de l'Éléphant (passif)

- [BAR-MEM-1] Chaque attaque d'un ennemi contre Baros lui donne +3 % de Défense contre cet ennemi seul.
- [BAR-MEM-2] Cumulable jusqu'à 5 fois par ennemi (+15 %).
- [BAR-MEM-3] L'effet dure jusqu'à la fin du combat.

## Piétinement du Colosse

- [BAR-PIE-1] Inflige 130 % d'Attaque en dégâts physiques à tous les ennemis.
- [BAR-PIE-2] Applique Fracture niveau 2 aux ennemis touchés : Défense −20 % pendant 3 tours.
- [BAR-PIE-3] 40 % de chances de projeter chaque ennemi touché, qui perd son prochain tour.
- [BAR-PIE-4] Se déclenche tous les 4 tours à la place de l'attaque normale.

## Gardien du Troupeau (ultime défensif)

- [BAR-GAR-1] Quand un allié tombe sous 15 % de ses PV, une fois par combat, Baros intercepte toutes les attaques qui le visent pendant 2 tours.
- [BAR-GAR-2] Défense titanesque : +60 % de Défense pendant la durée.
- [BAR-GAR-3] +25 % de Santé maximale pendant la durée.
- [BAR-GAR-4] Riposte : chaque coup intercepté inflige à l'attaquant 60 % d'Attaque en dégâts de Terre.
- [BAR-GAR-5] Héritage : si Baros tombe pendant Gardien du Troupeau, l'allié protégé récupère 50 % de ses PV max.
- [BAR-GAR-6] Héritage : l'allié gagne +30 % de Défense et +15 % d'Attaque pour le reste du combat.
- [BAR-GAR-7] Héritage : l'allié est immunisé aux altérations d'état pendant 2 tours.

## Écarts avec Notion

Décidés le 2026-12-28.

- BAR-SPE-4, BAR-SPE-5 : Notion parle d'absorber 25 % ou 40 % des dégâts ; le bouclier vaut cette part des PV max, comme ceux des autres personnages.
- BAR-SPE-5 : « moins de PV que Baros » se lit en part de PV restants ; en valeur, ses 680 PV donneraient presque toujours 40 %.
- BAR-SPE-6, BAR-PIE-3 : le moteur n'a pas de déplacement. La projection est un étourdissement (la cible subit donc aussi +20 % de dégâts), et l'Ancrage une immunité aux contrôles, comme AEG-SPE-3.
- BAR-PEA-1 : le moteur n'a pas de portée ; toute attaque directe compte comme un corps à corps.

## Précisions

Décidées le 2026-12-28.

- BAR-ATK-2, BAR-PIE-2 : une cible ne porte qu'une Fracture de Baros. La plus forte remplace la plus faible, à force égale la durée repart, et une plus faible est sans effet.
- BAR-GAR-3 : Baros gagne les 170 PV sur le moment. À la fin, ses PV sont ramenés à 680 s'ils dépassent ; il ne perd rien sinon.
- BAR-PEA-1 : le renvoi ignore la Défense, l'esquive et le bouclier, mais suit la matrice élémentaire.

Proposées à la rédaction, à relire :

- BAR-ATK-3 : le bonus multiplie la part physique (75 % → 86,25 %), au-dessus de 70 % strictement.
- BAR-SPE-3, BAR-PIE-3 : un tirage par ennemi.
- BAR-SPE-5 : lu allié par allié, après l'onde de choc ; à égalité, le bouclier reste à 25 %.
- BAR-PEA-1 : compte la part du coup absorbée par le bouclier de Baros, et les coups qu'il intercepte. Rien n'est renvoyé sur un coup esquivé, une riposte adverse, un effet continu ou le coup qui tue Baros. Le renvoi peut tuer, et SURVIVE ne l'arrête pas.
- BAR-MEM-1 : une attaque compte une fois, quel que soit son nombre de coups, même esquivée ou interceptée pour un allié. Le bonus vaut à partir de l'attaque suivante ; les ripostes adverses ne comptent pas.
- BAR-GAR-1 : l'interception n'arrête ni les effets continus ni les dégâts réels. Une attaque de zone touche Baros pour lui-même et pour l'allié.
- BAR-GAR-1 : seul un coup déclenche Gardien, comme AEG-GAR-1. Un allié passé sous 15 % par le poison est protégé au coup suivant.
- BAR-GAR-4 : pas de riposte à un coup esquivé, ni au coup qui tue Baros. La riposte passe par l'esquive et la Défense.
- BAR-GAR-7 : couvre les statuts (poison, étourdissement…), pas les baisses de caractéristiques, et ne retire pas ceux déjà présents.
- Les durées suivent la convention du moteur : elles comptent les fins de tour du porteur, après le tour en cours.
