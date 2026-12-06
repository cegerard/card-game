import { describe, it, expect } from 'vitest';
import { parseReport } from '../parser.js';

const AEGIS = { id: 'aegis', name: 'Aegis', deckIdentity: 'P1-1' };
const BAROS = { id: 'baros', name: 'Baros', deckIdentity: 'P1-2' };
const KAITO = { id: 'kaito', name: 'Kaito', deckIdentity: 'P2-1' };

/** Snapshot of `cardId` after the whole report has been replayed. */
function finalState(steps, cardId) {
  const { snapshots } = parseReport(steps);
  return snapshots[snapshots.length - 1][cardId];
}

function hit(defender, damage, remainingHealth, extra = {}) {
  return {
    kind: 'attack',
    name: 'Strike',
    attacker: KAITO,
    damages: [
      {
        defender,
        damage,
        isCritical: false,
        dodge: false,
        remainingHealth,
        ...extra,
      },
    ],
    energy: 0,
  };
}

const shielded = {
  1: hit(AEGIS, 100, 500),
  2: {
    kind: 'shield_applied',
    name: 'Forteresse des Âges',
    source: AEGIS,
    targets: [{ target: AEGIS, points: 200 }],
  },
};

describe('shield tracking', () => {
  it('holds the shield at its applied points before any hit lands on it', () => {
    expect(finalState(shielded, 'aegis').shield.points).toBe(200);
  });

  it('decrements the shield by what the hit absorbed', () => {
    const steps = {
      ...shielded,
      3: hit(AEGIS, 80, 500, { shieldAbsorbed: 80 }),
    };

    expect(finalState(steps, 'aegis').shield.points).toBe(120);
  });

  it('decrements once per hit', () => {
    const steps = {
      ...shielded,
      3: hit(AEGIS, 50, 500, { shieldAbsorbed: 50 }),
      4: hit(AEGIS, 30, 500, { shieldAbsorbed: 30 }),
    };

    expect(finalState(steps, 'aegis').shield.points).toBe(120);
  });

  it('drops the shield when a hit absorbs the last of it', () => {
    const steps = {
      ...shielded,
      3: hit(AEGIS, 200, 500, { shieldAbsorbed: 200 }),
    };

    expect(finalState(steps, 'aegis').shield).toBeNull();
  });

  it('leaves the shield alone for a hit that absorbed nothing', () => {
    const steps = { ...shielded, 3: hit(AEGIS, 80, 420) };

    expect(finalState(steps, 'aegis').shield.points).toBe(200);
  });

  it('drops the shield on shield_broken', () => {
    const steps = { ...shielded, 3: { kind: 'shield_broken', card: AEGIS } };

    expect(finalState(steps, 'aegis').shield).toBeNull();
  });

  it('drops the shield on shield_expired', () => {
    const steps = { ...shielded, 3: { kind: 'shield_expired', card: AEGIS } };

    expect(finalState(steps, 'aegis').shield).toBeNull();
  });
});

describe('execution', () => {
  const executed = { kind: 'executed', name: 'Jugement', attacker: KAITO, card: AEGIS };

  it('takes the health the hit left', () => {
    const steps = { 1: hit(AEGIS, 800, 200), 2: executed };

    expect(finalState(steps, 'aegis').hp).toBe(0);
  });

  it('leaves 1 HP when SURVIVE holds the card', () => {
    const steps = {
      1: hit(AEGIS, 800, 200),
      2: executed,
      3: { kind: 'survived', name: 'Dernier Souffle', card: AEGIS },
    };

    expect(finalState(steps, 'aegis').hp).toBe(1);
  });
});

describe('buff transfer', () => {
  const steps = {
    1: {
      kind: 'buff',
      name: 'Instinct',
      source: AEGIS,
      alterations: [{ target: AEGIS, kind: 'speed', value: 30, remainingTurns: null }],
      energy: 0,
    },
    2: {
      kind: 'buff_transferred',
      name: 'Héritage',
      source: AEGIS,
      target: BAROS,
      alterations: [{ kind: 'speed', value: 30, remainingTurns: null }],
    },
  };

  it('gives the buffs to the receiver', () => {
    expect(finalState(steps, 'baros').buffs.map((b) => b.kind)).toEqual(['speed']);
  });

  it('takes them away from the source', () => {
    expect(finalState(steps, 'aegis').buffs).toEqual([]);
  });
});

describe('regeneration', () => {
  it('raises the card health to the reported value', () => {
    const steps = {
      1: hit(AEGIS, 100, 500),
      2: { kind: 'regenerated', card: AEGIS, healed: 55, remainingHealth: 555 },
    };

    expect(finalState(steps, 'aegis').hp).toBe(555);
  });
});

describe('stance', () => {
  it('holds the stance the special opened', () => {
    const steps = {
      1: hit(AEGIS, 100, 500),
      2: {
        kind: 'stance_started',
        name: 'forteresse-des-ages',
        card: AEGIS,
        remainingTurns: 3,
      },
    };

    expect(finalState(steps, 'aegis').stance).toEqual({
      name: 'forteresse-des-ages',
      turns: 3,
    });
  });

  it('clears the stance when it ends', () => {
    const steps = {
      1: hit(AEGIS, 100, 500),
      2: {
        kind: 'stance_started',
        name: 'forteresse-des-ages',
        card: AEGIS,
        remainingTurns: 3,
      },
      3: { kind: 'stance_ended', name: 'forteresse-des-ages', card: AEGIS },
    };

    expect(finalState(steps, 'aegis').stance).toBeNull();
  });
});

describe('concealment', () => {
  const concealed = {
    0: { kind: 'fight_start', cards: [{ card: AEGIS, maxHealth: 600 }] },
    1: {
      kind: 'concealment_started',
      name: 'Marche Fantôme',
      card: AEGIS,
    },
  };

  it('holds the concealment from the fight start', () => {
    expect(finalState(concealed, 'aegis').concealment).toEqual({
      name: 'Marche Fantôme',
      turns: undefined,
    });
  });

  it('clears the concealment when it ends', () => {
    const steps = {
      ...concealed,
      2: {
        kind: 'concealment_ended',
        name: 'Marche Fantôme',
        card: AEGIS,
        reason: 'attacked',
      },
    };

    expect(finalState(steps, 'aegis').concealment).toBeNull();
  });
});

describe('protection', () => {
  const started = {
    1: hit(AEGIS, 100, 500),
    2: hit(BAROS, 100, 500),
    3: {
      kind: 'protection_started',
      name: 'Gardien Éternel',
      card: AEGIS,
      protectedCard: BAROS,
      remainingTurns: 2,
    },
  };

  it('records who the guardian covers', () => {
    expect(finalState(started, 'aegis').protecting).toEqual({
      name: 'Gardien Éternel',
      target: 'Baros',
      turns: 2,
    });
  });

  it('clears the protection when it ends', () => {
    const steps = {
      ...started,
      4: { kind: 'protection_ended', card: AEGIS, protectedCard: BAROS },
    };

    expect(finalState(steps, 'aegis').protecting).toBeNull();
  });

  it('registers a protected card never seen anywhere else', () => {
    const steps = {
      1: hit(AEGIS, 100, 500),
      2: {
        kind: 'protection_started',
        name: 'Gardien Éternel',
        card: AEGIS,
        protectedCard: BAROS,
        remainingTurns: 2,
      },
    };
    const { cardsMeta } = parseReport(steps);

    expect(cardsMeta.baros?.name).toBe('Baros');
  });
});

describe('weak point', () => {
  const revealed = (remainingTurns) => ({
    kind: 'weak_point_revealed',
    name: 'Marque Thermique',
    source: KAITO,
    card: AEGIS,
    remainingTurns,
  });

  it('holds the weak point on the card it was revealed on', () => {
    const steps = { 1: hit(AEGIS, 100, 500), 2: revealed(2) };

    expect(finalState(steps, 'aegis').weakPoints).toEqual({
      'Marque Thermique': 2,
    });
  });

  it('holds a weak point revealed without duration as never expiring', () => {
    const steps = { 1: hit(AEGIS, 100, 500), 2: revealed(undefined) };

    expect(finalState(steps, 'aegis').weakPoints).toEqual({
      'Marque Thermique': null,
    });
  });

  it('clears the weak point when it ends', () => {
    const steps = {
      1: hit(AEGIS, 100, 500),
      2: revealed(2),
      3: { kind: 'weak_point_ended', name: 'Marque Thermique', card: AEGIS, reason: 'expired' },
    };

    expect(finalState(steps, 'aegis').weakPoints).toEqual({});
  });

  it('clears the weak points of a dead card', () => {
    const steps = {
      1: hit(AEGIS, 100, 500),
      2: revealed(2),
      3: { kind: 'status_change', card: AEGIS, status: 'dead' },
    };

    expect(finalState(steps, 'aegis').weakPoints).toEqual({});
  });
});

describe('death', () => {
  it('clears the shield, the stance and the protection of a dead card', () => {
    const steps = {
      1: hit(AEGIS, 100, 500),
      2: {
        kind: 'shield_applied',
        source: AEGIS,
        targets: [{ target: AEGIS, points: 200 }],
      },
      3: {
        kind: 'stance_started',
        name: 'forteresse-des-ages',
        card: AEGIS,
        remainingTurns: 3,
      },
      4: { kind: 'status_change', card: AEGIS, status: 'dead' },
    };
    const aegis = finalState(steps, 'aegis');

    expect([aegis.shield, aegis.stance, aegis.protecting]).toEqual([
      null,
      null,
      null,
    ]);
  });
});

describe('bleed', () => {
  const bleeding = (stacks) => ({
    kind: 'status_change',
    card: AEGIS,
    status: 'bleed',
    stacks,
  });
  const tick = (remainingStacks, remainingTurns) => ({
    kind: 'state_effect',
    card: AEGIS,
    type: 'bleed',
    damage: 5,
    remainingHealth: 495,
    remainingTurns,
    remainingStacks,
  });

  it('records the stack count of the latest application', () => {
    const steps = { 1: hit(AEGIS, 100, 500), 2: bleeding(1), 3: bleeding(2) };

    expect(finalState(steps, 'aegis').bleedStacks).toBe(2);
  });

  it('follows the stacks left after a tick', () => {
    const steps = { 1: hit(AEGIS, 100, 500), 2: bleeding(3), 3: tick(1, 2) };

    expect(finalState(steps, 'aegis').bleedStacks).toBe(1);
  });

  it('clears the stacks once the bleed ends', () => {
    const steps = { 1: hit(AEGIS, 100, 500), 2: bleeding(1), 3: tick(0, 0) };

    expect(finalState(steps, 'aegis').bleedStacks).toBe(0);
  });

  describe('when a detonation consumes the stacks', () => {
    const detonated = {
      1: hit(AEGIS, 100, 500),
      2: bleeding(6),
      3: hit(AEGIS, 50, 450, { consumedBleedStacks: 6 }),
    };

    it('clears the stacks', () => {
      expect(finalState(detonated, 'aegis').bleedStacks).toBe(0);
    });

    it('drops the bleed status', () => {
      expect(finalState(detonated, 'aegis').statuses).not.toContain('bleed');
    });
  });
});

describe('fight start', () => {
  const opening = {
    0: {
      kind: 'fight_start',
      cards: [
        { card: AEGIS, maxHealth: 650 },
        { card: KAITO, maxHealth: 220 },
      ],
    },
    1: hit(AEGIS, 100, 550),
  };

  it('reads the maximum health of a card that is never hit', () => {
    expect(finalState(opening, 'kaito').maxHP).toBe(220);
  });

  it('starts that card at full health', () => {
    expect(finalState(opening, 'kaito').hp).toBe(220);
  });

  it('prefers the reported maximum over the first hit', () => {
    const steps = { ...opening, 1: hit(AEGIS, 100, 500) };

    expect(finalState(steps, 'aegis').maxHP).toBe(650);
  });

  it('lists a card that never appears in any other step', () => {
    expect(finalState({ 0: opening[0] }, 'kaito').name).toBe('Kaito');
  });

  it('is not replayed as an event', () => {
    expect(parseReport(opening).events.map((e) => e.kind)).toEqual(['attack']);
  });
});

describe('teams', () => {
  const P1_CARD = { id: '2', name: 'Aegis', deckIdentity: 'Alice-1' };
  const P2_CARD = { id: '1', name: 'Kaito', deckIdentity: 'Bob-1' };
  const report = {
    0: {
      kind: 'fight_start',
      cards: [
        { card: P1_CARD, maxHealth: 500 },
        { card: P2_CARD, maxHealth: 500 },
      ],
    },
    1: {
      kind: 'attack',
      attacker: P2_CARD,
      damages: [{ defender: P1_CARD, damage: 10, remainingHealth: 490 }],
    },
  };

  it('puts the first player of the fight on the left side', () => {
    expect(parseReport(report).teams.A.name).toBe('Alice');
  });

  it('puts the second player of the fight on the right side', () => {
    expect(parseReport(report).teams.B.name).toBe('Bob');
  });
});

describe('revived', () => {
  const steps = {
    1: hit(AEGIS, 600, 0),
    2: { kind: 'status_change', card: AEGIS, status: 'dead' },
    3: {
      kind: 'revived',
      name: "Tempête de l'Empereur",
      source: BAROS,
      card: AEGIS,
      remainingHealth: 180,
    },
  };

  it('brings the card back to life', () => {
    expect(finalState(steps, 'aegis').dead).toBe(false);
  });

  it('gives it the health it came back with', () => {
    expect(finalState(steps, 'aegis').hp).toBe(180);
  });
});

describe('damage_shared', () => {
  it('lowers the health of the cards that carried a share', () => {
    const steps = {
      1: hit(BAROS, 0, 500),
      2: hit(AEGIS, 80, 520),
      3: {
        kind: 'damage_shared',
        name: 'Cercle de la Colonie',
        card: AEGIS,
        shares: [{ card: BAROS, damage: 5, remainingHealth: 495 }],
      },
    };

    expect(finalState(steps, 'baros').hp).toBe(495);
  });
});
