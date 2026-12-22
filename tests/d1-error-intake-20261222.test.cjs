'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { DatabaseSync } = require('node:sqlite');

const ROOT = path.resolve(__dirname, '..');
const workerSrc = fs.readFileSync(path.join(ROOT, 'assets', 'js', 'worker.js'), 'utf8');

function createSqliteD1() {
  const sqlite = new DatabaseSync(':memory:');
  return {
    sqlite,
    prepare(sql) {
      let args = [];
      const stmt = {
        bind(...values) { args = values; return stmt; },
        async run() {
          const r = sqlite.prepare(sql).run(...args);
          return { success: true, results: [], meta: { changes: Number(r.changes) } };
        },
        async first() {
          return sqlite.prepare(sql).get(...args) || null;
        },
        async all() {
          return { success: true, results: sqlite.prepare(sql).all(...args) };
        },
      };
      return stmt;
    },
  };
}

function loadKarmaHelpers() {
  const start = workerSrc.indexOf('let _karmaAnalysesTableReady = false;');
  const startCache = workerSrc.indexOf('async function writeKarmaConsistencyCache(');
  const endCache = workerSrc.indexOf('// 사진 일관성 3단계 조회', startCache);
  const ensureStart = workerSrc.indexOf('async function ensureKarmaImageAnalysesTable(');
  const ensureEnd = workerSrc.indexOf('async function handleLoggedKarmaAnalysis(', ensureStart);
  const imgStart = workerSrc.indexOf('async function recordKarmaImageAnalysis(');
  const imgEnd = workerSrc.indexOf('function base64ByteLength(', imgStart);
  const cacheEnsureStart = workerSrc.indexOf('async function ensureKarmaConsistencyCacheTable(');
  const cacheEnsureEnd = workerSrc.indexOf('async function writeKarmaConsistencyCache(', cacheEnsureStart);
  assert.ok(startCache > 0 && endCache > startCache);
  assert.ok(ensureStart > 0 && ensureEnd > ensureStart);
  assert.ok(imgStart > 0 && imgEnd > imgStart);
  assert.ok(cacheEnsureStart > 0 && cacheEnsureEnd > cacheEnsureStart);

  const snippet = [
    'let _karmaAnalysesTableReady = false; let _karmaImageAnalysesTableReady = false; let _karmaConsistencyCacheTableReady = false;',
    'const KARMA_CONSISTENCY_SCHEMA_VERSION = "v1";',
    'const KARMA_CONSISTENCY_TTL_MS = { face: 60000, palm: 60000, saju: 60000 };',
    'function isPlainAiObject(v) { return Boolean(v && typeof v === "object" && !Array.isArray(v)); }',
    'async function writeKarmaEdgeCache() {}',
    'function sanitizeKarmaAnalysisInput(v) { return v || {}; }',
    'const loggedErrors = [];',
    'async function logApiError(_env, msg, stack, meta) { loggedErrors.push({ msg, stack, meta }); }',
    workerSrc.slice(cacheEnsureStart, cacheEnsureEnd),
    workerSrc.slice(startCache, endCache),
    workerSrc.slice(ensureStart, ensureEnd),
    workerSrc.slice(imgStart, imgEnd),
    'this.api = { writeKarmaConsistencyCache, recordKarmaAnalysis, recordKarmaImageAnalysis, loggedErrors };',
  ].join('\n');

  const ctx = {
    console: { log() {}, warn() {}, error() {} },
    crypto: require('node:crypto').webcrypto,
    JSON, String, Number, Math, Date, Object, Array, Boolean,
  };
  vm.runInNewContext(snippet, ctx);
  return ctx.api;
}

test('ON CONFLICT upserts never reference a mismatched table name in karma worker SQL', () => {
  const blocks = [...workerSrc.matchAll(/\.prepare\(`([^`]*INSERT\s+INTO\s+(\w+)\s*\([^`]*ON\s+CONFLICT[^`]*)`\)/gi)];
  assert.ok(blocks.length >= 3, 'expected at least 3 upsert blocks');
  for (const match of blocks) {
    const sqlBlock = match[1];
    const tableName = match[2];
    const qualifiedRefs = [...sqlBlock.matchAll(/\b([a-z_]+)\.[a-z_]+\b/gi)].map((m) => m[1]);
    for (const refTable of qualifiedRefs) {
      if (refTable.toLowerCase() === 'excluded') continue;
      assert.equal(refTable.toLowerCase(), tableName.toLowerCase(), `UPSERT into ${tableName} must not reference ${refTable}`);
    }
  }
});

test('karma_analyses, karma_image_analyses, and analysis_consistency_cache ON CONFLICT upserts run cleanly on real SQLite', async () => {
  const api = loadKarmaHelpers();
  const db = createSqliteD1();
  const env = { DB: db, karmaAiTrace: [{ model: 'vendor/vision', status: 'response' }] };

  // karma_image_analyses + karma_analyses: success then conflict with error preserves success result_json
  await api.recordKarmaImageAnalysis(env, {
    requestId: 'req-1',
    r2Key: 'karma/face/sample.jpg',
    analysisType: 'face',
    status: 'success',
    input: { lang: 'ko' },
    result: { grade: 'A' },
    errorMessage: '',
    aiService: 'KARMA_AI',
  });
  await api.recordKarmaImageAnalysis(env, {
    requestId: 'req-2',
    r2Key: 'karma/face/sample.jpg',
    analysisType: 'face',
    status: 'error',
    input: { lang: 'ko' },
    result: { error: 'transient' },
    errorMessage: 'boom',
    aiService: 'KARMA_AI',
  });
  assert.equal(api.loggedErrors.length, 0, 'real SQLite upsert must not trigger logApiError');

  const imgRow = db.sqlite.prepare('SELECT status, result_json FROM karma_image_analyses WHERE r2_key = ?').get('karma/face/sample.jpg');
  assert.equal(JSON.parse(imgRow.result_json).grade, 'A', 'existing success result_json must be preserved on error conflict');

  // Same request_id conflict on karma_analyses
  await api.recordKarmaAnalysis(env, {
    requestId: 'req-1',
    analysisType: 'face',
    status: 'error',
    httpStatus: 500,
    input: {},
    result: { error: 'late' },
    errorMessage: 'late',
    aiService: 'KARMA_AI',
    r2Key: '',
  });
  const uniRow = db.sqlite.prepare('SELECT result_json, r2_key FROM karma_analyses WHERE request_id = ?').get('req-1');
  assert.equal(JSON.parse(uniRow.result_json).grade, 'A');
  assert.equal(uniRow.r2_key, 'karma/face/sample.jpg');

  // analysis_consistency_cache conflict update succeeds with no karma_analyses.status error
  await api.writeKarmaConsistencyCache(env, 'face', 'cache-key-1', { grade: 'A' });
  await api.writeKarmaConsistencyCache(env, 'face', 'cache-key-1', { grade: 'S' });
  const cacheRow = db.sqlite.prepare('SELECT result_json FROM analysis_consistency_cache WHERE cache_key = ?').get('cache-key-1');
  assert.equal(JSON.parse(cacheRow.result_json).grade, 'S');
});
