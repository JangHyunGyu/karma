'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const { webcrypto } = require('node:crypto');

const workerPath = path.join(__dirname, '..', 'assets', 'js', 'worker.js');
const workerSource = fs.readFileSync(workerPath, 'utf8');
const jpegBase64 = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]).toString('base64');

function loadWorker() {
  const context = {
    console: { log() {}, warn() {}, error() {} },
    crypto: webcrypto,
    TextEncoder,
    TextDecoder,
    Uint8Array,
    Response,
    Request,
    Headers,
    URL,
    atob,
    btoa,
    setTimeout,
    clearTimeout,
    fetch: async () => new Response('{}'),
  };
  vm.runInNewContext(workerSource.replace('export default {', 'globalThis.worker = {'), context, { filename: workerPath });
  return context.worker;
}

function createMockCredits({ balance = 100, reserveResult = null } = {}) {
  const state = {
    balance,
    reserves: [],
    settles: [],
  };
  return {
    state,
    binding: {
      async reserveServiceTurn(params) {
        state.reserves.push(params);
        if (reserveResult) return reserveResult;
        if (state.balance < params.price) {
          return { ok: false, status: 402, error: 'INSUFFICIENT_CREDITS', wallet: { owner: 'al:test', balance: state.balance, price: 10 } };
        }
        state.balance -= params.price;
        return { ok: true, status: 200, acquired: true, owner: 'al:test', turnId: params.turnId, nonce: `nonce_${state.reserves.length}`, price: 10 };
      },
      async settleServiceTurn(params) {
        state.settles.push(params);
        if (!params.success) state.balance += 10;
        return { ok: true, applied: true, wallet: { owner: params.owner, balance: state.balance, price: 10 } };
      },
    },
  };
}

function createCacheDb() {
  const rows = new Map();
  return {
    prepare(sql) {
      return {
        async run() { return { meta: { changes: 0 } }; },
        bind(...args) {
          return {
            async run() {
              if (sql.includes('INSERT INTO analysis_consistency_cache')) {
                rows.set(args[0], {
                  analysis_type: args[1],
                  schema_version: args[2],
                  options_key: args[3],
                  perceptual_hash: args[4],
                  result_json: args[5],
                  expires_at: args[6],
                });
              }
              return { meta: { changes: 1 } };
            },
            async first() {
              if (sql.includes('FROM analysis_consistency_cache')) {
                const row = rows.get(args[0]);
                if (!row) return null;
                if (sql.includes('expires_at > ?') && !(row.expires_at > args[1])) return null;
                return row;
              }
              return null;
            },
          };
        },
      };
    },
  };
}

const sampleSajuAi = {
  pillar_reading: { year: 'y', month: 'm', day: 'd', hour: '' },
  personality: 'p',
  strengths: ['a', 'b', 'c'],
  cautions: ['x', 'y', 'z'],
  love_style: 'l',
  career: 'c',
  daeun_reading: Array(8).fill('d'),
  advice: 'adv',
};

test('OPTIONS preflight allows credit headers and exposes X-Credit-Turn', async () => {
  const worker = loadWorker();
  const res = await worker.fetch(new Request('https://karma-api.example/api/saju', { method: 'OPTIONS' }), {}, {});
  const allow = res.headers.get('Access-Control-Allow-Headers') || '';
  const expose = res.headers.get('Access-Control-Expose-Headers') || '';
  assert.match(allow, /Authorization/);
  assert.match(allow, /X-Credit-Turn-Id/);
  assert.match(allow, /X-Device-Fp/);
  assert.match(expose, /X-Credit-Turn/);
});

test('Karma AI routes enforce Bearer token and 402 insufficient balance before invoking AI', async () => {
  const worker = loadWorker();
  let aiCalls = 0;
  const mock = createMockCredits({ balance: 0 });
  const env = {
    CREDITS_ENFORCED: 'true',
    CREDITS: mock.binding,
    AI: { async complete() { aiCalls++; return { text: JSON.stringify(sampleSajuAi) }; } },
  };
  const body = JSON.stringify({ birth_date: '1990-01-01', gender: 'male', lang: 'en' });

  const noTok = await worker.fetch(new Request('https://karma-api.example/api/saju', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body,
  }), env, {});
  assert.equal(noTok.status, 401);
  assert.equal(aiCalls, 0);

  const low = await worker.fetch(new Request('https://karma-api.example/api/saju', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer rt1.tok', 'X-Credit-Turn-Id': 'karma_low_001' },
    body,
  }), env, {});
  assert.equal(low.status, 402);
  const lowJson = await low.json();
  assert.equal(lowJson.code, 'INSUFFICIENT_CREDITS');
  assert.equal(lowJson.wallet.balance, 0);
  assert.doesNotMatch(lowJson.error, /[가-힣]/);
  assert.equal(aiCalls, 0);
});

test('Karma charges 10 credits on BOTH cache MISS and cache HIT', async () => {
  const worker = loadWorker();
  const mock = createMockCredits({ balance: 100 });
  const cacheDb = createCacheDb();
  const body = JSON.stringify({ birth_date: '1990-01-01', gender: 'male', lang: 'ko' });

  const missRes = await worker.fetch(new Request('https://karma-api.example/api/saju', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer rt1.tok', 'X-Credit-Turn-Id': 'karma_miss_001' },
    body,
  }), {
    CREDITS_ENFORCED: 'true',
    CREDITS: mock.binding,
    DB: cacheDb,
    AI: { async complete() { return { text: JSON.stringify(sampleSajuAi) }; } },
  }, {});
  assert.equal(missRes.status, 200);
  assert.equal(missRes.headers.get('X-Karma-Cache'), 'MISS');
  assert.equal(missRes.headers.get('X-Credit-Turn'), 'charged');
  assert.equal(mock.state.balance, 90);

  const hitRes = await worker.fetch(new Request('https://karma-api.example/api/saju', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer rt1.tok', 'X-Credit-Turn-Id': 'karma_hit_001' },
    body,
  }), {
    CREDITS_ENFORCED: 'true',
    CREDITS: mock.binding,
    DB: cacheDb,
    AI: { async complete() { throw new Error('Should not call AI on cache HIT'); } },
  }, {});
  assert.equal(hitRes.status, 200);
  assert.equal(hitRes.headers.get('X-Karma-Cache'), 'HIT');
  assert.equal(hitRes.headers.get('X-Credit-Turn'), 'charged');
  assert.equal(mock.state.balance, 80);
});

test('Karma refunds 10 credits on AI failure and photo rejection (400)', async () => {
  const worker = loadWorker();
  const mock = createMockCredits({ balance: 50 });

  const aiFailRes = await worker.fetch(new Request('https://karma-api.example/api/saju', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer rt1.tok', 'X-Credit-Turn-Id': 'karma_fail_001' },
    body: JSON.stringify({ birth_date: '1990-01-01', gender: 'male', lang: 'en' }),
  }), {
    CREDITS_ENFORCED: 'true',
    CREDITS: mock.binding,
    AI: { async complete() { throw new Error('HTTP 503 upstream outage'); } },
  }, {});
  assert.equal(aiFailRes.status, 503);
  assert.equal(aiFailRes.headers.get('X-Credit-Turn'), 'refunded');
  assert.equal(mock.state.balance, 50);

  const rejRes = await worker.fetch(new Request('https://karma-api.example/api/face-reading', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer rt1.tok', 'X-Credit-Turn-Id': 'karma_rej_001' },
    body: JSON.stringify({ image: jpegBase64, mimeType: 'image/jpeg', lang: 'en' }),
  }), {
    CREDITS_ENFORCED: 'true',
    CREDITS: mock.binding,
    KARMA_IMAGE_BUCKET: { async put() {} },
    AI: { async analyze() { return { text: JSON.stringify({ error: 'no face' }) }; } },
  }, {});
  assert.equal(rejRes.status, 400);
  assert.equal(rejRes.headers.get('X-Credit-Turn'), 'refunded');
  assert.equal(mock.state.balance, 50);
});

test('Karma skips credit reservation for invalid input and /api/quick-saju, fails closed when binding missing', async () => {
  const worker = loadWorker();
  const mock = createMockCredits({ balance: 50 });

  const invalidRes = await worker.fetch(new Request('https://karma-api.example/api/tarot', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ cards: [{ id: 0 }, { id: 0 }, { id: 1 }], lang: 'en' }),
  }), { CREDITS_ENFORCED: 'true', CREDITS: mock.binding }, {});
  assert.equal(invalidRes.status, 400);
  assert.equal(mock.state.reserves.length, 0);

  const localRes = await worker.fetch(new Request('https://karma-api.example/api/quick-saju', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ birth_a: '1990-01-01', birth_b: '1992-05-05' }),
  }), { CREDITS_ENFORCED: 'true', CREDITS: mock.binding }, {});
  assert.equal(localRes.status, 200);
  assert.equal(mock.state.reserves.length, 0);

  const missingBinding = await worker.fetch(new Request('https://karma-api.example/api/saju', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer rt1.tok' },
    body: JSON.stringify({ birth_date: '1990-01-01', lang: 'en' }),
  }), { CREDITS_ENFORCED: 'true' }, {});
  assert.equal(missingBinding.status, 503);
  assert.equal((await missingBinding.json()).code, 'CREDITS_UNAVAILABLE');
});
