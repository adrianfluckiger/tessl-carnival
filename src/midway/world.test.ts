import { describe, expect, it } from 'vitest';
import {
  BOX_LINES,
  BOX_SPEED,
  BOX_TURN,
  boxSkaterAt,
  boothInReach,
  canStand,
  CONCERT_STAGE,
  concertCrowd,
  CROWD_SURF,
  createVisitors,
  crowdReach,
  createWalker,
  featureInReach,
  findPath,
  followPath,
  GRIND_BOX,
  HALFPIPE,
  halfpipeHeight,
  inputDirection,
  isBlocked,
  layoutMidway,
  pathToBooth,
  PLAYER_BOX_TIMES,
  PLAYER_HALFPIPE_LENGTH,
  PLAYER_HALFPIPE_TIMES,
  PLAYER_QUARTER_TIMES,
  PLAYER_RAIL_TIMES,
  PLAYER_SURF_LENGTH,
  PLAYER_SURF_TIMES,
  PLAYER_TRICK_LENGTH,
  playerTrickAt,
  PODIUM_BLOCKS,
  PODIUM_PUMP,
  PODIUM_SKATER,
  podiumLiftAt,
  podiumPose,
  type PodiumPt,
  POOL_AIR,
  POOL_LANES,
  POOL_RIDE,
  poolHeight,
  poolSkaterAt,
  PUNK_BEAT,
  QUARTER_AIR,
  QUARTER_PIPE,
  QUARTER_RIDE,
  QUARTER_TURN,
  quarterPipeHeight,
  quarterSkaterAt,
  RAIL_BOARD_TURN,
  RAIL_TIMES,
  railHeight,
  railSkaterAt,
  rockerAt,
  seededRandom,
  SKATE_REACH,
  skateFeatures,
  startTrick,
  strollTiles,
  SKATE_AIR,
  SKATE_RIDE,
  SKATE_POOL,
  SKATE_BRANDS,
  skaterAt,
  SPRAY_DROPS,
  SPRAY_FLIGHT,
  sprayArcAt,
  sprayDropsAt,
  STAIR_SET,
  stairSlopeHeight,
  TILE_H,
  TILE_W,
  toScreen,
  toTile,
  trickLength,
  trickPosition,
  updateTrick,
  updateVisitor,
  walk,
  type RailTrick,
} from './world';

describe('layoutMidway', () => {
  it('gives every game its own booth, nearest the gate first', () => {
    const map = layoutMidway(['water-cannon', 'ring-toss', 'hook-a-duck']);
    const open = map.booths.filter((b) => b.gameId);
    expect(open.map((b) => b.gameId)).toEqual(['water-cannon', 'ring-toss', 'hook-a-duck']);
    expect(open[0].y).toBeGreaterThan(open[2].y);
  });

  it('builds a booth only for each game, with no empty booths', () => {
    expect(layoutMidway(['water-cannon']).booths).toHaveLength(1);
    expect(layoutMidway([]).booths).toHaveLength(0);
  });

  it('leaves the ground across the avenue from the skating course open', () => {
    const map = layoutMidway([]);
    // The street course beside the booths: the stair set and the quarter pipe
    // level with it, not the second course up in the back corner.
    const stairs = map.props.find((p) => p.kind === 'stair-rail')!;
    const course = map.props.filter(
      (p) => (p.kind === 'quarter-pipe' || p.kind === 'stair-rail') && p.y + p.h > stairs.y,
    );
    const top = Math.min(...course.map((p) => p.y));
    const bottom = Math.max(...course.map((p) => p.y + p.h));
    const right = Math.max(...course.map((p) => p.x + p.w));
    for (const prop of map.props) {
      if (['billboard', 'skate-pool', 'podium'].includes(prop.kind)) continue;
      const level = prop.y < bottom && top < prop.y + prop.h;
      expect(level && prop.x >= right, `${prop.kind} at ${prop.x},${prop.y}`).toBe(false);
    }
    expect(map.props.some((p) => p.kind === 'cart' && p.y < bottom)).toBe(false);
  });

  it('grows the avenue as games are added', () => {
    const ids = Array.from({ length: 9 }, (_, i) => `game-${i}`);
    const small = layoutMidway(ids.slice(0, 1));
    const big = layoutMidway(ids);
    expect(big.booths.filter((b) => b.gameId)).toHaveLength(9);
    expect(big.height).toBeGreaterThan(small.height);
  });

  it('blocks booths and keeps the edge fenced', () => {
    const map = layoutMidway(['water-cannon']);
    const booth = map.booths[0];
    expect(isBlocked(map, booth.x, booth.y)).toBe(true);
    expect(isBlocked(map, 0, 5)).toBe(true);
    expect(isBlocked(map, map.width - 1, 5)).toBe(true);
    expect(isBlocked(map, -1, 0)).toBe(true);
  });

  it('puts the clown posse on the grass by the crossroads in front of the gate', () => {
    const map = layoutMidway(['water-cannon']);
    const posse = map.props.filter((p) => p.kind === 'posse');
    expect(posse).toHaveLength(1);
    const spot = posse[0];
    expect(map.ground[spot.y * map.width + spot.x]).toBe('grass');
    // Right beside where the avenue meets the cross path, south of it.
    expect(spot.x).toBe(map.avenueX + 2);
    expect(map.ground[(spot.y - 1) * map.width + spot.x]).toBe('path');
    expect(map.ground[spot.y * map.width + map.avenueX + 1]).toBe('path');
    for (const other of [...map.props, ...map.booths]) {
      if (other === spot) continue;
      const overlaps =
        other.x < spot.x + spot.w &&
        spot.x < other.x + other.w &&
        other.y < spot.y + spot.h &&
        spot.y < other.y + other.h;
      expect(overlaps).toBe(false);
    }
  });

  it('puts the concert stage by the gate, where the round tent stood', () => {
    const map = layoutMidway(['water-cannon']);
    expect(map.props.some((p) => (p.kind as string) === 'round-tent')).toBe(false);
    const stages = map.props.filter((p) => p.kind === 'stage');
    expect(stages).toHaveLength(1);
    const stage = stages[0];
    // Bottom left, just south of the cross path in front of the gate.
    expect(stage.x).toBe(2);
    expect(map.ground[(stage.y - 1) * map.width + stage.x]).toBe('path');
    expect(stage.y + stage.h).toBeLessThan(map.height - 1);
    expect(stage.h).toBe(CONCERT_STAGE.depth + CONCERT_STAGE.crowd);
    expect(isBlocked(map, stage.x, stage.y + stage.h - 1)).toBe(true);
    for (const other of [...map.props, ...map.booths]) {
      if (other === stage) continue;
      const overlaps =
        other.x < stage.x + stage.w &&
        stage.x < other.x + other.w &&
        other.y < stage.y + stage.h &&
        stage.y < other.y + other.h;
      expect(overlaps).toBe(false);
    }
  });

  it('puts the halfpipe in the back right corner, out of the way', () => {
    const map = layoutMidway(['water-cannon']);
    const pipes = map.props.filter((p) => p.kind === 'halfpipe' && p.variant === 0);
    expect(pipes).toHaveLength(1);
    const pipe = pipes[0];
    // Against the back hedge and the right hedge.
    expect(pipe.y).toBe(1);
    expect(pipe.x + pipe.w).toBe(map.width - 1);
    expect(pipe.w).toBe(HALFPIPE.length);
    expect(isBlocked(map, pipe.x, pipe.y)).toBe(true);
    for (const other of [...map.props, ...map.booths]) {
      if (other === pipe) continue;
      const overlaps =
        other.x < pipe.x + pipe.w &&
        pipe.x < other.x + other.w &&
        other.y < pipe.y + pipe.h &&
        pipe.y < other.y + other.h;
      expect(overlaps).toBe(false);
    }
  });

  it('puts the street skating course in the upper left, out of the way', () => {
    for (const games of [1, 5, 9]) {
      const map = layoutMidway(Array.from({ length: games }, (_, i) => `game-${i}`));
      const course = map.props.filter(
        (p) => (p.kind === 'quarter-pipe' && p.variant === 0) || p.kind === 'stair-rail',
      );
      expect(course.map((p) => p.kind).sort()).toEqual(['quarter-pipe', 'stair-rail']);
      const [quarter, stairs] = ['quarter-pipe', 'stair-rail'].map((kind) =>
        course.find((p) => p.kind === kind)!,
      );
      // The quarter pipe has its back to the left hedge, with the stairs beside it.
      expect(quarter.x).toBe(1);
      expect(quarter.w).toBe(QUARTER_PIPE.length);
      expect(stairs.x).toBeGreaterThanOrEqual(quarter.x + quarter.w);
      expect(stairs.w).toBe(STAIR_SET.length);
      // Up and to the left of the middle of the grounds, as they look on screen.
      const middle = toScreen(map.width / 2, map.height / 2);
      for (const part of course) {
        const centre = toScreen(part.x + part.w / 2, part.y + part.h / 2);
        // A much longer avenue moves the middle down the left side, level with the course.
        if (games <= 5) {
          expect(centre.x).toBeLessThan(middle.x);
          expect(centre.y).toBeLessThan(middle.y);
        }
        expect(part.x + part.w).toBeLessThanOrEqual(map.avenueX);
        expect(isBlocked(map, part.x, part.y)).toBe(true);
        for (const other of [...map.props, ...map.booths]) {
          if (other === part) continue;
          const overlaps =
            other.x < part.x + part.w &&
            part.x < other.x + other.w &&
            other.y < part.y + part.h &&
            part.y < other.y + other.h;
          expect(overlaps).toBe(false);
        }
      }
    }
  });

  it('builds a second course to the right of the street course, with concrete under both', () => {
    for (const games of [1, 5, 9]) {
      const map = layoutMidway(Array.from({ length: games }, (_, i) => `game-${i}`));
      const stairs = map.props.find((p) => p.kind === 'stair-rail')!;
      const quarters = map.props.filter((p) => p.kind === 'quarter-pipe');
      expect(quarters).toHaveLength(2);
      const second = quarters.find((p) => p.variant === 1)!;
      const boxes = map.props.filter((p) => p.kind === 'grind-box');
      expect(boxes).toHaveLength(1);
      const box = boxes[0];
      // The second quarter pipe has its back to the left hedge too, with the box beside it.
      expect(second.x).toBe(1);
      expect(box.x).toBeGreaterThanOrEqual(second.x + second.w);
      expect(box.w).toBe(GRIND_BOX.length);
      expect(box.x + box.w).toBeLessThanOrEqual(map.avenueX - 1);
      const centre = (p: { x: number; y: number; w: number; h: number }) =>
        toScreen(p.x + p.w / 2, p.y + p.h / 2);
      for (const part of [second, box]) {
        // To the right of the stair set, as it looks on screen.
        expect(centre(part).x).toBeGreaterThan(centre(stairs).x);
      }
      // Every tile under every street skating feature is concrete, and only those
      // and the gaps between them are.
      const features = map.props.filter((p) =>
        ['quarter-pipe', 'stair-rail', 'grind-box'].includes(p.kind),
      );
      expect(features).toHaveLength(4);
      for (const part of features) {
        for (let y = part.y; y < part.y + part.h; y++) {
          for (let x = part.x; x < part.x + part.w; x++) {
            expect(map.ground[y * map.width + x]).toBe('concrete');
          }
        }
      }
      for (const pad of map.pads) {
        expect(features.some((p) => p.x < pad.x + pad.w && pad.x < p.x + p.w)).toBe(true);
      }
      // Visitors stroll the paths, not the skate park.
      for (const tile of strollTiles(map)) {
        expect(map.ground[tile.y * map.width + tile.x]).toBe('path');
      }
    }
  });

  it('puts a second halfpipe by the gate, where the carousel used to be', () => {
    for (const count of [1, 4, 9]) {
      const map = layoutMidway(Array.from({ length: count }, (_, i) => `game-${i}`));
      const pipes = map.props.filter((p) => p.kind === 'halfpipe' && p.variant === 1);
      expect(pipes).toHaveLength(1);
      const pipe = pipes[0];
      // Bottom right, near the entrance, the same size as the one in the corner.
      expect(pipe.x).toBe(17);
      expect(pipe.y + pipe.h).toBeGreaterThan(map.height - 6);
      expect(pipe.w).toBe(HALFPIPE.length);
      expect(isBlocked(map, pipe.x, pipe.y)).toBe(true);
      for (const other of [...map.props, ...map.booths]) {
        if (other === pipe) continue;
        const overlaps =
          other.x < pipe.x + pipe.w &&
          pipe.x < other.x + other.w &&
          other.y < pipe.y + pipe.h &&
          pipe.y < other.y + other.h;
        expect(overlaps, `${'kind' in other ? other.kind : 'booth'}`).toBe(false);
      }
    }
  });

  it('has no carousel any more', () => {
    const map = layoutMidway(['water-cannon']);
    expect(map.props.some((p) => (p.kind as string) === 'carousel')).toBe(false);
  });

  it('puts the skate pool beside the booths on its own, with no billboard by it', () => {
    for (const games of [0, 5, 9]) {
      const map = layoutMidway(Array.from({ length: games }, (_, i) => `game-${i}`));
      const pools = map.props.filter((p) => p.kind === 'skate-pool');
      expect(pools).toHaveLength(1);
      const pool = pools[0];
      expect(pool).toMatchObject({ x: 18, y: 9 });
      expect(pool.w).toBe(SKATE_POOL.length + 2 * SKATE_POOL.rim);
      expect(pool.h).toBe(SKATE_POOL.width + 2 * SKATE_POOL.rim);
      expect(isBlocked(map, pool.x, pool.y)).toBe(true);
      const billboard = map.props.find((p) => p.kind === 'billboard')!;
      expect(billboard.y + billboard.h).toBeLessThan(pool.y - 1);
      for (const other of [...map.props, ...map.booths]) {
        if (other === pool) continue;
        const overlaps =
          other.x < pool.x + pool.w &&
          pool.x < other.x + other.w &&
          other.y < pool.y + pool.h &&
          pool.y < other.y + other.h;
        expect(overlaps).toBe(false);
      }
    }
  });

  it('puts the skate contest podium on the grass between the stair set and the pool', () => {
    for (const games of [0, 1, 4, 9, 15]) {
      const map = layoutMidway(Array.from({ length: games }, (_, i) => `game-${i}`));
      const podiums = map.props.filter((p) => p.kind === 'podium');
      expect(podiums).toHaveLength(1);
      const podium = podiums[0];
      expect(podium.w * podium.h).toBe(PODIUM_BLOCKS.length);
      const stairs = map.props.find((p) => p.kind === 'stair-rail')!;
      const pool = map.props.find((p) => p.kind === 'skate-pool')!;
      // Across from the stair set, level with it and the pool.
      expect(podium.x).toBeGreaterThanOrEqual(stairs.x + stairs.w);
      expect(podium.x + podium.w).toBeLessThanOrEqual(pool.x);
      expect(podium.y).toBeGreaterThanOrEqual(Math.min(stairs.y, pool.y));
      expect(podium.y + podium.h).toBeLessThanOrEqual(
        Math.max(stairs.y + stairs.h, pool.y + pool.h),
      );
      // Clear of the avenue, on grass, and blocked.
      expect(podium.x >= map.avenueX + 2 || podium.x + podium.w <= map.avenueX).toBe(true);
      for (let y = podium.y; y < podium.y + podium.h; y++) {
        for (let x = podium.x; x < podium.x + podium.w; x++) {
          expect(map.ground[y * map.width + x], `${games} games: ${x},${y}`).toBe('grass');
          expect(isBlocked(map, x, y)).toBe(true);
        }
      }
      for (const other of [...map.props, ...map.booths]) {
        if (other === podium) continue;
        const overlaps =
          other.x < podium.x + podium.w &&
          podium.x < other.x + other.w &&
          other.y < podium.y + podium.h &&
          podium.y < other.y + other.h;
        expect(overlaps, `${games} games: ${other.x},${other.y}`).toBe(false);
      }
    }
  });

  it('lets the player reach every booth from the gate', () => {
    const ids = Array.from({ length: 7 }, (_, i) => `game-${i}`);
    const map = layoutMidway(ids);
    expect(canStand(map, map.spawn.x, map.spawn.y)).toBe(true);
    for (const booth of map.booths) {
      const path = pathToBooth(map, map.spawn, booth);
      expect(path, `booth ${booth.index}`).toBeDefined();
      expect(boothInReach(map, path!.at(-1)!)).toBe(booth);
    }
  });

  it('never stacks booths and scenery on the same tile, however many games there are', () => {
    for (const count of [0, 1, 4, 9, 15]) {
      const map = layoutMidway(Array.from({ length: count }, (_, i) => `game-${i}`));
      const taken = new Set<string>();
      for (const thing of [...map.booths, ...map.props]) {
        for (let y = thing.y; y < thing.y + thing.h; y++) {
          for (let x = thing.x; x < thing.x + thing.w; x++) {
            expect(taken.has(`${x},${y}`), `${count} games: ${x},${y}`).toBe(false);
            expect(x > 0 && y > 0 && x < map.width - 1 && y < map.height - 1).toBe(true);
            taken.add(`${x},${y}`);
          }
        }
      }
    }
  });

  it('lines the back of the grounds with the billboard and a tent for each skate brand', () => {
    for (const games of [0, 1, 9]) {
      const map = layoutMidway(Array.from({ length: games }, (_, i) => `game-${i}`));
      const kinds = map.props.map((prop) => prop.kind);
      expect(kinds).not.toContain('big-top');
      expect(kinds).not.toContain('peaked-tent');
      const billboards = map.props.filter((p) => p.kind === 'billboard');
      const tents = map.props.filter((p) => p.kind === 'brand-tent');
      expect(billboards).toHaveLength(1);
      expect(tents.map((tent) => SKATE_BRANDS[tent.variant])).toEqual([...SKATE_BRANDS]);
      // The back grass, between the top course and the halfpipe in the corner.
      const box = map.props.find((p) => p.kind === 'grind-box')!;
      const halfpipe = map.props.find((p) => p.kind === 'halfpipe' && p.variant === 0)!;
      for (const prop of [...billboards, ...tents]) {
        expect(prop.y).toBeGreaterThanOrEqual(1);
        expect(prop.y + prop.h).toBeLessThanOrEqual(5);
        // A tile of grass between it and either skate feature, so their
        // skaters never ride into it.
        expect(prop.x).toBeGreaterThan(box.x + box.w);
        expect(prop.x + prop.w).toBeLessThan(halfpipe.x);
        for (let y = prop.y; y < prop.y + prop.h; y++) {
          for (let x = prop.x; x < prop.x + prop.w; x++) {
            expect(map.ground[y * map.width + x], `${prop.kind} at ${x},${y}`).toBe('grass');
          }
        }
      }
      // The tents stand in front of the billboard, so they don't hide it.
      for (const tent of tents) expect(tent.y).toBeGreaterThan(billboards[0].y + 1);
    }
  });

  it('keeps the avenue clear from the gate to the back of the grounds', () => {
    const map = layoutMidway(['water-cannon']);
    for (let y = 6; y < map.height - 1; y++) {
      expect(isBlocked(map, map.avenueX, y)).toBe(false);
      expect(isBlocked(map, map.avenueX + 1, y)).toBe(false);
    }
  });

  it('is the same on every visit', () => {
    expect(layoutMidway(['a'])).toEqual(layoutMidway(['a']));
  });
});

describe('isometric projection', () => {
  it('turns tiles into screen pixels and back', () => {
    expect(toScreen(1, 0)).toEqual({ x: 16, y: 8 });
    expect(toScreen(0, 1)).toEqual({ x: -16, y: 8 });
    const back = toTile(toScreen(3.25, 7.5).x, toScreen(3.25, 7.5).y);
    expect(back.x).toBeCloseTo(3.25);
    expect(back.y).toBeCloseTo(7.5);
  });

  it('walks up the screen when up is pressed', () => {
    const up = inputDirection(0, -1);
    const step = toScreen(up.x, up.y);
    expect(step.x).toBeCloseTo(0);
    expect(step.y).toBeLessThan(0);
    expect(Math.hypot(up.x, up.y)).toBeCloseTo(1);
    expect(inputDirection(0, 0)).toEqual({ x: 0, y: 0 });
  });
});

describe('walking', () => {
  it('moves freely across open ground', () => {
    const map = layoutMidway([]);
    const walker = createWalker(map.spawn);
    walk(map, walker, { x: 0, y: -1 }, 0.25);
    expect(walker.y).toBeCloseTo(map.spawn.y - 0.25 * 4.2);
    expect(walker.walking).toBe(true);
    expect(walker.facing).toBe('back');
  });

  it("can't walk through a booth", () => {
    const map = layoutMidway(['water-cannon']);
    const booth = map.booths[0];
    const walker = createWalker({ x: booth.x + 1, y: booth.y + booth.h + 0.5 });
    for (let i = 0; i < 60; i++) walk(map, walker, { x: 0, y: -1 }, 1 / 60);
    expect(walker.y).toBeGreaterThanOrEqual(booth.y + booth.h + 0.3 - 1e-9);
  });

  it('follows a path to the end', () => {
    const map = layoutMidway([]);
    const walker = createWalker(map.spawn);
    walker.path = findPath(map, walker, { x: map.avenueX, y: 5 })!;
    let done = false;
    for (let i = 0; i < 600 && !done; i++) done = followPath(walker, 1 / 30);
    expect(done).toBe(true);
    expect(walker.x).toBe(map.avenueX + 0.5);
    expect(walker.y).toBe(5.5);
  });
});

describe('findPath', () => {
  it('goes round booths rather than through them', () => {
    const map = layoutMidway(['water-cannon']);
    const booth = map.booths[0];
    const path = findPath(
      map,
      { x: booth.x - 0.5, y: booth.y + 1 },
      { x: booth.x + booth.w, y: booth.y + 1 },
    )!;
    expect(path).toBeDefined();
    for (const step of path)
      expect(isBlocked(map, Math.floor(step.x), Math.floor(step.y))).toBe(false);
  });

  it('gives up on tiles nobody can stand on', () => {
    const map = layoutMidway(['water-cannon']);
    const booth = map.booths[0];
    expect(findPath(map, map.spawn, { x: booth.x, y: booth.y })).toBeUndefined();
  });
});

describe('boothInReach', () => {
  it('finds the booth the player is standing at, and nothing out in the open', () => {
    const map = layoutMidway(['water-cannon']);
    const booth = map.booths[0];
    expect(boothInReach(map, { x: booth.x + 1, y: booth.y + booth.h + 0.5 })).toBe(booth);
    expect(boothInReach(map, map.spawn)).toBeUndefined();
  });
});

describe('visitors', () => {
  it('stroll the midway without walking into anything', () => {
    const map = layoutMidway(['water-cannon']);
    const random = seededRandom(1);
    const visitors = createVisitors(map, 5, random);
    for (let i = 0; i < 900; i++) {
      for (const visitor of visitors) updateVisitor(map, visitor, 1 / 30, random);
    }
    for (const visitor of visitors) {
      expect(isBlocked(map, Math.floor(visitor.x), Math.floor(visitor.y))).toBe(false);
      expect(visitor.stride).toBeGreaterThan(0);
    }
  });
});

describe('the halfpipe skater', () => {
  const { length, deck, height } = HALFPIPE;
  const cycle = 2 * (SKATE_RIDE + SKATE_AIR);

  it('shapes the pipe with a deck at each end and a flat bottom', () => {
    expect(halfpipeHeight(0)).toBe(height);
    expect(halfpipeHeight(deck)).toBe(height);
    expect(halfpipeHeight(length - deck)).toBe(height);
    expect(halfpipeHeight(length / 2)).toBe(0);
    expect(halfpipeHeight(deck + 0.3)).toBeGreaterThan(halfpipeHeight(deck + 0.6));
  });

  it('rides the surface between the lips', () => {
    for (let t = 0; t < SKATE_RIDE; t += 0.1) {
      const pose = skaterAt(t);
      expect(pose.trick).toBeUndefined();
      expect(pose.u).toBeGreaterThan(deck);
      expect(pose.u).toBeLessThan(length - deck);
      expect(pose.z).toBeCloseTo(halfpipeHeight(pose.u));
    }
    expect(skaterAt(SKATE_RIDE / 2).z).toBeCloseTo(0);
  });

  it('does a Christ air above the right lip', () => {
    const pose = skaterAt(SKATE_RIDE + SKATE_AIR / 2);
    expect(pose.trick).toBe('christ-air');
    expect(pose.u).toBeGreaterThan(length / 2);
    expect(pose.z).toBeCloseTo(height + HALFPIPE.air);
  });

  it('does a 360 flip above the left lip', () => {
    const pose = skaterAt(2 * SKATE_RIDE + SKATE_AIR + SKATE_AIR / 2);
    expect(pose.trick).toBe('360-flip');
    expect(pose.u).toBeLessThan(length / 2);
    expect(pose.z).toBeCloseTo(height + HALFPIPE.air);
  });

  it('turns round in the air and heads back the other way', () => {
    expect(skaterAt(0.1).dir).toBe(1);
    expect(skaterAt(SKATE_RIDE + SKATE_AIR * 0.9).dir).toBe(-1);
    expect(skaterAt(SKATE_RIDE + SKATE_AIR + 0.1).dir).toBe(-1);
    expect(skaterAt(cycle - 0.05).dir).toBe(1);
  });

  it('moves smoothly round the whole run, over and over', () => {
    let last = skaterAt(0);
    for (let t = 0.01; t < cycle * 2; t += 0.01) {
      const pose = skaterAt(t);
      expect(Math.abs(pose.u - last.u)).toBeLessThan(0.1);
      expect(Math.abs(pose.z - last.z)).toBeLessThan(2);
      last = pose;
    }
  });
});

describe('the halfpipe skaters by the gate', () => {
  const { length, height, air } = HALFPIPE;

  it('does the tricks they are given above each lip', () => {
    const right = skaterAt(SKATE_RIDE + SKATE_AIR / 2, ['kickflip', 'indy-grab']);
    expect(right.trick).toBe('kickflip');
    expect(right.u).toBeGreaterThan(length / 2);
    expect(right.z).toBeCloseTo(height + air);
    const left = skaterAt(2 * SKATE_RIDE + SKATE_AIR + SKATE_AIR / 2, ['method', 'shove-it']);
    expect(left.trick).toBe('shove-it');
    expect(left.u).toBeLessThan(length / 2);
    expect(left.z).toBeCloseTo(height + air);
  });

  it('rides the same line as the corner skater between tricks', () => {
    for (let t = 0; t < SKATE_RIDE; t += 0.1) {
      expect(skaterAt(t, ['method', 'shove-it'])).toEqual(skaterAt(t));
    }
  });
});

describe('the quarter pipe skater', () => {
  const { length, deck, height, air } = QUARTER_PIPE;
  const cycle = 2 * QUARTER_RIDE + QUARTER_AIR + QUARTER_TURN;

  it('shapes the pipe with a deck at the back, a ramp and a flat run out', () => {
    expect(quarterPipeHeight(0)).toBe(height);
    expect(quarterPipeHeight(deck)).toBe(height);
    expect(quarterPipeHeight(deck + 0.3)).toBeGreaterThan(quarterPipeHeight(deck + 0.6));
    expect(quarterPipeHeight(length)).toBe(0);
  });

  it('rides up the ramp to the lip on the surface', () => {
    for (let t = 0; t < QUARTER_RIDE; t += 0.1) {
      const pose = quarterSkaterAt(t);
      expect(pose.trick).toBeUndefined();
      expect(pose.dir).toBe(-1);
      expect(pose.u).toBeGreaterThan(deck);
      expect(pose.u).toBeLessThan(length);
      expect(pose.z).toBeCloseTo(quarterPipeHeight(pose.u));
    }
  });

  it('does a kickflip 180 above the lip, turning round to ride back down', () => {
    const pose = quarterSkaterAt(QUARTER_RIDE + QUARTER_AIR / 2);
    expect(pose.trick).toBe('kickflip-180');
    expect(pose.u).toBeLessThan(deck + 0.1);
    expect(pose.z).toBeCloseTo(height + air);
    expect(quarterSkaterAt(QUARTER_RIDE + 0.1).dir).toBe(-1);
    expect(quarterSkaterAt(QUARTER_RIDE + QUARTER_AIR - 0.1).dir).toBe(1);
    expect(quarterSkaterAt(QUARTER_RIDE + QUARTER_AIR + 0.1).dir).toBe(1);
  });

  it('kick turns at the end of the run out to face the ramp again', () => {
    expect(quarterSkaterAt(cycle - QUARTER_TURN + 0.1).dir).toBe(1);
    expect(quarterSkaterAt(cycle - 0.05).dir).toBe(-1);
    expect(quarterSkaterAt(cycle - 0.05).z).toBe(0);
  });

  it('moves smoothly round the whole run, over and over', () => {
    let last = quarterSkaterAt(0);
    for (let t = 0.01; t < cycle * 2; t += 0.01) {
      const pose = quarterSkaterAt(t);
      expect(Math.abs(pose.u - last.u)).toBeLessThan(0.1);
      expect(Math.abs(pose.z - last.z)).toBeLessThan(2);
      last = pose;
    }
  });
});

describe('the stair set skater', () => {
  const { deck, stairs, railY, bankY, height, rail } = STAIR_SET;
  const times = RAIL_TIMES;
  const cycle = Object.values(times).reduce((a, b) => a + b, 0);
  const sliding = times.approach + times.flip;

  it('slopes the stairs and the bank down from the deck to the ground', () => {
    expect(stairSlopeHeight(0)).toBe(height);
    expect(stairSlopeHeight(deck)).toBe(height);
    expect(stairSlopeHeight(deck + stairs / 2)).toBeCloseTo(height / 2);
    expect(stairSlopeHeight(deck + stairs)).toBe(0);
    expect(railHeight(deck + stairs)).toBe(rail);
  });

  it('360 flips off the deck onto the handrail', () => {
    const start = railSkaterAt(times.approach);
    expect(start.z).toBe(height);
    expect(start.u).toBeLessThan(deck);
    const pose = railSkaterAt(times.approach + times.flip / 2);
    expect(pose.trick).toBe('360-flip');
    expect(pose.z).toBeGreaterThan(railHeight(pose.u));
  });

  it('clears the handrail all the way onto it, from its front end', () => {
    for (let t = times.approach; t < sliding; t += 0.01) {
      const pose = railSkaterAt(t);
      // The handrail is drawn from just short of the deck's edge, at its top height there.
      if (pose.u < deck - 0.1) continue;
      expect(pose.z).toBeGreaterThanOrEqual(railHeight(Math.max(pose.u, deck)) - 0.5);
    }
  });

  it('has four stairs down from the deck', () => {
    expect(STAIR_SET.steps).toBe(4);
  });

  it('turns the board a quarter during the 360 flip, to land across the rail', () => {
    expect(railSkaterAt(times.approach / 2).boardTurn).toBe(0);
    expect(railSkaterAt(times.approach + times.flip / 2).boardTurn).toBeCloseTo(0.5);
    expect(railSkaterAt(sliding + 0.01).boardTurn).toBe(1);
  });

  it('boardslides down the handrail, with the board across it', () => {
    for (let t = sliding; t < sliding + times.slide; t += 0.1) {
      const pose = railSkaterAt(t);
      expect(pose.trick).toBe('boardslide');
      expect(pose.boardTurn).toBe(1);
      expect(pose.v).toBe(railY);
      expect(pose.u).toBeGreaterThan(deck);
      expect(pose.u).toBeLessThan(deck + stairs);
      expect(pose.z).toBeCloseTo(railHeight(pose.u));
      expect(pose.dir).toBe(1);
    }
    expect(railSkaterAt(sliding + times.slide * 0.9).z).toBeLessThan(railSkaterAt(sliding + 0.1).z);
  });

  it('turns the board back under them as they hop off the rail', () => {
    const hop = sliding + times.slide;
    expect(railSkaterAt(hop + times.hop / 2).boardTurn).toBeCloseTo(0.5);
    expect(railSkaterAt(hop + times.hop + 0.01).boardTurn).toBe(0);
  });

  it('rides back up the bank to the deck', () => {
    const start = sliding + times.slide + times.hop + times.bottomTurn;
    for (let t = start; t < start + times.bank; t += 0.1) {
      const pose = railSkaterAt(t);
      expect(pose.trick).toBeUndefined();
      expect(pose.v).toBe(bankY);
      expect(pose.dir).toBe(-1);
      expect(pose.z).toBeCloseTo(stairSlopeHeight(pose.u));
    }
  });

  it('moves smoothly round the whole run, over and over', () => {
    let last = railSkaterAt(0);
    for (let t = 0.01; t < cycle * 2; t += 0.01) {
      const pose = railSkaterAt(t);
      expect(Math.abs(pose.u - last.u)).toBeLessThan(0.1);
      expect(Math.abs(pose.v - last.v)).toBeLessThan(0.1);
      expect(Math.abs(pose.z - last.z)).toBeLessThan(2);
      expect(Math.abs(pose.boardTurn - last.boardTurn)).toBeLessThan(0.1);
      last = pose;
    }
  });
});

describe('skating the handrail', () => {
  const map = layoutMidway([]);
  const features = skateFeatures(map);
  const rail = features.find((f) => f.kind === 'stair-rail')!;
  const { x, y, w, h } = rail.props[0];
  const { deck, stairs, railY, height } = STAIR_SET;
  const times = PLAYER_RAIL_TIMES;
  const sliding = times.rideUp + times.setUp + times.pop;
  // Standing on the open ground just in front of the stair set.
  const beside = { x: x + w / 2, y: y + h + 0.5 };

  it('lists the stair set as a feature with three tricks', () => {
    expect(rail.props.map((p) => p.kind)).toEqual(['stair-rail']);
    expect(rail.tricks.map((m) => m.trick)).toEqual(['50-50', 'boardslide', 'lipslide']);
    expect(rail.tricks.map((m) => m.name)).toEqual(['50-50 grind', 'Boardslide', 'Lipslide']);
    expect(canStand(map, beside.x, beside.y)).toBe(true);
  });

  it('is in reach only when the player stands next to it', () => {
    expect(featureInReach(features, beside)).toBe(rail);
    expect(featureInReach(features, { x: x + w + SKATE_REACH - 0.1, y: y + 1 })).toBe(rail);
    expect(featureInReach(features, { x: x + w + SKATE_REACH + 0.2, y: y + 1 })).toBeUndefined();
    expect(featureInReach(features, map.spawn)).toBeUndefined();
  });

  it('rides up from where the player stood onto the deck', () => {
    const trick = startTrick(map, rail, 0, beside);
    const start = trickPosition(trick, 0);
    expect(start.x).toBeCloseTo(beside.x);
    expect(start.y).toBeCloseTo(beside.y);
    expect(playerTrickAt(trick, 0).z).toBe(0);
    const up = playerTrickAt(trick, times.rideUp);
    expect(up.z).toBe(height);
    expect(up.u).toBeLessThan(deck);
    expect(up.v).toBe(railY);
  });

  it('rides up on the ground and the bank, never through the stair set', () => {
    // In front, behind, past the bottom and down the left side.
    const starts = [
      beside,
      { x: x + 2, y: y - 0.5 },
      { x: x + w + 0.5, y: y + 2 },
      { x: x - 0.5, y: y + 2 },
    ];
    for (const from of starts) {
      expect(featureInReach(features, from)).toBe(rail);
      const trick = startTrick(map, rail, 0, from);
      let last = playerTrickAt(trick, 0);
      for (let t = 0; t <= times.rideUp; t += 0.01) {
        const pose = playerTrickAt(trick, t);
        const inside = pose.u >= 0 && pose.u <= w && pose.v >= 0 && pose.v <= h;
        expect(pose.z).toBeCloseTo(inside ? stairSlopeHeight(pose.u) : 0);
        expect(Math.abs(pose.u - last.u)).toBeLessThan(0.15);
        expect(Math.abs(pose.v - last.v)).toBeLessThan(0.15);
        expect(Math.abs(pose.z - last.z)).toBeLessThan(2);
        last = pose;
      }
    }
  });

  it('does each trick down the rail, with the board turned its own way', () => {
    rail.tricks.forEach((move, index) => {
      const trick = startTrick(map, rail, index, beside);
      expect(trick.trick).toBe(move.trick);
      for (let t = sliding + 0.01; t < sliding + times.slide; t += 0.1) {
        const pose = playerTrickAt(trick, t);
        expect(pose.trick).toBe(move.trick);
        expect(pose.boardTurn).toBe(RAIL_BOARD_TURN[move.trick as RailTrick]);
        expect(pose.v).toBe(railY);
        expect(pose.u).toBeGreaterThan(deck);
        expect(pose.u).toBeLessThan(deck + stairs);
        expect(pose.z).toBeCloseTo(railHeight(pose.u));
      }
    });
    expect(new Set(Object.values(RAIL_BOARD_TURN)).size).toBe(3);
  });

  it('clears the handrail all the way onto it', () => {
    const trick = startTrick(map, rail, 1, beside);
    for (let t = times.rideUp + times.setUp; t < sliding; t += 0.01) {
      const pose = playerTrickAt(trick, t);
      if (pose.u < deck - 0.1) continue;
      expect(pose.z).toBeGreaterThanOrEqual(railHeight(Math.max(pose.u, deck)) - 0.5);
    }
  });

  it('moves smoothly from start to landing', () => {
    const trick = startTrick(map, rail, 2, beside);
    let last = playerTrickAt(trick, 0);
    for (let t = 0.01; t <= PLAYER_TRICK_LENGTH; t += 0.01) {
      const pose = playerTrickAt(trick, t);
      expect(Math.abs(pose.u - last.u)).toBeLessThan(0.15);
      expect(Math.abs(pose.v - last.v)).toBeLessThan(0.15);
      expect(Math.abs(pose.z - last.z)).toBeLessThan(2);
      expect(Math.abs(pose.boardTurn - last.boardTurn)).toBeLessThan(0.1);
      last = pose;
    }
  });

  it('lands at the bottom on open ground and hands control back', () => {
    const trick = startTrick(map, rail, 0, beside);
    expect(canStand(map, trick.to.x, trick.to.y)).toBe(true);
    expect(trick.to.x).toBeGreaterThanOrEqual(x + deck + stairs);
    let done = false;
    let steps = 0;
    while (!done) {
      done = updateTrick(trick, 1 / 60);
      steps++;
    }
    expect(Math.abs(steps - PLAYER_TRICK_LENGTH * 60)).toBeLessThanOrEqual(1);
    expect(trick.t).toBe(PLAYER_TRICK_LENGTH);
    const end = trickPosition(trick);
    expect(end.x).toBeCloseTo(trick.to.x);
    expect(end.y).toBeCloseTo(trick.to.y);
    expect(playerTrickAt(trick).z).toBe(0);
  });

  it('takes the same time for every trick', () => {
    expect(PLAYER_TRICK_LENGTH).toBeCloseTo(Object.values(times).reduce((a, b) => a + b, 0));
    expect(PLAYER_TRICK_LENGTH).toBeGreaterThan(2);
    expect(PLAYER_TRICK_LENGTH).toBeLessThan(6);
  });

  it('lands on the nearest open ground when booths fill the run out', () => {
    const busy = layoutMidway(['a', 'b', 'c', 'd']);
    const feature = skateFeatures(busy)[0];
    const [prop] = feature.props;
    const trick = startTrick(busy, feature, 0, { x: prop.x + 2, y: prop.y + 4.5 });
    expect(canStand(busy, trick.to.x, trick.to.y)).toBe(true);
    // The roll out stays on the stair set's flat run out or on open ground.
    const rollOut = PLAYER_TRICK_LENGTH - times.rollOut;
    for (let t = rollOut; t <= PLAYER_TRICK_LENGTH; t += 0.01) {
      const at = trickPosition(trick, t);
      const tx = Math.floor(at.x);
      const ty = Math.floor(at.y);
      const onFeature =
        tx >= prop.x && tx < prop.x + prop.w && ty >= prop.y && ty < prop.y + prop.h;
      if (onFeature) expect(at.x - prop.x).toBeGreaterThanOrEqual(deck + stairs);
      else expect(isBlocked(busy, tx, ty)).toBe(false);
    }
  });
});

describe('skating the halfpipe by the gate', () => {
  const map = layoutMidway([]);
  const features = skateFeatures(map);
  const pipe = features.find((f) => f.kind === 'halfpipe')!;
  const [prop] = pipe.props;
  const { x, y, w, h } = prop;
  const { length, deck, height, air } = HALFPIPE;
  const times = PLAYER_HALFPIPE_TIMES;
  const flying = times.rideOver + times.climb + times.dropIn;
  // Standing on the open ground in front of its left half, and past its right end.
  const front = { x: x + 1, y: y + h + 0.5 };
  const pastRight = { x: x + w + 0.5, y: y + 2 };

  it('lists only the halfpipe by the gate, with three tricks', () => {
    const halfpipes = map.props.filter((p) => p.kind === 'halfpipe');
    expect(halfpipes).toHaveLength(2);
    expect(features.filter((f) => f.kind === 'halfpipe')).toHaveLength(1);
    // The one by the gate is the lower one, nearer the gate.
    expect(prop.y).toBe(Math.max(...halfpipes.map((p) => p.y)));
    expect(pipe.name).toBe('Halfpipe');
    expect(pipe.tricks.map((m) => m.trick)).toEqual(['frontside-air', 'kickflip', '540']);
    expect(pipe.tricks.map((m) => m.name)).toEqual(['Frontside air', 'Kickflip', '540']);
    expect(features[0].kind).toBe('stair-rail');
  });

  it('is in reach only when the player stands next to it', () => {
    expect(canStand(map, front.x, front.y)).toBe(true);
    expect(featureInReach(features, front)).toBe(pipe);
    expect(featureInReach(features, pastRight)).toBe(pipe);
    expect(featureInReach(features, { x: x - SKATE_REACH + 0.1, y: y + 2 })).toBe(pipe);
    expect(featureInReach(features, { x: x - SKATE_REACH - 0.2, y: y + 2 })).toBeUndefined();
    expect(featureInReach(features, map.spawn)).toBeUndefined();
    // The halfpipe in the back corner is not the player's.
    const corner = map.props.find((p) => p.kind === 'halfpipe' && p.variant === 0)!;
    expect(featureInReach(features, { x: corner.x + 2, y: corner.y + corner.h + 0.5 })).toBe(
      undefined,
    );
  });

  it('rides over on the ground to the nearer end and climbs onto its deck', () => {
    for (const [from, left] of [
      [front, true],
      [pastRight, false],
    ] as const) {
      const trick = startTrick(map, pipe, 0, from);
      const start = trickPosition(trick, 0);
      expect(start.x).toBeCloseTo(from.x);
      expect(start.y).toBeCloseTo(from.y);
      for (let t = 0; t <= times.rideOver; t += 0.01) {
        const pose = playerTrickAt(trick, t);
        expect(pose.z).toBe(0);
        // Never across the halfpipe itself.
        const inside = pose.u > 0 && pose.u < w && pose.v > 0 && pose.v < h;
        expect(inside).toBe(false);
      }
      const up = playerTrickAt(trick, times.rideOver + times.climb);
      expect(up.z).toBeCloseTo(height);
      if (left) expect(up.u).toBeLessThan(deck);
      else expect(up.u).toBeGreaterThan(length - deck);
    }
  });

  it('does each trick above the far lip, then lands back in the pipe', () => {
    pipe.tricks.forEach((move, index) => {
      const trick = startTrick(map, pipe, index, front);
      expect(trick.trick).toBe(move.trick);
      const before = playerTrickAt(trick, flying - 0.01);
      expect(before.trick).toBeUndefined();
      let top = 0;
      for (let t = flying + 0.01; t < flying + times.air; t += 0.01) {
        const pose = playerTrickAt(trick, t);
        expect(pose.trick).toBe(move.trick);
        expect(pose.u).toBeGreaterThan(length - deck - 0.1);
        expect(pose.z).toBeGreaterThan(halfpipeHeight(pose.u) - 0.5);
        top = Math.max(top, pose.z);
      }
      expect(top).toBeGreaterThan(height + air * 0.9);
      // Up the wall facing out, back down it facing in.
      expect(playerTrickAt(trick, flying + 0.1).dir).toBe(1);
      expect(playerTrickAt(trick, flying + times.air - 0.1).dir).toBe(-1);
      expect(playerTrickAt(trick, flying + times.air + 0.01).trick).toBeUndefined();
    });
  });

  it('moves smoothly from start to landing', () => {
    for (const from of [front, pastRight]) {
      const trick = startTrick(map, pipe, 2, from);
      let last = playerTrickAt(trick, 0);
      for (let t = 0.01; t <= PLAYER_HALFPIPE_LENGTH; t += 0.01) {
        const pose = playerTrickAt(trick, t);
        expect(Math.abs(pose.u - last.u)).toBeLessThan(0.15);
        expect(Math.abs(pose.v - last.v)).toBeLessThan(0.15);
        expect(Math.abs(pose.z - last.z)).toBeLessThan(2);
        last = pose;
      }
    }
  });

  it('lands on open ground by the end it climbed and hands control back', () => {
    for (const from of [front, pastRight]) {
      const trick = startTrick(map, pipe, 1, from);
      expect(canStand(map, trick.to.x, trick.to.y)).toBe(true);
      const left = from === front;
      if (left) expect(trick.to.x).toBeLessThan(x);
      else expect(trick.to.x).toBeGreaterThan(x + w);
      let done = false;
      let steps = 0;
      while (!done) {
        done = updateTrick(trick, 1 / 60);
        steps++;
      }
      expect(Math.abs(steps - PLAYER_HALFPIPE_LENGTH * 60)).toBeLessThanOrEqual(1);
      expect(trick.t).toBe(PLAYER_HALFPIPE_LENGTH);
      const end = trickPosition(trick);
      expect(end.x).toBeCloseTo(trick.to.x);
      expect(end.y).toBeCloseTo(trick.to.y);
      expect(playerTrickAt(trick).z).toBe(0);
    }
  });

  it('is drawn on the pipe only over its footprint, never riding the ground beside it', () => {
    // What `halfpipeRider` in render.ts checks before drawing the rider on the ramp.
    const onPipe = (pose: { u: number; v: number }, depth: number) =>
      pose.u >= 0 && pose.u <= length && pose.v >= 0 && pose.v <= depth;
    const busy = layoutMidway(['a', 'b', 'c', 'd']);
    const busyFeatures = skateFeatures(busy);
    const busyPipe = busyFeatures.find((f) => f.kind === 'halfpipe')!;
    const [busyProp] = busyPipe.props;
    const starts = (p: typeof prop) => [
      { x: p.x + 1, y: p.y + p.h + 0.5 },
      { x: p.x + p.w - 1, y: p.y + p.h + 0.5 },
      { x: p.x + p.w + 0.5, y: p.y + 2 },
      { x: p.x - SKATE_REACH + 0.1, y: p.y + 2 },
    ];
    for (const [m, all, feature, p] of [
      [map, features, pipe, prop],
      [busy, busyFeatures, busyPipe, busyProp],
    ] as const) {
      for (const from of starts(p)) {
        expect(featureInReach(all, from)).toBe(feature);
        let besideAlong = false;
        for (let t = 0; t <= PLAYER_HALFPIPE_LENGTH; t += 0.01) {
          const pose = playerTrickAt(startTrick(m, feature, 0, from), t);
          // On the ground in front, u alone would put them on the ramp.
          if (pose.z === 0 && pose.u >= 0 && pose.u <= length && !onPipe(pose, p.h))
            besideAlong = true;
          // On the ground, the shadow is never drawn raised onto the ramp.
          if (pose.z === 0 && onPipe(pose, p.h)) expect(halfpipeHeight(pose.u)).toBe(0);
        }
        if (from.y > p.y + p.h) expect(besideAlong).toBe(true);
      }
    }
  });

  it('takes the same time for every trick, a little longer than the handrail', () => {
    expect(PLAYER_HALFPIPE_LENGTH).toBeCloseTo(Object.values(times).reduce((a, b) => a + b, 0));
    pipe.tricks.forEach((_, index) => {
      expect(trickLength(startTrick(map, pipe, index, front))).toBe(PLAYER_HALFPIPE_LENGTH);
    });
    expect(trickLength(startTrick(map, features[0], 0, front))).toBe(PLAYER_TRICK_LENGTH);
    expect(times.air).toBe(SKATE_AIR);
    expect(PLAYER_HALFPIPE_LENGTH).toBeGreaterThan(PLAYER_TRICK_LENGTH);
    expect(PLAYER_HALFPIPE_LENGTH).toBeLessThan(7);
  });
});

describe('skating the quarter pipe and grind box', () => {
  const map = layoutMidway([]);
  const features = skateFeatures(map);
  const pair = features.find((f) => f.kind === 'quarter-box')!;
  const [quarter, box] = pair.props;
  // Standing on the open ground just in front of each of them, and beside the grind box's far end.
  const byQuarter = { x: quarter.x + quarter.w / 2, y: quarter.y + quarter.h + 0.5 };
  const byBox = { x: box.x + 4.5, y: box.y + box.h + 0.5 };
  const pastBox = { x: box.x + box.w + 0.5, y: box.y + 1.5 };
  const quarterLength = Object.values(PLAYER_QUARTER_TIMES).reduce((a, b) => a + b, 0);
  const boxLength = Object.values(PLAYER_BOX_TIMES).reduce((a, b) => a + b, 0);

  it('lists the second quarter pipe and the grind box as one feature with three tricks', () => {
    expect(quarter).toMatchObject({ kind: 'quarter-pipe', x: 1, y: 1, variant: 1 });
    expect(box).toMatchObject({ kind: 'grind-box', x: 3, y: 1 });
    expect(pair.tricks.map((m) => m.trick)).toEqual(['indy-grab', '50-50', 'manual']);
    expect(pair.tricks.map((m) => m.name)).toEqual(['Indy grab', '50-50 grind', 'Manual']);
    expect(pair.tricks.map((m) => m.on)).toEqual(['quarter-pipe', 'grind-box', 'grind-box']);
    // The first quarter pipe, on the street course, isn't one.
    expect(features.flatMap((f) => f.props).filter((p) => p.kind === 'quarter-pipe')).toEqual([
      quarter,
    ]);
    for (const at of [byQuarter, byBox, pastBox]) expect(canStand(map, at.x, at.y)).toBe(true);
  });

  it('is in reach next to either the quarter pipe or the grind box', () => {
    expect(featureInReach(features, byQuarter)).toBe(pair);
    expect(featureInReach(features, byBox)).toBe(pair);
    expect(featureInReach(features, pastBox)).toBe(pair);
    const below = quarter.y + quarter.h;
    expect(featureInReach(features, { x: 2, y: below + SKATE_REACH - 0.1 })).toBe(pair);
    expect(featureInReach(features, { x: 2, y: below + SKATE_REACH + 0.2 })).not.toBe(pair);
    expect(
      featureInReach(features, { x: box.x + box.w + SKATE_REACH + 0.2, y: 2 }),
    ).toBeUndefined();
    expect(featureInReach(features, map.spawn)).toBeUndefined();
  });

  it('does each trick on its own prop and lands on open ground', () => {
    pair.tricks.forEach((move, index) => {
      const trick = startTrick(map, pair, index, byBox);
      expect(trick.trick).toBe(move.trick);
      expect(trick.prop).toBe(index === 0 ? quarter : box);
      expect(canStand(map, trick.to.x, trick.to.y)).toBe(true);
    });
  });

  it('indy grabs above the quarter pipe lip, the way its skater does', () => {
    const trick = startTrick(map, pair, 0, byQuarter);
    const times = PLAYER_QUARTER_TIMES;
    const air = times.rideIn + times.setUp + times.up;
    const top = playerTrickAt(trick, air + times.air / 2);
    expect(top.trick).toBe('indy-grab');
    expect(top.u).toBeLessThan(QUARTER_PIPE.deck + 0.1);
    expect(top.v).toBe(quarter.h / 2);
    expect(top.z).toBeCloseTo(QUARTER_PIPE.height + QUARTER_PIPE.air);
    let tricks = 0;
    for (let t = 0; t <= quarterLength; t += 0.01) {
      const pose = playerTrickAt(trick, t);
      if (pose.trick) {
        tricks++;
        expect(t).toBeGreaterThanOrEqual(air - 1e-9);
        expect(t).toBeLessThanOrEqual(air + times.air + 1e-9);
      } else if (pose.u >= 0 && pose.u <= quarter.w && pose.v >= 0 && pose.v <= quarter.h) {
        // Never through the ramp: on its surface.
        expect(pose.z).toBeCloseTo(quarterPipeHeight(pose.u));
      } else expect(pose.z).toBe(0);
    }
    expect(tricks).toBeGreaterThan(0);
  });

  it('50-50 grinds the far coping and manuals the top of the grind box', () => {
    const times = PLAYER_BOX_TIMES;
    const along = times.rideIn + times.setUp;
    for (const [index, line] of [
      [1, 'grind'],
      [2, 'manual'],
    ] as const) {
      for (const from of [byBox, pastBox]) {
        const trick = startTrick(map, pair, index, from);
        const seen = new Set<string>();
        for (let t = 0; t <= boxLength; t += 0.01) {
          const pose = playerTrickAt(trick, t);
          const overBox =
            pose.u > GRIND_BOX.start + 0.01 &&
            pose.u < GRIND_BOX.end - 0.01 &&
            pose.v >= GRIND_BOX.far - 0.3 &&
            pose.v <= GRIND_BOX.near + 0.3;
          // Never through the box: on top of it or above it.
          if (overBox) expect(pose.z).toBeGreaterThanOrEqual(GRIND_BOX.height);
          if (pose.trick) seen.add(pose.trick);
          if (pose.trick === pair.tricks[index].trick) {
            expect(t).toBeGreaterThan(along);
            expect(t).toBeLessThan(along + times.pass);
            expect(pose.v).toBe(BOX_LINES[line]);
            expect(pose.z).toBe(GRIND_BOX.height);
            expect(pose.u).toBeGreaterThanOrEqual(GRIND_BOX.start);
            expect(pose.u).toBeLessThanOrEqual(GRIND_BOX.end);
          }
        }
        expect([...seen].sort()).toEqual([pair.tricks[index].trick, 'ollie'].sort());
      }
    }
  });

  it('moves smoothly from start to landing, and hands control back on time', () => {
    pair.tricks.forEach((_, index) => {
      for (const from of [byQuarter, byBox, pastBox]) {
        const trick = startTrick(map, pair, index, from);
        const length = trickLength(trick);
        expect(length).toBeCloseTo(index === 0 ? quarterLength : boxLength);
        expect(length).toBeGreaterThan(2);
        expect(length).toBeLessThan(6);
        const start = trickPosition(trick, 0);
        expect(start.x).toBeCloseTo(from.x);
        expect(start.y).toBeCloseTo(from.y);
        let last = playerTrickAt(trick, 0);
        for (let t = 0.01; t <= length; t += 0.01) {
          const pose = playerTrickAt(trick, t);
          expect(Math.abs(pose.u - last.u)).toBeLessThan(0.15);
          expect(Math.abs(pose.v - last.v)).toBeLessThan(0.15);
          expect(Math.abs(pose.z - last.z)).toBeLessThan(2);
          last = pose;
        }
        let done = false;
        let steps = 0;
        while (!done) {
          done = updateTrick(trick, 1 / 60);
          steps++;
        }
        expect(Math.abs(steps - length * 60)).toBeLessThanOrEqual(1.01);
        expect(trick.t).toBe(length);
        const end = trickPosition(trick);
        expect(end.x).toBeCloseTo(trick.to.x);
        expect(end.y).toBeCloseTo(trick.to.y);
        expect(playerTrickAt(trick).z).toBe(0);
      }
    });
  });

  it('rides round on open ground or the course, never through anything else', () => {
    // In front of the quarter pipe's ramp, as well as its run out.
    const byRamp = { x: quarter.x + 0.5, y: quarter.y + quarter.h + 0.5 };
    expect(canStand(map, byRamp.x, byRamp.y)).toBe(true);
    expect(featureInReach(features, byRamp)).toBe(pair);
    pair.tricks.forEach((_, index) => {
      for (const from of [byRamp, byQuarter, byBox, pastBox]) {
        const trick = startTrick(map, pair, index, from);
        for (let t = 0; t <= trickLength(trick); t += 0.01) {
          const at = trickPosition(trick, t);
          const tx = Math.floor(at.x);
          const ty = Math.floor(at.y);
          const onCourse = pair.props.some(
            (p) => tx >= p.x && tx < p.x + p.w && ty >= p.y && ty < p.y + p.h,
          );
          if (!onCourse) expect(isBlocked(map, tx, ty)).toBe(false);
          // Nor through the box on the grind box: on top of it or above it.
          const u = at.x - box.x;
          const v = at.y - box.y;
          const { start, end, far, near, height } = GRIND_BOX;
          if (u > start && u < end && v > far - 0.3 && v < near + 0.3) {
            expect(playerTrickAt(trick, t).z).toBeGreaterThanOrEqual(height);
          }
          // Nor through the quarter pipe's ramp: on its surface or above it.
          const qu = at.x - quarter.x;
          const qv = at.y - quarter.y;
          if (qu > 0 && qu < quarter.w && qv > 0 && qv < quarter.h) {
            expect(playerTrickAt(trick, t).z).toBeGreaterThanOrEqual(quarterPipeHeight(qu) - 0.01);
          }
        }
      }
    });
  });
});

describe('the second quarter pipe skater', () => {
  it('does an indy grab above the lip instead of a kickflip 180', () => {
    const pose = quarterSkaterAt(QUARTER_RIDE + QUARTER_AIR / 2, 'indy-grab');
    expect(pose.trick).toBe('indy-grab');
    expect(pose.z).toBeCloseTo(QUARTER_PIPE.height + QUARTER_PIPE.air);
    expect(quarterSkaterAt(QUARTER_RIDE / 2, 'indy-grab')).toEqual(
      quarterSkaterAt(QUARTER_RIDE / 2),
    );
  });
});

describe('the grind box skaters', () => {
  const { length, start, end, height, turn } = GRIND_BOX;
  const pass = (length - 2 * turn) / BOX_SPEED;
  const cycle = 2 * (pass + BOX_TURN);
  const lines = ['grind', 'manual', 'flat'] as const;

  it('rides three separate lines: the far coping, the top of the box and the flat in front', () => {
    expect(BOX_LINES.grind).toBe(GRIND_BOX.far);
    expect(BOX_LINES.manual).toBeGreaterThan(GRIND_BOX.far);
    expect(BOX_LINES.manual).toBeLessThan(GRIND_BOX.near);
    expect(BOX_LINES.flat).toBeGreaterThan(GRIND_BOX.near);
    expect(BOX_LINES.flat).toBeLessThan(GRIND_BOX.width);
  });

  it('50-50 grinds the coping and manuals the top, both ways along the box', () => {
    for (const line of ['grind', 'manual'] as const) {
      const tricks = new Set<string>();
      const dirs = new Set<number>();
      for (let t = 0; t < cycle; t += 0.01) {
        const pose = boxSkaterAt(t, line);
        if (pose.u > start + 0.01 && pose.u < end - 0.01) {
          // Never through the box: on top of it or above it.
          expect(pose.z).toBeGreaterThanOrEqual(height);
        }
        if (pose.trick === '50-50' || pose.trick === 'manual') {
          tricks.add(pose.trick);
          dirs.add(pose.dir);
          expect(pose.z).toBe(height);
          expect(pose.u).toBeGreaterThanOrEqual(start);
          expect(pose.u).toBeLessThanOrEqual(end);
        }
        if (pose.u < start - 0.9 || pose.u > end + 0.9) expect(pose.z).toBe(0);
      }
      expect([...tricks]).toEqual([line === 'grind' ? '50-50' : 'manual']);
      expect([...dirs].sort()).toEqual([-1, 1]);
    }
  });

  it('ollies up onto the box, clearing its edge', () => {
    const tricks = new Set<string>();
    for (let t = 0; t < cycle; t += 0.01) {
      const pose = boxSkaterAt(t, 'grind');
      if (pose.trick !== 'ollie') continue;
      tricks.add(pose.trick);
      expect(pose.u < start || pose.u > end).toBe(true);
      if (Math.abs(pose.u - start) < 0.15 || Math.abs(pose.u - end) < 0.15) {
        expect(pose.z).toBeGreaterThan(height);
      }
    }
    expect(tricks.has('ollie')).toBe(true);
  });

  it('kickflips along the flat, and pop shove-its on the way back', () => {
    const seen = new Map<string, number>();
    for (let t = 0; t < cycle; t += 0.01) {
      const pose = boxSkaterAt(t, 'flat');
      if (pose.trick) seen.set(pose.trick, pose.dir);
      else expect(pose.z).toBe(0);
    }
    expect(seen.get('kickflip')).toBe(1);
    expect(seen.get('shove-it')).toBe(-1);
  });

  it('kick turns at either end of the flat', () => {
    for (const line of lines) {
      for (let t = 0; t < cycle; t += 0.01) {
        const pose = boxSkaterAt(t, line);
        expect(pose.u).toBeGreaterThanOrEqual(turn - 1e-9);
        expect(pose.u).toBeLessThanOrEqual(length - turn + 1e-9);
      }
    }
  });

  it('moves smoothly round the whole run, over and over', () => {
    for (const line of lines) {
      let last = boxSkaterAt(0, line);
      for (let t = 0.01; t < cycle * 2; t += 0.01) {
        const pose = boxSkaterAt(t, line);
        expect(Math.abs(pose.u - last.u)).toBeLessThan(0.1);
        expect(Math.abs(pose.z - last.z)).toBeLessThan(2);
        last = pose;
      }
    }
  });
});

describe('the skate pool skaters', () => {
  const { length, depth, air } = SKATE_POOL;
  const cycle = 2 * (POOL_RIDE + POOL_AIR);

  it('sinks the bowl below the deck, with a flat floor and a wall at either end', () => {
    expect(poolHeight(0)).toBe(0);
    expect(poolHeight(length)).toBe(0);
    expect(poolHeight(length / 2)).toBe(-depth);
    expect(poolHeight(0.3)).toBeGreaterThan(poolHeight(0.6));
  });

  it('ride the surface of the bowl between the walls', () => {
    for (let t = 0; t < POOL_RIDE; t += 0.1) {
      const pose = poolSkaterAt(t, 'mctwist');
      expect(pose.trick).toBeUndefined();
      expect(pose.u).toBeGreaterThan(0);
      expect(pose.u).toBeLessThan(length);
      expect(pose.z).toBeCloseTo(poolHeight(pose.u));
    }
    expect(poolSkaterAt(POOL_RIDE / 2, 'mctwist').z).toBeCloseTo(-depth);
  });

  it('do their trick in the air above the coping at both ends, and land back in the bowl', () => {
    for (const trick of ['mctwist', 'method'] as const) {
      const right = poolSkaterAt(POOL_RIDE + POOL_AIR / 2, trick);
      expect(right.trick).toBe(trick);
      expect(right.u).toBeGreaterThan(length / 2);
      expect(right.z).toBeCloseTo(air);
      const left = poolSkaterAt(cycle - POOL_AIR / 2, trick);
      expect(left.trick).toBe(trick);
      expect(left.u).toBeLessThan(length / 2);
      // Landed, and riding back down into the bowl the other way.
      const landed = poolSkaterAt(POOL_RIDE + POOL_AIR + 0.3, trick);
      expect(landed.trick).toBeUndefined();
      expect(landed.dir).toBe(-1);
      expect(landed.z).toBeLessThan(0);
    }
  });

  it('ride two separate lanes across the bowl', () => {
    expect(POOL_LANES).toHaveLength(2);
    expect(POOL_LANES[0]).not.toBe(POOL_LANES[1]);
    for (const lane of POOL_LANES) {
      expect(lane).toBeGreaterThan(0);
      expect(lane).toBeLessThan(SKATE_POOL.width);
    }
  });

  it('move smoothly round the whole run, over and over', () => {
    let last = poolSkaterAt(0, 'method');
    for (let t = 0.01; t < cycle * 2; t += 0.01) {
      const pose = poolSkaterAt(t, 'method');
      expect(Math.abs(pose.u - last.u)).toBeLessThan(0.1);
      expect(Math.abs(pose.z - last.z)).toBeLessThan(2);
      last = pose;
    }
  });
});

describe('the crowd at the concert stage', () => {
  it('lands every move on the beat', () => {
    for (const beat of [0, 1, 5]) {
      const t = beat * PUNK_BEAT;
      expect(rockerAt(t, 'jump').z).toBeCloseTo(0);
      expect(rockerAt(t, 'headbang').nod).toBeCloseTo(1);
      expect(rockerAt(t, 'fist').hands).toBeCloseTo(1);
    }
  });

  it('jumps with their hands up between beats', () => {
    const pose = rockerAt(PUNK_BEAT / 2, 'jump');
    expect(pose.z).toBeGreaterThan(5);
    expect(pose.hands).toBeCloseTo(1);
    expect(rockerAt(PUNK_BEAT / 2, 'headbang').nod).toBeCloseTo(0);
  });

  it('lets a fan move a little off the beat', () => {
    expect(rockerAt(0, 'jump', PUNK_BEAT / 2).z).toBeCloseTo(rockerAt(PUNK_BEAT / 2, 'jump').z);
    expect(rockerAt(0, 'jump', 0.1).z).not.toBeCloseTo(rockerAt(0, 'jump').z);
  });

  it('keeps rocking smoothly, song after song', () => {
    for (const move of ['jump', 'headbang', 'fist'] as const) {
      let last = rockerAt(0, move);
      for (let t = 0.01; t < 10; t += 0.01) {
        const pose = rockerAt(t, move);
        expect(pose.z).toBeGreaterThanOrEqual(0);
        expect(pose.hands).toBeGreaterThanOrEqual(0);
        expect(pose.hands).toBeLessThanOrEqual(1);
        expect(pose.nod).toBeGreaterThanOrEqual(0);
        expect(pose.nod).toBeLessThanOrEqual(1);
        // Down is sudden on the beat, but never a teleport.
        expect(Math.abs(pose.z - last.z)).toBeLessThan(1);
        last = pose;
      }
    }
  });
});

describe('crowd surfing at the punk concert', () => {
  const map = layoutMidway([]);
  const features = skateFeatures(map);
  const crowd = features.find((f) => f.kind === 'crowd')!;
  const stage = map.props.find((p) => p.kind === 'stage')!;
  const area = concertCrowd(stage);
  const times = PLAYER_SURF_TIMES;
  const middle = area.y + area.h / 2;
  // Standing past the crowd's right end, past its left end, and in front of it.
  const right = { x: area.x + area.w + 0.5, y: middle };
  const left = { x: area.x - 0.5, y: middle };
  const front = { x: area.x + 1, y: area.y + area.h + 0.5 };

  const finish = (trick: ReturnType<typeof startTrick>) => {
    let steps = 0;
    while (!updateTrick(trick, 1 / 60)) steps++;
    return steps + 1;
  };

  it('lists the crowd in front of the stage as a feature with one move, to crowd surf', () => {
    expect(crowd.props).toEqual([stage]);
    expect(crowd.tricks.map((m) => m.trick)).toEqual(['crowd-surf']);
    expect(crowd.tricks.map((m) => m.name)).toEqual(['Crowd surf']);
    expect(area).toEqual({
      x: stage.x,
      y: stage.y + CONCERT_STAGE.depth,
      w: stage.w,
      h: CONCERT_STAGE.crowd,
    });
    for (const at of [right, left, front]) expect(canStand(map, at.x, at.y)).toBe(true);
  });

  it('is in reach next to the crowd, but not next to the stage behind it', () => {
    for (const at of [right, left, front]) expect(featureInReach(features, at)).toBe(crowd);
    expect(featureInReach(features, { x: area.x + area.w + SKATE_REACH - 0.1, y: middle })).toBe(
      crowd,
    );
    expect(
      featureInReach(features, { x: area.x + area.w + SKATE_REACH + 0.2, y: middle }),
    ).toBeUndefined();
    // Beside the deck and behind it, the band is in the way.
    expect(featureInReach(features, { x: stage.x + stage.w + 0.5, y: stage.y + 0.5 })).not.toBe(
      crowd,
    );
    expect(featureInReach(features, { x: stage.x + 2, y: stage.y - 0.5 })).not.toBe(crowd);
    expect(featureInReach(features, map.spawn)).toBeUndefined();
  });

  it('climbs up onto the nearer end, lies on the crowd across it, and is set down past the far end', () => {
    for (const [from, dir] of [
      [right, -1],
      [left, 1],
    ] as const) {
      const trick = startTrick(map, crowd, 0, from);
      expect(trick.trick).toBe('crowd-surf');
      expect(trickLength(trick)).toBe(PLAYER_SURF_LENGTH);
      const start = trickPosition(trick, 0);
      expect(start.x).toBeCloseTo(from.x);
      expect(start.y).toBeCloseTo(from.y);
      expect(playerTrickAt(trick, 0).z).toBe(0);
      // Passed along through the middle of the crowd, on the fans' hands.
      const surfing = times.climb;
      let last = trickPosition(trick, surfing);
      for (let t = surfing + 0.05; t < surfing + times.surf; t += 0.05) {
        const pose = playerTrickAt(trick, t);
        const at = trickPosition(trick, t);
        expect(pose.trick).toBe('crowd-surf');
        expect(pose.heading).toEqual({ x: dir, y: 0 });
        expect(at.y).toBeCloseTo(middle);
        expect(at.x).toBeGreaterThan(area.x);
        expect(at.x).toBeLessThan(area.x + area.w);
        expect(Math.sign(at.x - last.x)).toBe(dir);
        expect(pose.z).toBeGreaterThanOrEqual(CROWD_SURF.height);
        expect(pose.z).toBeLessThanOrEqual(CROWD_SURF.height + CROWD_SURF.bob);
        last = at;
      }
      // Set down on open ground past the far end.
      expect(canStand(map, trick.to.x, trick.to.y)).toBe(true);
      if (dir === 1) expect(trick.to.x).toBeGreaterThan(area.x + area.w);
      else expect(trick.to.x).toBeLessThan(area.x);
      expect(trick.to.y).toBeGreaterThan(area.y);
      expect(trick.to.y).toBeLessThan(area.y + area.h);
    }
  });

  it('crosses from front of the crowd to the end farther away', () => {
    const trick = startTrick(map, crowd, 0, front);
    expect(trick.to.x).toBeGreaterThan(area.x + area.w);
  });

  it('bobs on the beat while being passed along', () => {
    const trick = startTrick(map, crowd, 0, right);
    const heights = new Set<number>();
    for (let t = times.climb; t < times.climb + times.surf; t += PUNK_BEAT / 4) {
      heights.add(Math.round(playerTrickAt(trick, t).z * 10));
    }
    expect(heights.size).toBeGreaterThan(1);
  });

  it('moves smoothly from start to landing, and hands control back on the ground', () => {
    const trick = startTrick(map, crowd, 0, right);
    let last = playerTrickAt(trick, 0);
    for (let t = 0.01; t <= PLAYER_SURF_LENGTH; t += 0.01) {
      const pose = playerTrickAt(trick, t);
      expect(Math.abs(pose.u - last.u)).toBeLessThan(0.15);
      expect(Math.abs(pose.v - last.v)).toBeLessThan(0.15);
      expect(Math.abs(pose.z - last.z)).toBeLessThan(2);
      last = pose;
    }
    const steps = finish(trick);
    expect(Math.abs(steps - PLAYER_SURF_LENGTH * 60)).toBeLessThanOrEqual(1);
    expect(trick.t).toBe(PLAYER_SURF_LENGTH);
    const end = trickPosition(trick);
    expect(end.x).toBeCloseTo(trick.to.x);
    expect(end.y).toBeCloseTo(trick.to.y);
    expect(playerTrickAt(trick).z).toBe(0);
  });

  it('has the fans under the surfer reach up, and nobody else', () => {
    const trick = startTrick(map, crowd, 0, right);
    const mid = times.climb + times.surf / 2;
    const under = trickPosition(trick, mid);
    expect(crowdReach(trick, under, mid)).toBeCloseTo(1);
    expect(crowdReach(trick, { x: under.x + CROWD_SURF.reach + 0.1, y: under.y }, mid)).toBe(0);
    // Before they've climbed up, and once they're set down, nobody holds them.
    expect(crowdReach(trick, trickPosition(trick, 0), 0)).toBe(0);
    expect(crowdReach(trick, trick.to, PLAYER_SURF_LENGTH)).toBe(0);
    // Nor for a skate trick, or no trick at all.
    const rail = features.find((f) => f.kind === 'stair-rail')!;
    const skate = startTrick(map, rail, 0, { x: 6, y: 9 });
    expect(crowdReach(skate, under, 1)).toBe(0);
    expect(crowdReach(undefined, under)).toBe(0);
  });

  it('leaves the skate features as they were', () => {
    expect(features.map((f) => f.kind).sort()).toEqual(
      ['crowd', 'halfpipe', 'quarter-box', 'stair-rail'].sort(),
    );
    for (const feature of features) {
      if (feature.kind === 'crowd') continue;
      expect(feature.near).toBeUndefined();
      expect(feature.tricks).toHaveLength(3);
    }
  });
});

describe('the skate contest podium', () => {
  it('stands second, first and third from left to right on screen, the winner highest', () => {
    // Blocks run along y from the back, and +y runs down-left on screen.
    expect(PODIUM_BLOCKS.map((block) => block.place)).toEqual([3, 1, 2]);
    const height = (place: number) => PODIUM_BLOCKS.find((b) => b.place === place)!.height;
    expect(height(1)).toBeGreaterThan(height(2));
    expect(height(2)).toBeGreaterThan(height(3));
    expect(height(3)).toBeGreaterThan(0);
  });

  it("pumps the winner's board up and back down, over and over", () => {
    expect(podiumLiftAt(0)).toBeCloseTo(0);
    expect(podiumLiftAt(PODIUM_PUMP / 2)).toBeCloseTo(1);
    for (let t = 0; t < 3 * PODIUM_PUMP; t += 0.01) {
      const lift = podiumLiftAt(t);
      expect(lift).toBeGreaterThanOrEqual(0);
      expect(lift).toBeLessThanOrEqual(1);
      expect(Math.abs(podiumLiftAt(t + 0.01) - lift)).toBeLessThan(0.05);
      expect(podiumLiftAt(t + PODIUM_PUMP)).toBeCloseTo(lift);
    }
  });

  it('keeps champagne flying from each bottle onto the winner', () => {
    for (let t = 0; t < 3 * SPRAY_FLIGHT; t += 0.01) {
      const drops = sprayDropsAt(t);
      expect(drops).toHaveLength(SPRAY_DROPS);
      for (const s of drops) {
        expect(s).toBeGreaterThanOrEqual(0);
        expect(s).toBeLessThan(1);
      }
      // Always one drop near the bottle and one near the winner.
      expect(Math.min(...drops)).toBeLessThan(1 / SPRAY_DROPS + 1e-9);
      expect(Math.max(...drops)).toBeGreaterThan(1 - 1 / SPRAY_DROPS - 1e-9);
    }
    // Each drop flies forward from the bottle.
    const [first] = sprayDropsAt(0.1);
    expect(sprayDropsAt(0.11)[0]).toBeGreaterThan(first);
  });

  // The pose is what `podium` in render.ts draws, from the winner's feet.
  const dist = (a: PodiumPt, b: PodiumPt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const place = (t: number, n: number) => podiumPose(t).find((skater) => skater.place === n)!;
  const ARM = 16;

  it('stands each skater on their own block, second left of the winner and third right', () => {
    const [back, middle, front] = podiumPose(0);
    expect(middle.place).toBe(1);
    expect(middle.feet).toEqual([0, 0]);
    // A tile along y is half a tile across and down on screen, less the block heights.
    expect(back.feet[0]).toBeCloseTo(TILE_W / 2);
    expect(front.feet[0]).toBeCloseTo(-TILE_W / 2);
    expect(back.feet[1]).toBeCloseTo(
      -TILE_H / 2 + PODIUM_BLOCKS[1].height - PODIUM_BLOCKS[0].height,
    );
    expect(front.feet[1]).toBeCloseTo(
      TILE_H / 2 + PODIUM_BLOCKS[1].height - PODIUM_BLOCKS[2].height,
    );
    expect(place(0, 2).feet[0]).toBeLessThan(0);
    expect(place(0, 3).feet[0]).toBeGreaterThan(0);
  });

  it("keeps the winner's board flat over their head, in both hands, all through the pump", () => {
    const low = place(0, 1).board.centre[1];
    const high = place(PODIUM_PUMP / 2, 1).board.centre[1];
    expect(low - high).toBeCloseTo(3.5);
    let last = low;
    for (let t = 0; t < 3 * PODIUM_PUMP; t += 0.01) {
      const { feet, hands, board } = place(t, 1);
      expect(board.axis).toEqual([1, 0]);
      expect(board.flip).toBe(0);
      // Centred between the hands, long enough to reach both, and just above them.
      expect(board.centre[0]).toBeCloseTo((hands[0][0] + hands[1][0]) / 2);
      for (const [side, hand] of hands.entries()) {
        expect(Math.abs(hand[0] - board.centre[0])).toBeLessThan(7);
        expect(board.centre[1]).toBeLessThan(hand[1]);
        expect(hand[1] - board.centre[1]).toBeLessThan(3);
        const shoulder: PodiumPt = [
          feet[0] + (side === 0 ? -1 : 1) * PODIUM_SKATER.shoulderWidth,
          feet[1] - PODIUM_SKATER.shoulder + 1,
        ];
        expect(dist(hand, shoulder)).toBeLessThanOrEqual(ARM);
        // Over the head, not in front of the face.
        expect(hand[1]).toBeLessThan(feet[1] - PODIUM_SKATER.helmetTop);
      }
      // The deck clears the helmet at the bottom of the pump.
      expect(board.centre[1] + 0.5).toBeLessThan(feet[1] - PODIUM_SKATER.helmetTop);
      expect(Math.abs(board.centre[1] - last)).toBeLessThan(0.2);
      last = board.centre[1];
    }
  });

  it('has second and third hold a board on the outside and a bottle pointed at the winner', () => {
    for (let t = 0; t < 2; t += 0.01) {
      for (const n of [2, 3]) {
        const { feet, dir, hands, board, bottle } = place(t, n);
        expect(dir).toBe(Math.sign(-feet[0]));
        const [boardHand, bottleHand] = dir > 0 ? hands : [hands[1], hands[0]];
        expect(Math.sign(boardHand[0] - feet[0])).toBe(-dir);
        expect(Math.sign(bottleHand[0] - feet[0])).toBe(dir);
        for (const [side, hand] of hands.entries()) {
          const shoulder: PodiumPt = [
            feet[0] + (side === 0 ? -1 : 1) * PODIUM_SKATER.shoulderWidth,
            feet[1] - PODIUM_SKATER.shoulder + 1,
          ];
          expect(dist(hand, shoulder)).toBeLessThanOrEqual(ARM);
        }
        // The board hangs from its hand, and the bottle sits in the other,
        // its neck pointing up and towards the winner.
        expect(dist(board.centre, boardHand)).toBeLessThan(3);
        expect(dist(bottle!.base, bottleHand)).toBeLessThan(3);
        expect(dist(bottle!.neck, bottleHand)).toBeLessThan(4);
        expect(bottle!.mouth[1]).toBeLessThan(bottle!.base[1]);
        expect(Math.sign(bottle!.mouth[0] - bottle!.base[0])).toBe(dir);
      }
    }
  });

  it('arcs the champagne from each bottle onto the winner, round and round', () => {
    for (const n of [2, 3]) {
      const { mouth } = place(0, n).bottle!;
      const { target } = place(0, n).spray!;
      expect(sprayArcAt(mouth, target, 0)).toEqual(mouth);
      expect(sprayArcAt(mouth, target, 1)[0]).toBeCloseTo(target[0]);
      expect(sprayArcAt(mouth, target, 1)[1]).toBeCloseTo(target[1]);
      // It lands on the winner's body, on the side facing the bottle, and
      // rises above the mouth on the way.
      const winner = place(0, 1).feet;
      expect(Math.abs(target[0] - winner[0])).toBeLessThanOrEqual(PODIUM_SKATER.shoulderWidth);
      expect(Math.sign(target[0] - winner[0])).toBe(Math.sign(mouth[0] - winner[0]));
      expect(target[1]).toBeGreaterThan(winner[1] - PODIUM_SKATER.helmetTop);
      expect(target[1]).toBeLessThan(winner[1] - PODIUM_SKATER.hip);
      expect(sprayArcAt(mouth, target, 0.3)[1]).toBeLessThan(mouth[1]);

      // How far a drop is from each end when it's one gap between drops away.
      const nearMouth = dist(sprayArcAt(mouth, target, 1 / SPRAY_DROPS), mouth) + 0.71;
      const nearTarget = dist(sprayArcAt(mouth, target, 1 - 1 / SPRAY_DROPS), target) + 0.71;
      let last = place(0, n).spray!.drops;
      for (let t = 0.01; t < 3 * SPRAY_FLIGHT; t += 0.01) {
        const { spray, bottle } = place(t, n);
        expect(bottle!.mouth).toEqual(mouth);
        expect(spray!.target).toEqual(target);
        const drops = spray!.drops;
        expect(drops).toHaveLength(SPRAY_DROPS);
        for (const [i, drop] of drops.entries()) {
          // Each drop is on the arc, wobbling at most 0.7 px off it.
          expect(dist(drop.at, sprayArcAt(mouth, target, drop.s))).toBeLessThanOrEqual(0.71);
          // Between the bottle and the winner across the screen.
          expect(drop.at[0]).toBeGreaterThanOrEqual(Math.min(mouth[0], target[0]) - 1e-9);
          expect(drop.at[0]).toBeLessThanOrEqual(Math.max(mouth[0], target[0]) + 1e-9);
          // It flies on towards the winner, or wraps from the winner back to the bottle.
          const before = last[i];
          if (drop.s >= before.s) {
            expect(drop.s - before.s).toBeLessThan(0.05);
          } else {
            expect(dist(before.at, target)).toBeLessThan(nearTarget);
            expect(dist(drop.at, mouth)).toBeLessThan(nearMouth);
          }
        }
        // The stream always reaches from the bottle to the winner.
        expect(Math.min(...drops.map((d) => dist(d.at, mouth)))).toBeLessThan(nearMouth);
        expect(Math.min(...drops.map((d) => dist(d.at, target)))).toBeLessThan(nearTarget);
        last = drops;
      }
    }
  });
});
