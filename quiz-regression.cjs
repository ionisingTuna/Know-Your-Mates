// Run: tsc src/lib/quiz.ts --target ES2020 --module commonjs --lib ES2020,DOM --skipLibCheck --outDir /tmp/kym-test && node --test quiz-regression.cjs
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { shuffledOptionsForFact, factId } = require(`${process.env.KYM_TEST_BUILD || '/tmp/kym-test'}/quiz.js`);

const fact = (id, question, answer) => ({ id, question, options: [
  { text: answer, correct: true }, { text: `${answer}-decoy`, correct: false },
] });

test('duplicate legacy IDs never reuse another question’s shuffled choices', () => {
  const first = fact('fact-5', 'First?', 'one');
  const second = fact('fact-5', 'Second?', 'two');
  const a = shuffledOptionsForFact(first, null);
  assert.strictEqual(shuffledOptionsForFact(first, a), a, 'rerenders retain stable shuffle');
  const b = shuffledOptionsForFact(second, a);
  assert.notStrictEqual(b, a);
  assert.deepEqual(new Set(b.options.map(o => o.text)), new Set(['two', 'two-decoy']));
  const chosen = b.options.find(o => o.correct).text;
  assert.equal(chosen, second.options.find(o => o.correct).text, 'correct choice scores correctly');
});

test('consecutive additions at the same final prompt receive different IDs', () => {
  // Mirrors the builder’s sequential saved-fact count after skipped prompts.
  const buildIndex = 5;
  const ids = [1, 2, 3].map(count => factId(buildIndex, count));
  assert.equal(new Set(ids).size, ids.length);
});
