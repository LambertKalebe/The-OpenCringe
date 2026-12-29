import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

it('só src/ai/client.ts usa a rede no APK', () => {
  const root = join(__dirname, '..');
  const files = readdirSync(root, { recursive: true }).map(String).filter((f) => /\.tsx?$/.test(f) && !f.endsWith('.test.ts') && !f.endsWith('.web.ts'));
  const online = files.filter((f) => /\bfetch\s*\(|XMLHttpRequest|WebSocket|EventSource|expo\/fetch|downloadAsync|uploadAsync|sendBeacon/.test(readFileSync(join(root, f), 'utf8')));
  expect(online).toEqual([join('ai', 'client.ts')]);
});
