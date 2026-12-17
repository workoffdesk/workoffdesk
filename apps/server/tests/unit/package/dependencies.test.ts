import { readdirSync, readFileSync } from 'node:fs';
import { builtinModules } from 'node:module';
import { join } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const app = join(__dirname, '../../..');
const pkg = JSON.parse(readFileSync(join(app, 'package.json'), 'utf8')) as { dependencies: Record<string, string> };

// The packages the server's own code loads when it runs: imports and re-exports that are not type-only, and
// dynamic imports, named by package (the scope and name of a bare specifier).
function packagesLoaded(source: string): string[] {
  const file = ts.createSourceFile('x.ts', source, ts.ScriptTarget.Latest);
  const found: string[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node) && !node.importClause?.isTypeOnly && ts.isStringLiteral(node.moduleSpecifier)) found.push(node.moduleSpecifier.text);
    else if (ts.isExportDeclaration(node) && !node.isTypeOnly && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) found.push(node.moduleSpecifier.text);
    else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword && node.arguments[0] && ts.isStringLiteral(node.arguments[0])) found.push(node.arguments[0].text);
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found
    .filter((s) => !s.startsWith('.') && !s.startsWith('node:') && !builtinModules.includes(s.split('/')[0]))
    .map((s) => s.split('/').slice(0, s.startsWith('@') ? 2 : 1).join('/'));
}

const sources = (readdirSync(join(app, 'src'), { recursive: true }) as string[]).filter((f) => f.endsWith('.ts') && !f.endsWith('.d.ts'));

describe('what the server needs to run', () => {
  it('reads the packages a file loads, and not those only its types come from', () => {
    const loaded = packagesLoaded(
      [
        "import a from 'a';",
        "import { b } from '@s/b/deep';",
        "import type { C } from 'c';",
        "export { d } from 'd';",
        "export type { E } from 'e';",
        "import {\n  f,\n} from 'f';",
        "const g = await import('g');",
        "import { join } from 'node:path';",
        "import fs from 'fs';",
        "import { h } from './h.js';",
      ].join('\n'),
    );
    expect(loaded).toEqual(['a', '@s/b', 'd', 'f', 'g']);
  });

  // An installed package has only its dependencies: one that comes in with another package (ws with
  // @fastify/websocket) is laid out where the server finds it by npm, but not by pnpm.
  it('has every package its code loads among its dependencies', () => {
    expect(sources.length).toBeGreaterThan(50);
    const loaded = new Set(sources.flatMap((f) => packagesLoaded(readFileSync(join(app, 'src', f), 'utf8'))));
    expect(loaded.size).toBeGreaterThan(3);
    expect([...loaded].filter((p) => !(p in pkg.dependencies)).sort()).toEqual([]);
  });
});
