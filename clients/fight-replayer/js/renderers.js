import { ICON, STATUS_ICON, EVENT_COLOR } from './icons.js';
import { esc, elemBadge } from './utils.js';

export function buildLogItem(ev, i, teamBName) {
  const { icon } = describeEvent(ev, teamBName);
  const label = esc(ev.name || ev.kind);
  return `
    <div class="log-item" data-step="${i + 1}">
      <div class="log-item__step">#${ev._step}</div>
      <div class="log-item__icon">${icon}</div>
      <div class="log-item__label">${label}</div>
    </div>`;
}

export function buildCardPanel(card, isTeamA, isActive) {
  const teamColor = isTeamA ? 'var(--hero)' : 'var(--boss)';
  const nameColor = isTeamA ? 'var(--hero-text)' : 'var(--boss-text)';
  const glowColor = isTeamA ? 'var(--hero-glow)' : 'var(--boss-glow)';
  const borderCol = isActive ? teamColor : 'var(--border)';
  const shadow = isActive ? `0 0 12px ${glowColor}` : 'none';

  const pct = Math.max(0, Math.min(1, card.hp / card.maxHP));
  const hpCol =
    pct > 0.6 ? 'var(--hp-hi)' : pct > 0.3 ? 'var(--hp-mid)' : 'var(--hp-lo)';

  const statusesHtml = card.statuses.length
    ? `<div class="card-panel__statuses">
        ${card.statuses
          .map(
            (s) =>
              `<span class="status-badge">${STATUS_ICON[s] ?? '⚡'} ${esc(s)}${s === 'bleed' && card.bleedStacks ? ` ×${card.bleedStacks}` : ''}</span>`,
          )
          .join('')}
      </div>`
    : '';

  const buffsHtml = card.buffs.length
    ? `<div class="card-panel__buffs">
        ${card.buffs
          .slice(-3)
          .map(
            (b) =>
              `<div class="card-panel__buff-row">
            ↑ ${esc(b.kind)} +${b.value}${b.turns != null ? ` (${b.turns}T)` : ' (∞)'}
          </div>`,
          )
          .join('')}
      </div>`
    : '';

  const debuffsHtml = card.debuffs.length
    ? `<div class="card-panel__buffs">
        ${card.debuffs
          .slice(-3)
          .map(
            (b) =>
              `<div class="card-panel__debuff-row">
            ↓ ${esc(b.kind)} −${b.value}${b.turns != null ? ` (${b.turns}T)` : ''}
          </div>`,
          )
          .join('')}
      </div>`
    : '';

  const markEntries = Object.entries(card.marks ?? {}).filter(
    ([, stacks]) => stacks > 0,
  );
  const weakPointEntries = Object.entries(card.weakPoints ?? {});
  const marksHtml =
    markEntries.length || weakPointEntries.length
      ? `<div class="card-panel__marks">
        ${markEntries
          .map(
            ([type, stacks]) =>
              `<span class="mark-badge">${ICON.mark_applied} ${elemBadge(type)}×${stacks}</span>`,
          )
          .join('')}
        ${weakPointEntries
          .map(
            ([name, turns]) =>
              `<span class="weak-point-badge">${ICON.weak_point_revealed} ${esc(name)}${turns != null ? ` (${turns}T)` : ' (∞)'}</span>`,
          )
          .join('')}
      </div>`
      : '';

  const transformationHtml = card.transformation
    ? `<div class="card-panel__transformation">
        ${ICON.transformation_started} ${esc(card.transformation.name)}${
          card.transformation.turns != null
            ? ` (${card.transformation.turns}T)`
            : ''
        }
      </div>`
    : '';

  const stanceHtml = card.stance
    ? `<div class="card-panel__stance">
        ${ICON.stance_started} ${esc(card.stance.name)}${
          card.stance.turns != null ? ` (${card.stance.turns}T)` : ''
        }
      </div>`
    : '';

  const concealmentHtml = card.concealment
    ? `<div class="card-panel__concealment">
        ${ICON.concealment_started} ${esc(card.concealment.name)}${
          card.concealment.turns != null ? ` (${card.concealment.turns}T)` : ''
        }
      </div>`
    : '';

  const protectionHtml = card.protecting
    ? `<div class="card-panel__protection">
        ${ICON.protection_started} covers ${esc(card.protecting.target)}${
          card.protecting.turns != null ? ` (${card.protecting.turns}T)` : ''
        }
      </div>`
    : '';

  const shieldHtml = card.shield
    ? `<div class="card-panel__shield">${ICON.shield_applied} ${Math.round(card.shield.points)} shield</div>`
    : '';

  const hpHtml = !card.dead
    ? `
    <div class="hp-bar">
      <div class="hp-bar__info">
        <span class="mono" style="color:${hpCol}">${Math.round(card.hp)} / ${card.maxHP}</span>
        <span class="hp-bar__pct">${(pct * 100).toFixed(0)}%</span>
      </div>
      <div class="hp-bar__track">
        <div class="hp-bar__fill" style="width:${pct * 100}%;background:${hpCol}"></div>
      </div>
    </div>`
    : '';

  return `
    <div class="card-panel${card.dead ? ' card-panel--dead' : ''}"
         style="border-color:${borderCol};box-shadow:${shadow}">
      ${card.dead ? '<div class="card-panel__dead-icon">💀</div>' : ''}
      <div class="card-panel__name" style="color:${nameColor}">${esc(card.name)}</div>
      ${card.deckIdentity ? `<div class="card-panel__identity">${esc(card.deckIdentity)}</div>` : ''}
      ${hpHtml}
      ${shieldHtml}
      ${transformationHtml}
      ${stanceHtml}
      ${concealmentHtml}
      ${protectionHtml}
      ${marksHtml}
      ${statusesHtml}
      ${buffsHtml}
      ${debuffsHtml}
    </div>`;
}

export function buildEventCard(ev, teamBName) {
  if (!ev) {
    return `
      <div class="event-empty">
        <div class="event-empty__icon">⚡</div>
        <div>Press ▶ to start</div>
      </div>`;
  }

  const { icon, text, color } = describeEvent(ev, teamBName);
  let contentHtml = '';

  if (ev.kind === 'attack' || ev.kind === 'special_attack') {
    contentHtml = buildAttackDetail(ev);
  } else if (ev.kind === 'buff') {
    contentHtml = buildAlterationDetail(ev, 'buff');
  } else if (ev.kind === 'debuff') {
    contentHtml = buildAlterationDetail(ev, 'debuff');
  } else if (ev.kind === 'healing') {
    contentHtml = buildHealDetail(ev);
  } else if (ev.kind === 'shield_applied') {
    contentHtml = buildShieldAppliedDetail(ev);
  } else {
    const detail = buildGenericDetail(ev);
    if (detail)
      contentHtml = `<div class="event-detail-text mono">${detail}</div>`;
  }

  return `
    <div class="event-inner">
      <div class="event-header">
        <span class="event-icon">${icon}</span>
        <div class="event-heading">
          <div class="event-meta mono">EVENT #${ev._step} · ${esc(ev.kind.toUpperCase())}</div>
          <div class="event-title" style="color:${color ?? 'var(--text)'}">${esc(text)}</div>
        </div>
      </div>
      ${contentHtml}
    </div>`;
}

function buildAttackDetail(ev) {
  if (!ev.damages?.length) return '';

  const grouped = {};
  ev.damages.forEach((d, i) => {
    const key = d.defender?.id ?? i;
    if (!grouped[key]) {
      grouped[key] = {
        defender: d.defender,
        hits: [],
        dodge: false,
        critical: false,
        shieldAbsorbed: 0,
        consumedBleedStacks: 0,
        finalHP: d.remainingHealth,
      };
    }
    grouped[key].hits.push(d);
    grouped[key].finalHP = d.remainingHealth;
    grouped[key].shieldAbsorbed += d.shieldAbsorbed ?? 0;
    grouped[key].consumedBleedStacks += d.consumedBleedStacks ?? 0;
    if (d.dodge) grouped[key].dodge = true;
    if (d.isCritical) grouped[key].critical = true;
  });

  const rows = Object.values(grouped)
    .map((g) => {
      const totalDmg = g.hits.reduce((s, h) => s + (h.damage ?? 0), 0);
      const multiHit = g.hits.length > 1;

      const tags = [
        g.dodge
          ? `<span class="attack-target__tag attack-target__tag--dodge">DODGED</span>`
          : '',
        g.critical
          ? `<span class="attack-target__tag attack-target__tag--crit">CRIT!</span>`
          : '',
        multiHit
          ? `<span class="attack-target__tag">${g.hits.length} hits</span>`
          : '',
        g.shieldAbsorbed > 0
          ? `<span class="attack-target__tag attack-target__tag--shield">${ICON.shield_applied} ${Math.round(g.shieldAbsorbed)} absorbed</span>`
          : '',
        g.consumedBleedStacks > 0
          ? `<span class="attack-target__tag">${ICON.bleed} ${g.consumedBleedStacks} stacks consumed</span>`
          : '',
      ]
        .filter(Boolean)
        .join('');

      const dmgClass =
        totalDmg > 0 ? 'attack-target__dmg--dealt' : 'attack-target__dmg--zero';

      let typesHtml = '';
      if (multiHit) {
        const byType = {};
        g.hits.forEach((h) => {
          const key = (h.kind ?? ['?']).join('+');
          byType[key] = byType[key] ?? {
            kinds: h.kind ?? [],
            count: 0,
            total: 0,
          };
          byType[key].count++;
          byType[key].total += h.damage ?? 0;
        });
        const breakdownRows = Object.entries(byType)
          .map(([, t]) => {
            const dmgCls =
              t.total > 0
                ? 'attack-breakdown-row__dmg--dealt'
                : 'attack-breakdown-row__dmg--zero';
            return `
          <div class="attack-breakdown-row">
            <span class="attack-breakdown-row__count">${t.count}×</span>
            ${t.kinds.map(elemBadge).join('')}
            <span class="attack-breakdown-row__dmg ${dmgCls}">
              ${t.total > 0 ? `−${t.total}` : '0 dmg'}
            </span>
          </div>`;
          })
          .join('');
        typesHtml = `<div class="attack-target__breakdown">${breakdownRows}</div>`;
      } else {
        const kinds = g.hits[0]?.kind ?? [];
        if (kinds.length) {
          typesHtml = `<div class="attack-target__types">${kinds.map(elemBadge).join('')}</div>`;
        }
      }

      return `
      <div class="attack-target">
        <div class="attack-target__row">
          <div class="attack-target__name-row">
            <span class="attack-target__name">${esc(g.defender?.name ?? '?')}</span>
            ${tags}
          </div>
          <div class="attack-target__dmg ${dmgClass}">
            ${totalDmg > 0 ? `−${totalDmg}` : '0'}
            <span class="attack-target__hp"> → ${(g.finalHP ?? 0).toFixed(1)} HP</span>
          </div>
        </div>
        ${typesHtml}
      </div>`;
    })
    .join('');

  return `<div class="attack-targets">${rows}</div>`;
}

function buildAlterationDetail(ev, type) {
  if (!ev.alterations?.length) return '';

  const cssClass = `detail-row--${type}`;
  const sign = type === 'buff' ? '+' : '−';

  const rows = ev.alterations
    .map((b) => {
      const turns = b.remainingTurns != null ? `(${b.remainingTurns}T)` : '(∞)';
      return `
      <div class="detail-row ${cssClass}">
        <span>${esc(b.target?.name)} ← ${esc(b.kind)}</span>
        <span>${sign}${b.value} ${turns}</span>
      </div>`;
    })
    .join('');

  return `<div class="detail-rows">${rows}</div>`;
}

function buildShieldAppliedDetail(ev) {
  if (!ev.targets?.length) return '';

  const rows = ev.targets
    .map((t) => `
      <div class="detail-row detail-row--buff">
        <span>${esc(t.target?.name)}</span>
        <span>${ICON.shield_applied} ${t.points} pts</span>
      </div>`)
    .join('');

  return `<div class="detail-rows">${rows}</div>`;
}

function buildHealDetail(ev) {
  if (!ev.heal?.length) return '';

  const rows = ev.heal
    .map(
      (h) => `
    <div class="detail-row detail-row--heal">
      <span>${esc(h.target?.name)}</span>
      <span>+${(h.healed ?? 0).toFixed(1)} → ${(h.remainingHealth ?? 0).toFixed(1)} HP</span>
    </div>`,
    )
    .join('');

  return `<div class="detail-rows">${rows}</div>`;
}

function buildGenericDetail(ev) {
  switch (ev.kind) {
    case 'state_effect':
      return `−${ev.damage} HP · ${ev.remainingTurns} turn(s) remaining${ev.remainingStacks !== undefined ? ` · ${ev.remainingStacks} stack(s)` : ''} · HP: ${(ev.remainingHealth ?? 0).toFixed(1)}`;
    case 'buff_expired':
    case 'debuff_expired': {
      const types = (ev.expired ?? []).map((e) => esc(e.kind)).join(', ');
      return `on ${esc(ev.card?.name)}: ${types}`;
    }
    case 'buff_removed':
    case 'debuff_removed':
      return (ev.removed ?? [])
        .map((r) => `${esc(r.kind)} from ${esc(r.target?.name)}`)
        .join(', ');
    case 'buff_transferred': {
      const types = (ev.alterations ?? []).map((a) => esc(a.kind)).join(', ');
      return `${esc(ev.source?.name)} hands ${types} to ${esc(ev.target?.name)}`;
    }
    case 'effect_removed':
      return (ev.removed ?? [])
        .map((r) => `${esc(r.effectType)} removed from ${esc(r.target?.name)}`)
        .join(', ');
    case 'targeting_override':
      return `${esc(ev.previousStrategy)} → ${esc(ev.newStrategy)}`;
    case 'targeting_reverted':
      return `${esc(ev.revertedStrategy)} → ${esc(ev.restoredStrategy)}`;
    case 'shield_broken':
    case 'shield_expired':
      return esc(ev.card?.name);
    case 'survived':
      return `${esc(ev.card?.name)} survived with 1 HP — skill: ${esc(ev.name ?? '?')}`;
    case 'executed':
      return `${esc(ev.attacker?.name)} executed ${esc(ev.card?.name)} — ${esc(ev.name ?? '?')}`;
    case 'damage_mitigated':
      return `${esc(ev.name ?? '?')} removed a share of the incoming hit on ${esc(ev.card?.name)}`;
    case 'stance_started':
      return `${esc(ev.name)} held for ${ev.remainingTurns} turn(s)`;
    case 'stance_ended':
      return `${esc(ev.card?.name)} leaves ${esc(ev.name)}`;
    case 'special_stance':
      return `${esc(ev.caster?.name)} enters a stance — energy ${ev.energy}`;
    case 'concealment_started':
      return ev.remainingTurns != null
        ? `${esc(ev.name)} hides ${esc(ev.card?.name)} for ${ev.remainingTurns} turn(s)`
        : `${esc(ev.name)} hides ${esc(ev.card?.name)} until it strikes`;
    case 'concealment_ended':
      return ev.reason === 'attacked'
        ? `${esc(ev.card?.name)} strikes and leaves ${esc(ev.name)}`
        : `${esc(ev.card?.name)} leaves ${esc(ev.name)}`;
    case 'protection_started':
      return `${esc(ev.card?.name)} stands in front of ${esc(ev.protectedCard?.name)} for ${ev.remainingTurns} turn(s)`;
    case 'protection_ended':
      return `${esc(ev.card?.name)} steps away from ${esc(ev.protectedCard?.name)}`;
    case 'attack_intercepted':
      return `the hit was aimed at ${esc(ev.protectedCard?.name)} and resolved against ${esc(ev.card?.name)}`;
    case 'regenerated':
      return `+${(ev.healed ?? 0).toFixed(1)} HP → ${(ev.remainingHealth ?? 0).toFixed(1)} HP`;
    case 'mark_applied':
      return `${esc(ev.card?.name)} carries ${ev.stacks} ${esc(ev.damageType)} mark(s)`;
    case 'weak_point_revealed':
      return ev.remainingTurns != null
        ? `${esc(ev.source?.name)} reveals ${esc(ev.name)} on ${esc(ev.card?.name)} for ${ev.remainingTurns} turn(s)`
        : `${esc(ev.source?.name)} reveals ${esc(ev.name)} on ${esc(ev.card?.name)}`;
    case 'weak_point_ended':
      return `${esc(ev.name)} on ${esc(ev.card?.name)} ends (${esc(ev.reason)})`;
    case 'analysis_charged':
      return `${esc(ev.source?.name)} analyses ${esc(ev.card?.name)} — ${ev.charges} charge(s)`;
    case 'battlefield_started':
      return `${esc(ev.source?.name)} lays ${esc(ev.name)} for ${ev.remainingTurns} turn(s)`;
    case 'battlefield_extended':
      return `${esc(ev.name)} outlives ${esc(ev.source?.name)} by ${ev.extraTurns} turn(s)`;
    case 'battlefield_ended':
      return `${esc(ev.name)} leaves ${esc(ev.card?.name)}`;
    case 'revived':
      return `${esc(ev.card?.name)} comes back with ${(ev.remainingHealth ?? 0).toFixed(1)} HP`;
    case 'attack_empowered':
      return `${(ev.cards ?? []).map((c) => esc(c.name)).join(', ')} — next attack empowered`;
    case 'damage_shared':
      return (ev.shares ?? [])
        .map((s) => `${esc(s.card?.name)} −${(s.damage ?? 0).toFixed(1)} HP`)
        .join(', ');
    case 'energy_gained':
      return `+${ev.amount} energy → ${ev.energy}`;
    case 'action_failed':
      return `${esc(ev.card?.name)} is entangled and loses its action`;
    case 'energy_drained':
      return `${esc(ev.card?.name)} −${ev.amount} energy → ${ev.energy}`;
    case 'vulnerability_applied':
      return `${esc(ev.card?.name)} takes +${Math.round((ev.rate ?? 0) * 100)}% ${esc(ev.damageType)} damage for ${ev.remainingTurns} turn(s)`;
    case 'vulnerability_ended':
      return `${esc(ev.card?.name)} is no longer weak to ${esc(ev.damageType)}`;
    case 'support_blocked':
      return `${esc(ev.card?.name)} is cut off its allies support for ${ev.remainingTurns} turn(s)`;
    case 'support_block_ended':
      return `${esc(ev.card?.name)} receives support again`;
    case 'decoy_struck':
      return `A decoy of ${esc(ev.name)} takes the hit aimed at ${esc(ev.card?.name)} — ${ev.remainingDecoys} left`;
    case 'effect_cleansed':
      return `${esc(ev.source?.name)} cleanses ${esc(ev.effectType)} from ${esc(ev.card?.name)}`;
    case 'transformation_started':
      return `Transformed for ${ev.remainingTurns} turn(s)`;
    case 'transformation_ended':
      return ev.healthCost
        ? `${esc(ev.card?.name)} pays ${ev.healthCost} HP — ${(ev.remainingHealth ?? 0).toFixed(1)} HP left`
        : `${esc(ev.card?.name)} — no exhaustion cost`;
    case 'fight_end':
      return ev.winner ? `Winner: ${esc(ev.winner)}` : 'Draw';
    default:
      return null;
  }
}

export function describeEvent(ev, teamBName) {
  if (!ev)
    return { icon: ICON.start, text: 'Battle in progress…', color: null };

  switch (ev.kind) {
    case 'attack':
      return {
        icon: ICON.attack,
        text: `${ev.attacker?.name} — ${ev.name ?? 'Attack'}`,
        color: EVENT_COLOR.attack,
      };
    case 'special_attack':
      return {
        icon: ICON.special_attack,
        text: `${ev.attacker?.name} — ${ev.name ?? 'Special'} (SPECIAL)`,
        color: EVENT_COLOR.special_attack,
      };
    case 'special_stance':
      return {
        icon: ICON.special_stance,
        text: `${ev.caster?.name} — ${ev.name ?? 'Special'} (SPECIAL)`,
        color: EVENT_COLOR.special_stance,
      };
    case 'healing':
      return {
        icon: ICON.healing,
        text: `${ev.source?.name} — ${ev.name ?? 'Healing'}`,
        color: EVENT_COLOR.healing,
      };
    case 'buff':
      return {
        icon: ICON.buff,
        text: `${ev.source?.name} — ${ev.name ?? 'Buff'}`,
        color: EVENT_COLOR.buff,
      };
    case 'debuff':
      return {
        icon: ICON.debuff,
        text: `${ev.source?.name} — ${ev.name ?? 'Debuff'}`,
        color: EVENT_COLOR.debuff,
      };
    case 'buff_removed':
      return {
        icon: ICON.buff_removed,
        text: `Buff removed — ${ev.eventName ?? ''}`,
        color: EVENT_COLOR.buff_removed,
      };
    case 'debuff_removed':
      return {
        icon: ICON.debuff_removed,
        text: `Debuff removed — ${ev.eventName ?? ''}`,
        color: EVENT_COLOR.debuff_removed,
      };
    case 'buff_transferred':
      return {
        icon: ICON.buff_transferred,
        text: `${ev.source?.name} — ${ev.name ?? 'Buff transfer'}`,
        color: EVENT_COLOR.buff_transferred,
      };
    case 'buff_expired': {
      const types =
        (ev.expired ?? []).map((e) => e.kind).join(', ') || 'effect';
      return {
        icon: ICON.buff_expired,
        text: `Buff expired: ${types}`,
        color: EVENT_COLOR.buff_expired,
      };
    }
    case 'debuff_expired': {
      const types =
        (ev.expired ?? []).map((e) => e.kind).join(', ') || 'effect';
      return {
        icon: ICON.debuff_expired,
        text: `Debuff expired: ${types}`,
        color: EVENT_COLOR.debuff_expired,
      };
    }
    case 'status_change':
      if (ev.status === 'dead')
        return {
          icon: ICON.dead,
          text: `${ev.card?.name} eliminated`,
          color: '#f43f5e',
        };
      return {
        icon: STATUS_ICON[ev.status] ?? ICON.status_change,
        text: `${ev.card?.name} — ${ev.status}`,
        color: EVENT_COLOR.status_change,
      };
    case 'state_effect': {
      const col =
        EVENT_COLOR[`state_effect_${ev.type}`] ?? EVENT_COLOR.state_effect_freeze;
      return {
        icon: STATUS_ICON[ev.type] ?? ICON.state_effect,
        text: `${ev.card?.name} — ${ev.type} tick`,
        color: col,
      };
    }
    case 'targeting_override':
      return {
        icon: ICON.targeting_override,
        text: `${ev.source?.name} — ${ev.name ?? 'Targeting override'}`,
        color: EVENT_COLOR.targeting_override,
      };
    case 'targeting_reverted':
      return {
        icon: ICON.targeting_reverted,
        text: `Targeting reverted — ${ev.eventName ?? ''}`,
        color: EVENT_COLOR.targeting_reverted,
      };
    case 'effect_removed':
      return {
        icon: ICON.effect_removed,
        text: `Effects removed — ${ev.eventName ?? ''}`,
        color: EVENT_COLOR.effect_removed,
      };
    case 'shield_applied':
      return {
        icon: ICON.shield_applied,
        text: `${ev.source?.name} — ${ev.name ?? 'Shield'}`,
        color: EVENT_COLOR.shield_applied,
      };
    case 'shield_broken':
      return {
        icon: ICON.shield_broken,
        text: `${ev.card?.name} — Shield broken`,
        color: EVENT_COLOR.shield_broken,
      };
    case 'shield_expired':
      return {
        icon: ICON.shield_expired,
        text: `${ev.card?.name} — Shield expired`,
        color: EVENT_COLOR.shield_expired,
      };
    case 'survived':
      return {
        icon: ICON.survived,
        text: `${ev.card?.name} — Survived (${ev.name ?? 'Survive'})`,
        color: EVENT_COLOR.survived,
      };
    case 'executed':
      return {
        icon: ICON.executed,
        text: `${ev.card?.name} — Executed (${ev.name ?? 'Execution'})`,
        color: EVENT_COLOR.executed,
      };
    case 'damage_mitigated':
      return {
        icon: ICON.damage_mitigated,
        text: `${ev.card?.name} — Damage reduced (${ev.name ?? 'Reduction'})`,
        color: EVENT_COLOR.damage_mitigated,
      };
    case 'stance_started':
      return {
        icon: ICON.stance_started,
        text: `${ev.card?.name} — ${ev.name ?? 'Stance'} (STANCE)`,
        color: EVENT_COLOR.stance_started,
      };
    case 'stance_ended':
      return {
        icon: ICON.stance_ended,
        text: `${ev.card?.name} — ${ev.name ?? 'Stance'} over`,
        color: EVENT_COLOR.stance_ended,
      };
    case 'weak_point_revealed':
      return {
        icon: ICON.weak_point_revealed,
        text: `${ev.card?.name} — ${ev.name ?? 'Weak point'} revealed`,
        color: EVENT_COLOR.weak_point_revealed,
      };
    case 'weak_point_ended':
      return {
        icon: ICON.weak_point_ended,
        text: `${ev.card?.name} — ${ev.name ?? 'Weak point'} gone`,
        color: EVENT_COLOR.weak_point_ended,
      };
    case 'analysis_charged':
      return {
        icon: ICON.analysis_charged,
        text: `${ev.card?.name} — analysed ×${ev.charges}`,
        color: EVENT_COLOR.analysis_charged,
      };
    case 'battlefield_started':
      return {
        icon: ICON.battlefield_started,
        text: `${ev.source?.name} — ${ev.name ?? 'Battlefield'} (FIELD)`,
        color: EVENT_COLOR.battlefield_started,
      };
    case 'battlefield_extended':
      return {
        icon: ICON.battlefield_extended,
        text: `${ev.name ?? 'Battlefield'} — +${ev.extraTurns} turn(s)`,
        color: EVENT_COLOR.battlefield_extended,
      };
    case 'battlefield_ended':
      return {
        icon: ICON.battlefield_ended,
        text: `${ev.card?.name} — ${ev.name ?? 'Battlefield'} over`,
        color: EVENT_COLOR.battlefield_ended,
      };
    case 'revived':
      return {
        icon: ICON.revived,
        text: `${ev.card?.name} — revived by ${ev.source?.name}`,
        color: EVENT_COLOR.revived,
      };
    case 'attack_empowered':
      return {
        icon: ICON.attack_empowered,
        text: `${ev.name ?? 'Empowered'} — ${(ev.cards ?? []).length} card(s)`,
        color: EVENT_COLOR.attack_empowered,
      };
    case 'damage_shared':
      return {
        icon: ICON.damage_shared,
        text: `${ev.card?.name} — ${ev.name ?? 'Shared'} spreads the hit`,
        color: EVENT_COLOR.damage_shared,
      };
    case 'energy_gained':
      return {
        icon: ICON.energy_gained,
        text: `${ev.card?.name} — +${ev.amount} energy`,
        color: EVENT_COLOR.energy_gained,
      };
    case 'action_failed':
      return {
        icon: ICON.action_failed,
        text: `${ev.card?.name} — action failed`,
        color: EVENT_COLOR.action_failed,
      };
    case 'energy_drained':
      return {
        icon: ICON.energy_drained,
        text: `${ev.card?.name} — −${ev.amount} energy`,
        color: EVENT_COLOR.energy_drained,
      };
    case 'vulnerability_applied':
      return {
        icon: ICON.vulnerability_applied,
        text: `${ev.card?.name} — weak to ${ev.damageType}`,
        color: EVENT_COLOR.vulnerability_applied,
      };
    case 'vulnerability_ended':
      return {
        icon: ICON.vulnerability_ended,
        text: `${ev.card?.name} — ${ev.damageType} weakness over`,
        color: EVENT_COLOR.vulnerability_ended,
      };
    case 'support_blocked':
      return {
        icon: ICON.support_blocked,
        text: `${ev.card?.name} — support blocked`,
        color: EVENT_COLOR.support_blocked,
      };
    case 'support_block_ended':
      return {
        icon: ICON.support_block_ended,
        text: `${ev.card?.name} — support restored`,
        color: EVENT_COLOR.support_block_ended,
      };
    case 'decoy_struck':
      return {
        icon: ICON.decoy_struck,
        text: `${ev.card?.name} — ${ev.name ?? 'Decoy'} decoy struck`,
        color: EVENT_COLOR.decoy_struck,
      };
    case 'effect_cleansed':
      return {
        icon: ICON.effect_cleansed,
        text: `${ev.card?.name} — ${ev.effectType} cleansed`,
        color: EVENT_COLOR.effect_cleansed,
      };
    case 'concealment_started':
      return {
        icon: ICON.concealment_started,
        text: `${ev.card?.name} — ${ev.name ?? 'Concealment'} (HIDDEN)`,
        color: EVENT_COLOR.concealment_started,
      };
    case 'concealment_ended':
      return {
        icon: ICON.concealment_ended,
        text: `${ev.card?.name} — ${ev.name ?? 'Concealment'} over`,
        color: EVENT_COLOR.concealment_ended,
      };
    case 'protection_started':
      return {
        icon: ICON.protection_started,
        text: `${ev.card?.name} — ${ev.name ?? 'Protection'} covers ${ev.protectedCard?.name}`,
        color: EVENT_COLOR.protection_started,
      };
    case 'protection_ended':
      return {
        icon: ICON.protection_ended,
        text: `${ev.card?.name} — no longer covers ${ev.protectedCard?.name}`,
        color: EVENT_COLOR.protection_ended,
      };
    case 'attack_intercepted':
      return {
        icon: ICON.attack_intercepted,
        text: `${ev.card?.name} — took the hit for ${ev.protectedCard?.name}`,
        color: EVENT_COLOR.attack_intercepted,
      };
    case 'regenerated':
      return {
        icon: ICON.regenerated,
        text: `${ev.card?.name} — Regenerated`,
        color: EVENT_COLOR.regenerated,
      };
    case 'mark_applied':
      return {
        icon: ICON.mark_applied,
        text: `${ev.card?.name} — ${ev.damageType} mark ×${ev.stacks}`,
        color: EVENT_COLOR.mark_applied,
      };
    case 'transformation_started':
      return {
        icon: ICON.transformation_started,
        text: `${ev.card?.name} — ${ev.name ?? 'Transformation'} (TRANSFORMED)`,
        color: EVENT_COLOR.transformation_started,
      };
    case 'transformation_ended':
      return {
        icon: ICON.transformation_ended,
        text: `${ev.card?.name} — ${ev.name ?? 'Transformation'} over`,
        color: EVENT_COLOR.transformation_ended,
      };
    case 'fight_end': {
      const bossWins = ev.winner && ev.winner === teamBName;
      return {
        icon: ev.winner && !bossWins ? ICON.fight_end : ICON.fight_end_loss,
        text: `FIGHT END — ${ev.winner ? `${bossWins ? 'Defeat' : 'Victory'} — Winner: ${ev.winner}` : 'Draw'}`,
        color: bossWins ? '#f43f5e' : '#22c55e',
      };
    }
    default:
      return {
        icon: ICON.unknown,
        text: ev.kind ?? 'Unknown event',
        color: '#94a3b8',
      };
  }
}
