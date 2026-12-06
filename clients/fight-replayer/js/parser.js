/**
 * Fight Replayer — Data Parser
 *
 * Transforms a raw fight-result JSON object into:
 *   - events[]     — sorted array of step objects
 *   - snapshots[]  — card-state after each event (index 0 = initial)
 *   - teams        — { A: { ids: Set, name }, B: { ids: Set, name } }; A is the
 *                    attacker (first player), shown on the left
 *   - cardsMeta    — { [id]: { id, name, deckIdentity } }
 */

// ── Card discovery helpers ─────────────────────────────────────

function registerCard(meta, c) {
  if (!c?.id || meta[c.id]) return;
  meta[c.id] = { id: c.id, name: c.name, deckIdentity: c.deckIdentity ?? '' };
}

function trackFirstHP(firstHP, card, remaining, damage) {
  if (!card?.id || firstHP[card.id] !== undefined) return;
  firstHP[card.id] = (remaining ?? 0) + (damage ?? 0);
}

/**
 * The engine opens the report with every card and its maximum health. Older
 * reports lack it, so a card is then sized from the first hit it takes.
 */
function readFightStart(fightStart, meta, firstHP) {
  fightStart?.cards.forEach(({ card, maxHealth }) => {
    registerCard(meta, card);
    firstHP[card.id] = maxHealth;
  });
}

function discoverCards(events, fightStart) {
  const meta = {};
  const firstHP = {};
  readFightStart(fightStart, meta, firstHP);

  events.forEach(ev => {
    registerCard(meta, ev.attacker);
    registerCard(meta, ev.source);
    registerCard(meta, ev.card);
    ev.damages?.forEach(d => {
      registerCard(meta, d.defender);
      trackFirstHP(firstHP, d.defender, d.remainingHealth, d.damage);
    });
    ev.heal?.forEach(h => registerCard(meta, h.target));
    ev.alterations?.forEach(b => registerCard(meta, b.target));
    ev.removed?.forEach(r => registerCard(meta, r.target));
    ev.targets?.forEach(t => registerCard(meta, t.target));
    registerCard(meta, ev.protectedCard);
    registerCard(meta, ev.target);
    if (ev.kind === 'state_effect') {
      trackFirstHP(firstHP, ev.card, ev.remainingHealth, ev.damage);
    }
  });

  return { meta, firstHP };
}

// ── Team detection ─────────────────────────────────────────────

/**
 * Team A is the attacker (first player), team B the defender. `fight_start`
 * lists the first player's cards first; an object key order cannot be trusted
 * for that, as integer-like ids are sorted.
 */
function orderedCardIds(cardsMeta, fightStart) {
  const declared = fightStart?.cards.map(({ card }) => card.id) ?? [];
  return [...new Set([...declared, ...Object.keys(cardsMeta)])];
}

function detectTeams(cardsMeta, events, fightStart) {
  const ids = orderedCardIds(cardsMeta, fightStart);

  // Strategy 1: group by deckIdentity prefix (strip trailing "-N" or " N")
  const groups = {};
  ids.forEach(id => {
    const identity = cardsMeta[id]?.deckIdentity;
    if (identity) {
      const base = identity.replace(/[-\s]\d+$/, '').trim() || identity;
      (groups[base] = groups[base] ?? []).push(id);
    }
  });

  const groupNames = Object.keys(groups);
  if (groupNames.length >= 2) {
    const nameA = groupNames[0];
    const nameB = groupNames.length === 2 ? groupNames[1] : groupNames.slice(1).join(' & ');
    const idsB = groupNames.slice(1).flatMap(n => groups[n]);
    return {
      A: { ids: new Set(groups[nameA]), name: nameA },
      B: { ids: new Set(idsB), name: nameB },
    };
  }

  // Strategy 2: attack-graph colouring (BFS)
  const teamA = new Set();
  const teamB = new Set();
  const visited = new Set();

  const firstAttack = events.find(e => e.kind === 'attack' || e.kind === 'special_attack');
  const seed = firstAttack?.attacker?.id;

  if (seed) {
    teamA.add(seed);
    visited.add(seed);
    const queue = [{ id: seed, side: teamA, other: teamB }];

    while (queue.length) {
      const { id, side, other } = queue.shift();
      events.forEach(ev => {
        if (ev.kind !== 'attack' && ev.kind !== 'special_attack') return;
        if (ev.attacker?.id === id) {
          ev.damages?.forEach(d => {
            const did = d.defender?.id;
            if (did && !visited.has(did)) {
              visited.add(did);
              other.add(did);
              queue.push({ id: did, side: other, other: side });
            }
          });
        }
      });
    }
  }

  ids.forEach(id => {
    if (!teamA.has(id) && !teamB.has(id)) teamA.add(id);
  });

  return {
    A: { ids: teamA, name: 'Team 1' },
    B: { ids: teamB, name: 'Team 2' },
  };
}

// ── State building ─────────────────────────────────────────────

function buildInitialState(cardsMeta, firstHP) {
  const state = {};
  Object.values(cardsMeta).forEach(c => {
    const maxHP = firstHP[c.id] ?? 1000;
    state[c.id] = {
      id: c.id,
      name: c.name,
      deckIdentity: c.deckIdentity,
      maxHP,
      hp: maxHP,
      statuses: [],     // active status names: ['burn', 'poison', 'stunt', ...]
      stateEffects: {}, // { [type]: remainingTurns }
      buffs: [],        // { kind, value, turns, name, powerId }
      debuffs: [],      // { kind, value, turns, name, powerId }
      shield: null,     // null | { points: number }
      marks: {},        // { [damageType]: stacks }
      weakPoints: {},   // { [name]: remainingTurns | null (never expires) }
      bleedStacks: 0,   // active bleed stacks
      transformation: null, // null | { name, turns }
      stance: null,     // null | { name, turns }
      concealment: null, // null | { name, turns } — out of the enemy sight
      protecting: null, // null | { name, target, turns } — ally this card covers
      dead: false,
    };
  });
  return state;
}

/**
 * Draws the shield buffer down by what a hit absorbed. The engine reports the
 * absorbed share per hit (`shieldAbsorbed`); without it the buffer stayed at
 * its applied value until it broke (issue #326). A depleted buffer is dropped
 * here rather than waiting for `shield_broken`, which only fires on the hit
 * that empties it.
 */
function drainShield(card, absorbed) {
  if (!absorbed || !card.shield) return;
  const points = card.shield.points - absorbed;
  card.shield = points > 0 ? { points } : null;
}

/** A detonation spends every stack of its target: the bleed is over. */
function clearBleed(card) {
  card.bleedStacks = 0;
  card.statuses = card.statuses.filter(s => s !== 'bleed');
  delete card.stateEffects.bleed;
}

function applyEvent(state, ev) {
  const get = id => state[id];

  switch (ev.kind) {
    case 'attack':
    case 'special_attack':
      ev.damages?.forEach(d => {
        const c = get(d.defender?.id);
        if (!c) return;
        c.hp = d.remainingHealth;
        drainShield(c, d.shieldAbsorbed);
        if (d.consumedBleedStacks) clearBleed(c);
      });
      break;

    case 'healing':
      ev.heal?.forEach(h => {
        const c = get(h.target?.id);
        if (c) c.hp = h.remainingHealth;
      });
      break;

    case 'state_effect': {
      const c = get(ev.card?.id);
      if (!c) break;
      c.hp = ev.remainingHealth;
      if (ev.type === 'bleed') c.bleedStacks = ev.remainingStacks ?? 0;
      if (ev.remainingTurns <= 0) {
        c.statuses = c.statuses.filter(s => s !== ev.type);
        delete c.stateEffects[ev.type];
      } else {
        c.stateEffects[ev.type] = ev.remainingTurns;
      }
      break;
    }

    case 'status_change': {
      const c = get(ev.card?.id);
      if (!c) break;
      if (ev.status === 'dead') {
        c.dead = true;
        c.hp = 0;
        c.buffs = [];
        c.debuffs = [];
        c.statuses = [];
        c.stateEffects = {};
        c.marks = {};
        c.weakPoints = {};
        c.bleedStacks = 0;
        c.transformation = null;
        c.stance = null;
        c.concealment = null;
        c.protecting = null;
        c.shield = null;
      } else {
        if (ev.status === 'bleed') c.bleedStacks = ev.stacks ?? 0;
        if (!c.statuses.includes(ev.status)) {
          c.statuses = [...c.statuses, ev.status];
        }
      }
      break;
    }

    case 'buff':
      ev.alterations?.forEach(b => {
        const c = get(b.target?.id);
        if (!c) return;
        c.buffs = [...c.buffs, {
          kind: b.kind,
          value: b.value,
          turns: b.remainingTurns,
          name: ev.name ?? '',
          powerId: ev.powerId ?? null,
        }];
      });
      break;

    case 'buff_transferred': {
      const from = get(ev.source?.id);
      const to = get(ev.target?.id);
      if (!to) break;
      const kinds = (ev.alterations ?? []).map(a => a.kind);
      if (from) from.buffs = from.buffs.filter(b => !kinds.includes(b.kind));
      to.buffs = [...to.buffs, ...(ev.alterations ?? []).map(a => ({
        kind: a.kind,
        value: a.value,
        turns: a.remainingTurns,
        name: ev.name ?? '',
        powerId: null,
      }))];
      break;
    }

    case 'debuff':
      ev.alterations?.forEach(b => {
        const c = get(b.target?.id);
        if (!c) return;
        c.debuffs = [...c.debuffs, {
          kind: b.kind,
          value: b.value,
          turns: b.remainingTurns,
          name: ev.name ?? '',
          powerId: ev.powerId ?? null,
        }];
      });
      break;

    case 'buff_expired': {
      const c = get(ev.card?.id);
      if (!c) break;
      (ev.expired ?? []).forEach(e => {
        const idx = c.buffs.findIndex(b => b.kind === e.kind);
        if (idx !== -1) c.buffs.splice(idx, 1);
      });
      break;
    }

    case 'debuff_expired': {
      const c = get(ev.card?.id);
      if (!c) break;
      (ev.expired ?? []).forEach(e => {
        const idx = c.debuffs.findIndex(b => b.kind === e.kind);
        if (idx !== -1) c.debuffs.splice(idx, 1);
      });
      break;
    }

    case 'buff_removed':
      (ev.removed ?? []).forEach(r => {
        const c = get(r.target?.id);
        if (!c) return;
        const idx = c.buffs.findIndex(b => b.kind === r.kind);
        if (idx !== -1) c.buffs.splice(idx, 1);
      });
      if (ev.powerId) {
        Object.values(state).forEach(c => {
          c.buffs = c.buffs.filter(b => b.powerId !== ev.powerId);
        });
      }
      break;

    case 'debuff_removed':
      (ev.removed ?? []).forEach(r => {
        const c = get(r.target?.id);
        if (!c) return;
        const idx = c.debuffs.findIndex(b => b.kind === r.kind);
        if (idx !== -1) c.debuffs.splice(idx, 1);
      });
      break;

    case 'effect_removed':
      (ev.removed ?? []).forEach(r => {
        const c = get(r.target?.id);
        if (!c) return;
        c.statuses = c.statuses.filter(s => s !== r.effectType);
        delete c.stateEffects[r.effectType];
        if (r.effectType === 'bleed') clearBleed(c);
      });
      if (ev.powerId) {
        Object.values(state).forEach(c => {
          c.buffs = c.buffs.filter(b => b.powerId !== ev.powerId);
        });
      }
      break;

    case 'shield_applied':
      ev.targets?.forEach(t => {
        const c = get(t.target?.id);
        if (!c) return;
        c.shield = { points: t.points };
      });
      break;

    case 'shield_broken': {
      const c = get(ev.card?.id);
      if (c) c.shield = null;
      break;
    }

    case 'shield_expired': {
      const c = get(ev.card?.id);
      if (c) c.shield = null;
      break;
    }

    // The attack step reports the health the hit left; the execution takes
    // the rest, unless a SURVIVE step right after holds the card at 1 HP.
    case 'executed': {
      const c = get(ev.card?.id);
      if (c) c.hp = 0;
      break;
    }

    case 'survived': {
      const c = get(ev.card?.id);
      if (c) c.hp = Math.max(c.hp, 1);
      break;
    }

    case 'mark_applied': {
      const c = get(ev.card?.id);
      if (c) c.marks = { ...c.marks, [ev.damageType]: ev.stacks };
      break;
    }

    case 'weak_point_revealed': {
      const c = get(ev.card?.id);
      if (c) c.weakPoints = { ...c.weakPoints, [ev.name]: ev.remainingTurns ?? null };
      break;
    }

    case 'weak_point_ended': {
      const c = get(ev.card?.id);
      if (c) delete c.weakPoints[ev.name];
      break;
    }

    case 'transformation_started': {
      const c = get(ev.card?.id);
      if (c) c.transformation = { name: ev.name, turns: ev.remainingTurns };
      break;
    }

    case 'transformation_ended': {
      const c = get(ev.card?.id);
      if (!c) break;
      c.transformation = null;
      if (ev.remainingHealth != null) c.hp = ev.remainingHealth;
      break;
    }

    case 'regenerated': {
      const c = get(ev.card?.id);
      if (c && ev.remainingHealth != null) c.hp = ev.remainingHealth;
      break;
    }

    case 'revived': {
      const c = get(ev.card?.id);
      if (!c) break;
      c.dead = false;
      c.hp = ev.remainingHealth;
      break;
    }

    case 'damage_shared':
      ev.shares?.forEach(share => {
        const c = get(share.card?.id);
        if (c) c.hp = share.remainingHealth;
      });
      break;

    case 'stance_started': {
      const c = get(ev.card?.id);
      if (c) c.stance = { name: ev.name, turns: ev.remainingTurns };
      break;
    }

    case 'stance_ended': {
      const c = get(ev.card?.id);
      if (c) c.stance = null;
      break;
    }

    case 'concealment_started': {
      const c = get(ev.card?.id);
      if (c) c.concealment = { name: ev.name, turns: ev.remainingTurns };
      break;
    }

    case 'concealment_ended': {
      const c = get(ev.card?.id);
      if (c) c.concealment = null;
      break;
    }

    case 'protection_started': {
      const c = get(ev.card?.id);
      if (c)
        c.protecting = {
          name: ev.name,
          target: ev.protectedCard?.name,
          turns: ev.remainingTurns,
        };
      break;
    }

    case 'protection_ended': {
      const c = get(ev.card?.id);
      if (c) c.protecting = null;
      break;
    }

    // targeting_override / targeting_reverted / attack_intercepted /
    // damage_mitigated report what happened around a hit; the hit itself
    // already carried the stat changes.
    default: break;
  }
}

// ── Public API ─────────────────────────────────────────────────

/**
 * Parse a raw fight-result JSON object.
 * @param {Object} rawJson — { "1": { kind, ... }, "2": { ... }, ... }
 * @returns {{ events, snapshots, teams, cardsMeta }}
 */
export function parseReport(rawJson) {
  const steps = Object.entries(rawJson)
    .sort(([a], [b]) => +a - +b)
    .map(([k, v]) => ({ _step: +k, ...v }));
  const fightStart = steps.find(s => s.kind === 'fight_start');
  const events = steps.filter(s => s !== fightStart);

  const { meta: cardsMeta, firstHP } = discoverCards(events, fightStart);
  const teams = detectTeams(cardsMeta, events, fightStart);

  // Build snapshot array: index 0 = before any event
  const snapshots = [];
  let cur = buildInitialState(cardsMeta, firstHP);
  snapshots.push(JSON.parse(JSON.stringify(cur)));

  events.forEach(ev => {
    cur = JSON.parse(JSON.stringify(cur));
    applyEvent(cur, ev);
    snapshots.push(JSON.parse(JSON.stringify(cur)));
  });

  return { events, snapshots, teams, cardsMeta };
}
