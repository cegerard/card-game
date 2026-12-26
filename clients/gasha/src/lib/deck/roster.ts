import type { CardDefinition } from '@card-game/shared-types';

// Roster mixte le temps de la transition : les personnages de test ouvrent la
// liste, les cartes du roster réel (base Notion "Cartes") la ferment.
// L'échelle de valeurs des deux groupes est volontairement distincte ; les
// personnages de test sont voués à disparaître une fois le roster réel
// intégré. Voir Notion > Les cartes > Système d'expérience > Plan
// d'implémentation > Étape 1.
export const CHARACTER_ROSTER: CardDefinition[] = [
  {
    id: 'player-warrior',
    name: 'Warrior',
    archetype: 'Guerrier',
    element: 'PHYSICAL',
    stats: {
      attack: 80,
      defense: 60,
      health: 120,
      speed: 50,
      agility: 40,
      accuracy: 85,
      regeneration: 10,
      resistance: 45,
    },
    criticalChance: 0.15,
    skills: {
      special: {
        kind: 'ATTACK',
        name: 'Power Slash',
        damages: [{ type: 'PHYSICAL', rate: 2.0 }],
        energy: 3,
        targetingStrategy: 'position-based',
      },
      simpleAttack: {
        name: 'Strike',
        damages: [{ type: 'PHYSICAL', rate: 1.0 }],
        targetingStrategy: 'position-based',
      },
      others: [],
    },
    behaviors: { dodge: 'simple-dodge' },
  },
  {
    id: 'player-mage',
    name: 'Mage',
    archetype: 'DPS',
    element: 'FIRE',
    stats: {
      attack: 100,
      defense: 30,
      health: 80,
      speed: 60,
      agility: 35,
      accuracy: 90,
      regeneration: 6,
      resistance: 30,
    },
    criticalChance: 0.2,
    skills: {
      special: {
        kind: 'ATTACK',
        name: 'Fireball',
        damages: [{ type: 'FIRE', rate: 2.5 }],
        energy: 4,
        targetingStrategy: 'target-all',
      },
      simpleAttack: {
        name: 'Flame Bolt',
        damages: [
          { type: 'FIRE', rate: 0.7 },
          { type: 'PHYSICAL', rate: 0.3 },
        ],
        targetingStrategy: 'position-based',
      },
      others: [],
    },
    behaviors: { dodge: 'random-dodge' },
  },
  {
    id: 'player-healer',
    name: 'Healer',
    archetype: 'Support',
    element: 'WATER',
    stats: {
      attack: 40,
      defense: 50,
      health: 100,
      speed: 55,
      agility: 45,
      accuracy: 80,
      regeneration: 15,
      resistance: 60,
    },
    criticalChance: 0.05,
    skills: {
      special: {
        kind: 'HEALING',
        name: 'Tidal Wave',
        rate: 1.5,
        energy: 3,
        targetingStrategy: 'all-allies',
      },
      simpleAttack: {
        name: 'Water Jet',
        damages: [{ type: 'WATER', rate: 1.0 }],
        targetingStrategy: 'position-based',
      },
      others: [
        {
          kind: 'HEALING',
          name: 'Mend',
          rate: 0.3,
          targetingStrategy: 'self',
          event: 'turn-end',
        },
      ],
    },
    behaviors: { dodge: 'simple-dodge' },
  },
  {
    id: 'player-rogue',
    name: 'Rogue',
    archetype: 'Assassin',
    element: 'AIR',
    stats: {
      attack: 85,
      defense: 35,
      health: 85,
      speed: 90,
      agility: 70,
      accuracy: 88,
      regeneration: 6,
      resistance: 30,
    },
    criticalChance: 0.35,
    skills: {
      special: {
        kind: 'ATTACK',
        name: 'Shadow Flurry',
        damages: [
          { type: 'PHYSICAL', rate: 1.6 },
          { type: 'AIR', rate: 0.6 },
        ],
        energy: 3,
        targetingStrategy: 'position-based',
      },
      simpleAttack: {
        name: 'Quick Cut',
        damages: [{ type: 'PHYSICAL', rate: 1.0 }],
        targetingStrategy: 'position-based',
      },
      others: [],
    },
    behaviors: { dodge: 'random-dodge' },
  },
  {
    id: 'player-guardian',
    name: 'Guardian',
    archetype: 'Tank',
    element: 'EARTH',
    stats: {
      attack: 45,
      defense: 90,
      health: 140,
      speed: 40,
      agility: 30,
      accuracy: 80,
      regeneration: 12,
      resistance: 70,
    },
    criticalChance: 0.05,
    skills: {
      special: {
        kind: 'ATTACK',
        name: 'Bulwark Smash',
        damages: [{ type: 'EARTH', rate: 1.8 }],
        energy: 3,
        targetingStrategy: 'position-based',
      },
      simpleAttack: {
        name: 'Shield Bash',
        damages: [{ type: 'EARTH', rate: 1.0 }],
        targetingStrategy: 'position-based',
      },
      others: [
        {
          kind: 'ALTERATION',
          polarity: 'buff',
          name: 'Brace',
          rate: 0.25,
          targetingStrategy: 'all-allies',
          event: 'turn-end',
          buffType: 'defense',
          duration: 2,
        },
      ],
    },
    behaviors: { dodge: 'simple-dodge' },
  },
  {
    id: 'player-berserker',
    name: 'Berserker',
    archetype: 'DPS',
    element: 'PHYSICAL',
    stats: {
      attack: 120,
      defense: 25,
      health: 95,
      speed: 65,
      agility: 40,
      accuracy: 82,
      regeneration: 7,
      resistance: 35,
    },
    criticalChance: 0.25,
    skills: {
      special: {
        kind: 'ATTACK',
        name: 'Rampage',
        damages: [{ type: 'PHYSICAL', rate: 2.8 }],
        energy: 4,
        targetingStrategy: 'position-based',
      },
      simpleAttack: {
        name: 'Reckless Swing',
        damages: [{ type: 'PHYSICAL', rate: 1.2 }],
        targetingStrategy: 'position-based',
      },
      others: [],
    },
    behaviors: { dodge: 'simple-dodge' },
  },
  {
    id: 'player-frost-sage',
    name: 'Frost Sage',
    archetype: 'DPS',
    element: 'WATER',
    stats: {
      attack: 75,
      defense: 45,
      health: 90,
      speed: 58,
      agility: 40,
      accuracy: 90,
      regeneration: 7,
      resistance: 35,
    },
    criticalChance: 0.1,
    skills: {
      special: {
        kind: 'ATTACK',
        name: 'Glacial Spike',
        damages: [{ type: 'WATER', rate: 2.2 }],
        energy: 4,
        targetingStrategy: 'position-based',
      },
      simpleAttack: {
        name: 'Frost Touch',
        damages: [{ type: 'WATER', rate: 0.9 }],
        targetingStrategy: 'position-based',
        effects: [{ type: 'FREEZE', rate: 0.1, level: 1, probability: 0.3 }],
      },
      others: [],
    },
    behaviors: { dodge: 'simple-dodge' },
  },
  {
    id: 'player-storm-caller',
    name: 'Storm Caller',
    archetype: 'DPS',
    element: 'AIR',
    stats: {
      attack: 90,
      defense: 35,
      health: 85,
      speed: 70,
      agility: 50,
      accuracy: 87,
      regeneration: 6,
      resistance: 35,
    },
    criticalChance: 0.18,
    skills: {
      special: {
        kind: 'ATTACK',
        name: 'Chain Lightning',
        damages: [{ type: 'AIR', rate: 1.9 }],
        energy: 4,
        targetingStrategy: 'target-all',
      },
      simpleAttack: {
        name: 'Gust',
        damages: [
          { type: 'AIR', rate: 0.7 },
          { type: 'PHYSICAL', rate: 0.3 },
        ],
        targetingStrategy: 'position-based',
      },
      others: [],
    },
    behaviors: { dodge: 'random-dodge' },
  },
  {
    id: 'player-invisible-hero',
    name: 'Invisible Hero',
    archetype: 'Guerrier',
    element: 'FIRE',
    stats: {
      attack: 900,
      defense: 350,
      health: 850,
      speed: 700,
      agility: 500,
      accuracy: 870,
      regeneration: 60,
      resistance: 45,
    },
    criticalChance: 1,
    skills: {
      special: {
        kind: 'ATTACK',
        name: 'Inferno Blast',
        damages: [{ type: 'FIRE', rate: 2.0 }],
        energy: 4,
        targetingStrategy: 'target-all',
      },
      simpleAttack: {
        name: 'Flame Wave',
        damages: [
          { type: 'FIRE', rate: 1.0 },
          { type: 'PHYSICAL', rate: 1.0 },
        ],
        targetingStrategy: 'position-based',
      },
      others: [],
    },
    behaviors: { dodge: 'random-dodge' },
  },
  // Première carte du roster réel (base Notion "Cartes"). Ses valeurs suivent
  // l'échelle du roster réel, pas celle des personnages de test ci-dessus,
  // Résistance et Régénération comprises.
  {
    id: 'kaito',
    name: 'Kaito',
    archetype: 'Assassin',
    element: 'WATER',
    stats: {
      attack: 85,
      defense: 45,
      health: 520,
      speed: 85,
      /** Esquive côté Notion. */
      agility: 70,
      accuracy: 85,
      regeneration: 35,
      resistance: 40,
    },
    criticalChance: 0.12,
    skills: {
      special: {
        kind: 'ATTACK',
        name: 'Abysses Impitoyables',
        damages: [{ type: 'WATER', rate: 1.5 }],
        energy: 40,
        targetingStrategy: 'target-all',
        effect: {
          type: 'MARK',
          rate: 0.05,
          damageType: 'WATER',
          maxStacks: 5,
          stacks: 2,
          triggeredDebuff: {
            debuffType: 'speed',
            debuffRate: 0.08,
            probability: 0.3,
            duration: 3,
          },
        },
        markedTargetBonus: { damageType: 'WATER', multiplier: 1.3 },
        statAlterations: [
          {
            type: 'agility',
            rate: 0.2,
            duration: 1,
            targetingStrategy: 'self',
            polarity: 'buff',
          },
        ],
      },
      simpleAttack: {
        name: 'Crocs de Marée',
        damages: [
          { type: 'PHYSICAL', rate: 0.8 },
          { type: 'WATER', rate: 0.4 },
        ],
        targetingStrategy: 'position-based',
        effects: [
          {
            type: 'MARK',
            rate: 0.05,
            damageType: 'WATER',
            maxStacks: 5,
            probability: 0.2,
            triggeredDebuff: {
              debuffType: 'speed',
              debuffRate: 0.08,
              probability: 0.3,
              duration: 3,
            },
          },
        ],
      },
      others: [
        {
          kind: 'ALTERATION',
          name: 'Sang-froid du chasseur',
          buffType: 'criticalChance',
          polarity: 'buff',
          rate: 2.5,
          duration: 0,
          targetingStrategy: 'self',
          event: 'ally-health-below',
          targetCardId: 'kaito',
          activationCondition: {
            type: 'health-threshold',
            operator: 'below',
            threshold: 0.4,
          },
        },
        {
          kind: 'CONDITIONAL_ATTACK',
          name: 'Tourbillon Carnassier',
          targetingStrategy: 'position-based',
          event: 'next-action',
          damages: [{ type: 'PHYSICAL', rate: 0.35 }],
          hits: 5,
          interval: 3,
          comboFinisher: [{ type: 'WATER', rate: 0.9 }],
          comboFinisherEffects: [
            {
              type: 'MARK',
              rate: 0.05,
              damageType: 'WATER',
              maxStacks: 5,
              stacks: 2,
              triggeredDebuff: {
                debuffType: 'speed',
                debuffRate: 0.08,
                probability: 0.3,
                duration: 3,
              },
            },
          ],
        },
        {
          kind: 'TRANSFORMATION',
          name: 'Frénésie du Grand Blanc',
          duration: 3,
          activationCondition: {
            type: 'health-threshold',
            operator: 'below',
            threshold: 0.25,
          },
          statAlterations: [
            {
              type: 'attack',
              rate: 0.35,
              duration: 3,
              targetingStrategy: 'self',
              polarity: 'buff',
            },
            {
              type: 'speed',
              rate: 0.2,
              duration: 3,
              targetingStrategy: 'self',
              polarity: 'buff',
            },
          ],
          lifestealRate: 0.1,
          statusImmunity: true,
          endCostRate: 0.1,
        },
      ],
    },
    behaviors: { dodge: 'simple-dodge' },
  },
  // Même kit que samples/kits/sekhara.md du combat-engine (samples/cards.json).
  {
    id: 'sekhara',
    name: 'Sekhara',
    archetype: 'Guerrier',
    element: 'FIRE',
    stats: {
      attack: 85,
      defense: 55,
      health: 540,
      speed: 75,
      agility: 60,
      accuracy: 80,
      regeneration: 40,
      resistance: 45,
    },
    criticalChance: 0.07,
    skills: {
      special: {
        kind: 'STANCE',
        name: 'Rugissement de Ralliement',
        energy: 60,
        stanceActivation: {
          name: 'Rugissement de Ralliement',
          duration: 2,
        },
        statAlterations: [
          {
            type: 'attack',
            rate: 0.25,
            duration: 2,
            targetingStrategy: 'all-allies',
            polarity: 'buff',
          },
          {
            type: 'speed',
            rate: 0.15,
            duration: 2,
            targetingStrategy: 'all-allies',
            polarity: 'buff',
          },
        ],
        allyBoons: {
          targetingStrategy: 'all-allies',
          duration: 2,
          hitDamage: {
            rate: 0.6,
            damageType: 'FIRE',
          },
          energyDiscount: 0.2,
        },
      },
      simpleAttack: {
        name: 'Griffes Solaires',
        damages: [
          {
            type: 'PHYSICAL',
            rate: 0.8,
          },
          {
            type: 'FIRE',
            rate: 0.7,
          },
        ],
        targetingStrategy: 'position-based',
        effects: [
          {
            type: 'WEAK_POINT',
            rate: 0,
            weakPoint: {
              name: 'Marque Solaire',
              duration: 2,
              damageMultiplier: 1.15,
            },
          },
          {
            type: 'WEAK_POINT',
            rate: 0,
            weakPoint: {
              name: 'Œil Stratégique',
              duration: 2,
              damageMultiplier: 1.2,
            },
          },
        ],
      },
      others: [
        {
          kind: 'ENERGY_GAIN',
          name: 'Griffes Solaires - Élan',
          event: 'after-attack',
          amount: 5,
        },
        {
          kind: 'ALTERATION',
          name: 'Esprit de Meute - Vitesse',
          event: 'fight-start',
          targetingStrategy: 'self',
          polarity: 'buff',
          buffType: 'speed',
          rate: 0.08,
          duration: 0,
          perLivingAlly: {
            maxRate: 0.32,
          },
        },
        {
          kind: 'ALTERATION',
          name: 'Esprit de Meute - Défense',
          event: 'fight-start',
          targetingStrategy: 'self',
          polarity: 'buff',
          buffType: 'defense',
          rate: 0.05,
          duration: 0,
          perLivingAlly: {
            maxRate: 0.2,
          },
        },
        {
          kind: 'ENERGY_GAIN',
          name: 'Esprit de Meute - Appel',
          event: 'adjacent-ally-health-below',
          activationCondition: {
            type: 'health-threshold',
            threshold: 0.3,
          },
          amount: 30,
        },
        {
          kind: 'EMPOWERMENT',
          name: 'Esprit de Meute - Fureur',
          event: 'adjacent-ally-health-below',
          activationCondition: {
            type: 'health-threshold',
            threshold: 0.3,
          },
          rate: 0.5,
        },
        {
          kind: 'AFFLICTION',
          name: 'Assaut Coordonné',
          event: 'turn-start',
          targetingStrategy: 'lowest-health-enemy',
          interval: 3,
          requiresAlly: true,
          effect: {
            type: 'VULNERABILITY',
            damageType: 'FIRE',
            rate: 0.3,
            duration: 2,
            detonation: {
              name: 'Assaut Coordonné - Explosion',
              hits: 3,
              rate: 1.5,
            },
          },
        },
        {
          kind: 'TRANSFORMATION',
          name: 'Héritage de la Lionne Solaire',
          duration: 2,
          activationCondition: {
            type: 'health-threshold',
            operator: 'below',
            threshold: 0.4,
          },
          activationEvent: 'any-ally-health-below',
          activationEventThreshold: 0.4,
          statAlterations: [
            {
              type: 'attack',
              rate: 0.4,
              duration: 2,
              targetingStrategy: 'self',
              polarity: 'buff',
            },
            {
              type: 'defense',
              rate: 0.3,
              duration: 2,
              targetingStrategy: 'self',
              polarity: 'buff',
            },
            {
              type: 'speed',
              rate: 0.5,
              duration: 2,
              targetingStrategy: 'self',
              polarity: 'buff',
            },
          ],
          criticalDamageRate: 0.4,
          stanceActivations: [
            {
              name: 'Héritage de la Lionne Solaire',
              duration: 2,
            },
          ],
          battlefield: {
            name: 'Aura de Flammes Partagées',
            duration: 2,
            allies: {
              excludesCaster: true,
              alterations: [
                {
                  type: 'attack',
                  rate: 0.12,
                  polarity: 'buff',
                },
                {
                  type: 'defense',
                  rate: 0.09,
                  polarity: 'buff',
                },
                {
                  type: 'speed',
                  rate: 0.15,
                  polarity: 'buff',
                },
              ],
              hitEffects: [
                {
                  type: 'WEAK_POINT',
                  rate: 0,
                  weakPoint: {
                    name: 'Marque Solaire',
                    duration: 2,
                    damageMultiplier: 1.15,
                  },
                },
              ],
              criticalDamageRate: 0.4,
            },
            legacy: {
              duration: 2,
            },
          },
        },
        {
          kind: 'SUPPORT',
          name: 'Héritage de la Lionne Solaire - Bouclier',
          event: 'self-death',
          requiresStance: 'Héritage de la Lionne Solaire',
          targetingStrategy: 'all-allies',
          shield: {
            rate: 0.3,
            duration: 2,
            basis: 'caster-max-health',
          },
        },
        {
          kind: 'ALTERATION',
          name: 'Héritage de la Lionne Solaire - Rage de Vengeance',
          event: 'self-death',
          requiresStance: 'Héritage de la Lionne Solaire',
          targetingStrategy: 'all-allies',
          polarity: 'buff',
          buffType: 'attack',
          rate: 0.5,
          duration: 2,
        },
      ],
    },
    behaviors: {
      dodge: 'simple-dodge',
    },
  },
  // Même kit que samples/kits/vessia.md du combat-engine (samples/cards.json).
  {
    id: 'vessia',
    name: 'Vessia',
    archetype: 'Assassin',
    element: 'WATER',
    stats: {
      attack: 70,
      defense: 50,
      health: 500,
      speed: 70,
      agility: 70,
      accuracy: 75,
      regeneration: 55,
      resistance: 60,
    },
    criticalChance: 0.08,
    skills: {
      special: {
        kind: 'ATTACK',
        name: 'Étreinte du Serpent des Marais',
        damages: [
          {
            type: 'WATER',
            rate: 1,
          },
        ],
        energy: 50,
        targetingStrategy: 'position-based',
        poisonedTargetBonus: {
          multiplier: 1.4,
        },
        effects: [
          {
            type: 'POISON',
            rate: 0.25,
            level: 3,
            poisonedExtraTurns: 1,
            cleanseLock: {
              turns: 2,
              probability: 0.65,
            },
            triggeredDebuff: {
              debuffType: 'speed',
              debuffRate: 0.25,
              duration: 3,
              probability: 0.7,
            },
          },
          {
            type: 'WEAK_POINT',
            rate: 0,
            weakPoint: {
              name: 'Marque du serpent',
              revealerAccuracyRate: 0.2,
            },
          },
        ],
      },
      simpleAttack: {
        name: 'Crocs Boueux',
        damages: [
          {
            type: 'PHYSICAL',
            rate: 0.6,
          },
          {
            type: 'WATER',
            rate: 0.7,
          },
          {
            type: 'EARTH',
            rate: 0.7,
          },
        ],
        targetingStrategy: 'position-based',
        effects: [
          {
            type: 'POISON',
            rate: 0.08,
            level: 1,
            probability: 0.8,
          },
        ],
        hitStreak: {
          type: 'accuracy',
          rate: 0.05,
          duration: 1,
          maxStacks: 3,
        },
      },
      others: [
        {
          kind: 'STATUS_IMMUNITY',
          name: 'Sang Froid',
          statuses: ['poison'],
        },
        {
          kind: 'DAMAGE_TYPE_AGILITY',
          name: 'Sang Froid - Esquive',
          damageType: 'PHYSICAL',
          rate: 0.15,
        },
        {
          kind: 'STANCE',
          name: 'Brume Venimeuse',
          event: 'poison-applied',
          stanceActivation: {
            name: 'Brume Venimeuse',
            duration: 2,
          },
        },
        {
          kind: 'AFFLICTION',
          name: 'Brume Venimeuse - Vapeurs',
          event: 'enemy-turn-start',
          requiresStance: 'Brume Venimeuse',
          targetingStrategy: 'line-three',
          effect: {
            type: 'POISON',
            rate: 0.08,
            level: 1,
            probability: 0.5,
          },
        },
        {
          kind: 'CONDITIONAL_ATTACK',
          name: 'Morsure Fulgurante',
          event: 'next-action',
          targetingStrategy: 'position-based',
          interval: 5,
          damages: [
            {
              type: 'PHYSICAL',
              rate: 1.5,
            },
          ],
          accuracyRate: 0.3,
          defensePenetration: 0.5,
          poisonedTargetEnergy: 20,
          effect: {
            type: 'POISON',
            rate: 0.15,
            level: 2,
          },
        },
        {
          kind: 'TRANSFORMATION',
          name: 'Pazienza Mortale',
          duration: 3,
          activationEvent: 'turn-start',
          eventOnly: true,
          activationTurn: 6,
          activationCondition: {
            type: 'health-threshold',
            operator: 'above',
            threshold: 0,
          },
          poisonPeak: {
            rate: 0.25,
          },
          stanceActivations: [
            {
              name: 'Pazienza Mortale',
              duration: 3,
            },
            {
              name: 'Pazienza Mortale - Régénération serpentine',
              duration: 4,
            },
          ],
          battlefield: {
            name: 'Marécage empoisonné',
            duration: 4,
            enemies: {
              alterations: [
                {
                  type: 'speed',
                  rate: 0.2,
                  polarity: 'debuff',
                },
              ],
              damage: {
                rate: 0.12,
                damageType: 'EARTH',
              },
            },
          },
        },
        {
          kind: 'ALTERATION',
          name: 'Pazienza Mortale - Vitesse ascendante',
          event: 'transformed',
          targetingStrategy: 'self',
          polarity: 'buff',
          buffType: 'speed',
          rate: 0.1,
          duration: 0,
          stackId: 'vitesse-ascendante',
          maxStacks: 4,
          terminationEvent: 'transformation-ended-vessia',
        },
        {
          kind: 'ALTERATION',
          name: 'Pazienza Mortale - Vitesse ascendante',
          event: 'turn-start',
          requiresStance: 'Pazienza Mortale',
          targetingStrategy: 'self',
          polarity: 'buff',
          buffType: 'speed',
          rate: 0.1,
          duration: 0,
          stackId: 'vitesse-ascendante',
          maxStacks: 4,
          terminationEvent: 'transformation-ended-vessia',
        },
        {
          kind: 'HEALING',
          name: 'Pazienza Mortale - Régénération serpentine',
          event: 'turn-end',
          requiresStance: 'Pazienza Mortale - Régénération serpentine',
          targetingStrategy: 'self',
          rate: 0.08,
          healBasis: 'target-max-health',
        },
        {
          kind: 'CONDITIONAL_ATTACK',
          name: 'Pazienza Mortale - Frappe finale',
          event: 'transformation-ended',
          targetingStrategy: 'most-poisoned-enemy',
          interval: 1,
          damages: [
            {
              type: 'PHYSICAL',
              rate: 1.5,
            },
          ],
          accuracyRate: 0.3,
          defensePenetration: 0.5,
          poisonedTargetEnergy: 20,
          effect: {
            type: 'POISON',
            rate: 0.15,
            level: 2,
          },
        },
      ],
    },
    behaviors: {
      dodge: 'simple-dodge',
    },
  },
];

export const DEFAULT_DECK_IDS: string[] = CHARACTER_ROSTER.slice(0, 5).map(
  (card) => card.id,
);

export function findRosterCard(id: string): CardDefinition | undefined {
  return CHARACTER_ROSTER.find((card) => card.id === id);
}
