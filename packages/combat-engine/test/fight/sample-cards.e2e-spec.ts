import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const roster: any[] = JSON.parse(
  readFileSync(join(__dirname, '../../samples/cards.json'), 'utf-8'),
);

// The roster outgrew a deck (5 cards at most). The mirror match keeps the five
// cards these checks were written for: Selkhet's ultimate can wipe a team in
// one blow, leaving Aegis no time to show his kit. Selkhet, Vespera, Svana,
// Hyōki, Umiko, Lysandra, Sekhara and Vessia each fight in a deck of their own below.
const without = (...ids: string[]) =>
  roster.filter((card) => !ids.includes(card.id));
const sampleCards = without(
  'selkhet',
  'vespera',
  'svana',
  'hyoki',
  'umiko',
  'lysandra',
  'sekhara',
  'vessia',
);

// The decks fight with real dodges, criticals and probabilities: a fixed seed
// replays the same fights, so a check never depends on the draw
const SEED = 1;

const fight = (app: INestApplication, player1: object[], player2: object[]) =>
  request(app.getHttpServer())
    .post('/fight')
    .send({
      cardSelectorStrategy: 'player-by-player',
      seed: SEED,
      player1: { name: 'P1', deck: player1 },
      player2: { name: 'P2', deck: player2 },
    })
    .expect(200);

describe('samples/cards.json', () => {
  let app: INestApplication;
  let steps: any[];

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useLogger(false);
    await app.init();

    const response = await fight(app, sampleCards, sampleCards);
    steps = Object.values(response.body);
  });

  afterEach(async () => {
    await app.close();
  });

  // `all-owner-cards` targets the living cards, so what a team-wide shield
  // should cover depends on who is still standing when it lands, not on the
  // deck size. The sample deck fights itself with real dodges, criticals and
  // probabilities, so an ally can fall before the special is charged.
  const teamOf = (card: any) => card.deckIdentity.split('-')[0];

  function livingTeammatesAt(stepIndex: number, team: string): number {
    const fallen = new Set(
      steps
        .slice(0, stepIndex)
        .filter(
          (s) =>
            s.kind === 'status_change' &&
            s.status === 'dead' &&
            teamOf(s.card) === team,
        )
        .map((s) => s.card.deckIdentity),
    );

    return sampleCards.length - fallen.size;
  }

  it('is a deck the engine accepts and can fight with', () => {
    expect(steps.length).toBeGreaterThan(0);
  });

  it('lets Scythra make her targets bleed', () => {
    const bleeds = steps.filter(
      (s) => s.kind === 'status_change' && s.status === 'bleed',
    );

    expect(bleeds.length).toBeGreaterThan(0);
  });

  it('lets Kaito mark his target with soak', () => {
    const marks = steps.filter(
      (s) => s.kind === 'mark_applied' && s.damageType === 'WATER',
    );

    expect(marks.length).toBeGreaterThan(0);
  });

  it('lets Aegis shield his whole team with Forteresse des Âges', () => {
    const shields = steps.filter(
      (s) => s.kind === 'shield_applied' && s.name === 'Forteresse des Âges',
    );

    expect(shields.length).toBeGreaterThan(0);
  });

  it('shields every living card of the caster team at once', () => {
    const index = steps.findIndex(
      (s) => s.kind === 'shield_applied' && s.name === 'Forteresse des Âges',
    );
    const shield = steps[index];

    expect(shield.targets.length).toBe(
      livingTeammatesAt(index, teamOf(shield.source)),
    );
  });

  it('lets Aegis counter the card that hit him', () => {
    const counters = steps.filter(
      (s) => s.kind === 'attack' && s.name === 'Contre-attaque défensive',
    );

    expect(counters.length).toBeGreaterThan(0);
  });

  it('replaces the normal attack with Vagues de Pierre on its interval', () => {
    const waves = steps.filter(
      (s) => s.kind === 'attack' && s.name === 'Vagues de Pierre',
    );

    expect(waves.length).toBeGreaterThan(0);
  });

  it('keeps Endurance séculaire up while Aegis is above the threshold', () => {
    const buffs = steps.filter(
      (s) => s.kind === 'buff' && s.name === 'Endurance séculaire',
    );

    expect(buffs.length).toBeGreaterThan(0);
  });

  it('opens the Forteresse des Âges stance with the special', () => {
    const stances = steps.filter(
      (s) => s.kind === 'stance_started' && s.name === 'forteresse-des-ages',
    );

    expect(stances.length).toBeGreaterThan(0);
  });

  it('holds the counter attack back until the stance is open', () => {
    const firstStance = steps.findIndex((s) => s.kind === 'stance_started');
    const firstCounter = steps.findIndex(
      (s) => s.kind === 'attack' && s.name === 'Contre-attaque défensive',
    );

    expect(firstCounter).toBeGreaterThan(firstStance);
  });

  it('sends Aegis in front of the ally that dropped low', () => {
    const protections = steps.filter(
      (s) => s.kind === 'protection_started' && s.name === 'Gardien Éternel',
    );

    expect(protections.length).toBeGreaterThan(0);
  });

  it('hardens Aegis for the time he stands there', () => {
    const buffs = steps.filter(
      (s) =>
        s.kind === 'buff' && s.name === 'Gardien Éternel - Carapace ancestrale',
    );

    expect(buffs.length).toBeGreaterThan(0);
  });

  it('makes Aegis take a hit aimed at the ally he covers', () => {
    const intercepted = steps.filter((s) => s.kind === 'attack_intercepted');

    expect(intercepted.length).toBeGreaterThan(0);
  });

  it('shares his regeneration with the ally he covers', () => {
    const shared = steps.filter(
      (s) =>
        s.kind === 'healing' &&
        s.name === 'Gardien Éternel - Régénération partagée',
    );

    expect(shared.length).toBeGreaterThan(0);
  });
});

describe('samples/cards.json with Selkhet in a deck', () => {
  let app: INestApplication;
  let steps: any[];

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useLogger(false);
    await app.init();

    const response = await fight(
      app,
      without(
        'kaelion',
        'vespera',
        'svana',
        'hyoki',
        'umiko',
        'lysandra',
        'sekhara',
        'vessia',
      ),
      sampleCards,
    );
    steps = Object.values(response.body);
  });

  afterEach(async () => {
    await app.close();
  });

  it('is a deck the engine accepts and can fight with', () => {
    expect(steps[steps.length - 1].kind).toBe('fight_end');
  });

  // Every fight-start skill reports before the first action, in deck order
  it('lets Selkhet open the fight concealed', () => {
    const firstAction = steps.findIndex((s) =>
      ['attack', 'special_attack'].includes(s.kind),
    );

    expect(steps.slice(1, firstAction)).toContainEqual(
      expect.objectContaining({
        kind: 'concealment_started',
        name: 'Marche Fantôme',
      }),
    );
  });
});

describe('samples/cards.json with Vespera in a deck', () => {
  let app: INestApplication;
  let steps: any[];

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useLogger(false);
    await app.init();

    const response = await fight(
      app,
      without(
        'kaelion',
        'selkhet',
        'svana',
        'hyoki',
        'umiko',
        'lysandra',
        'sekhara',
        'vessia',
      ),
      sampleCards,
    );
    steps = Object.values(response.body);
  });

  afterEach(async () => {
    await app.close();
  });

  it('is a deck the engine accepts and can fight with', () => {
    expect(steps[steps.length - 1].kind).toBe('fight_end');
  });

  it('lets Vespera poison with her stings', () => {
    const venoms = steps.filter(
      (s) => s.kind === 'status_change' && s.status === 'poison',
    );

    expect(venoms.length).toBeGreaterThan(0);
  });
});

describe('samples/cards.json with Svana in a deck', () => {
  let app: INestApplication;
  let steps: any[];

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useLogger(false);
    await app.init();

    const response = await fight(
      app,
      without(
        'kaelion',
        'selkhet',
        'vespera',
        'hyoki',
        'umiko',
        'lysandra',
        'sekhara',
        'vessia',
      ),
      sampleCards,
    );
    steps = Object.values(response.body);
  });

  afterEach(async () => {
    await app.close();
  });

  it('is a deck the engine accepts and can fight with', () => {
    expect(steps[steps.length - 1].kind).toBe('fight_end');
  });

  it('lets Svana reveal weak points with her breath', () => {
    const revealed = steps.filter(
      (s) => s.kind === 'weak_point_revealed' && s.name === 'Marque Thermique',
    );

    expect(revealed.length).toBeGreaterThan(0);
  });
});

describe('samples/cards.json with Hyōki in a deck', () => {
  let app: INestApplication;
  let steps: any[];

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useLogger(false);
    await app.init();

    const response = await fight(
      app,
      without(
        'kaelion',
        'selkhet',
        'vespera',
        'svana',
        'umiko',
        'lysandra',
        'sekhara',
        'vessia',
      ),
      sampleCards,
    );
    steps = Object.values(response.body);
  });

  afterEach(async () => {
    await app.close();
  });

  it('is a deck the engine accepts and can fight with', () => {
    expect(steps[steps.length - 1].kind).toBe('fight_end');
  });

  it('lets Hyōki strengthen his team from the first step', () => {
    const spirit = steps.filter(
      (s) => s.kind === 'buff' && s.name === 'Esprit de Colonie',
    );

    expect(spirit.length).toBeGreaterThan(0);
  });
});

describe('samples/cards.json with Umiko in a deck', () => {
  let app: INestApplication;
  let steps: any[];

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useLogger(false);
    await app.init();

    const response = await fight(
      app,
      without(
        'kaelion',
        'selkhet',
        'vespera',
        'svana',
        'hyoki',
        'lysandra',
        'sekhara',
        'vessia',
      ),
      sampleCards,
    );
    steps = Object.values(response.body);
  });

  afterEach(async () => {
    await app.close();
  });

  it('is a deck the engine accepts and can fight with', () => {
    expect(steps[steps.length - 1].kind).toBe('fight_end');
  });

  it('lets Umiko whip her targets with water', () => {
    const whips = steps.filter(
      (s) => s.kind === 'attack' && s.name === 'Fouet des Marées',
    );

    expect(whips.length).toBeGreaterThan(0);
  });
});

describe('samples/cards.json with Lysandra in a deck', () => {
  let app: INestApplication;
  let steps: any[];

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useLogger(false);
    await app.init();

    const response = await fight(
      app,
      without(
        'kaelion',
        'selkhet',
        'vespera',
        'svana',
        'hyoki',
        'umiko',
        'sekhara',
        'vessia',
      ),
      sampleCards,
    );
    steps = Object.values(response.body);
  });

  afterEach(async () => {
    await app.close();
  });

  it('is a deck the engine accepts and can fight with', () => {
    expect(steps[steps.length - 1].kind).toBe('fight_end');
  });

  it('lets Lysandra strike with her sparks', () => {
    const sparks = steps.filter(
      (s) => s.kind === 'attack' && s.name === 'Étincelle de Chrysalide',
    );

    expect(sparks.length).toBeGreaterThan(0);
  });
});

describe('samples/cards.json with Sekhara in a deck', () => {
  let app: INestApplication;
  let steps: any[];

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useLogger(false);
    await app.init();

    const response = await fight(
      app,
      without(
        'kaelion',
        'selkhet',
        'vespera',
        'svana',
        'hyoki',
        'umiko',
        'lysandra',
        'vessia',
      ),
      sampleCards,
    );
    steps = Object.values(response.body);
  });

  afterEach(async () => {
    await app.close();
  });

  it('is a deck the engine accepts and can fight with', () => {
    expect(steps[steps.length - 1].kind).toBe('fight_end');
  });

  it('lets Sekhara strike with her solar claws', () => {
    const claws = steps.filter(
      (s) => s.kind === 'attack' && s.name === 'Griffes Solaires',
    );

    expect(claws.length).toBeGreaterThan(0);
  });
});

describe('samples/cards.json with Vessia in a deck', () => {
  let app: INestApplication;
  let steps: any[];

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useLogger(false);
    await app.init();

    const response = await fight(
      app,
      without(
        'kaelion',
        'selkhet',
        'vespera',
        'svana',
        'hyoki',
        'umiko',
        'lysandra',
        'sekhara',
      ),
      sampleCards,
    );
    steps = Object.values(response.body);
  });

  afterEach(async () => {
    await app.close();
  });

  it('is a deck the engine accepts and can fight with', () => {
    expect(steps[steps.length - 1].kind).toBe('fight_end');
  });

  it('lets Vessia strike with her muddy fangs', () => {
    const fangs = steps.filter(
      (s) => s.kind === 'attack' && s.name === 'Crocs Boueux',
    );

    expect(fangs.length).toBeGreaterThan(0);
  });
});
