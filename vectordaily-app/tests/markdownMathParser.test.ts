import { describe, expect, it } from 'vitest';
import { SEED_NOTES } from '../src/assets/seed/notesSeed';
import { parseMarkdownWithMath } from '../src/engine/markdownMathParser';

describe('markdownMathParser — offline Markdown + LaTeX', () => {
  it('renders headings, blockquotes, lists, bold, italic, and math placeholders', () => {
    const md = [
      '# Título principal',
      '',
      '> Nota de **IA**: usa $\\alpha > 0$.',
      '',
      '* Uno *item*',
      '* Dos',
      '',
      '1. Primero',
      '2. Segundo',
      '',
      '$$',
      '\\begin{cases} x + y = 3 \\\\ x - y = 1 \\end{cases}',
      '$$',
    ].join('\n');

    const { bodyHtml, mathCount } = parseMarkdownWithMath(md);
    expect(mathCount).toBe(2);
    expect(bodyHtml).toContain('<h1>Título principal</h1>');
    expect(bodyHtml).toContain('<blockquote>Nota de <strong>IA</strong>');
    expect(bodyHtml).toContain('<ul>');
    expect(bodyHtml).toContain('<em>item</em>');
    expect(bodyHtml).toContain('<ol>');
    expect(bodyHtml).toContain('class="vd-math-inline"');
    expect(bodyHtml).toContain('class="vd-math-display"');
    expect(bodyHtml).toContain('\\begin{cases}');
  });

  it('protects $ inside inline and fenced code blocks and escapes raw HTML', () => {
    const md = [
      'Texto peligroso <script>alert(1)</script>',
      '',
      'Inline code: `price = "$5"`',
      '',
      '```python',
      'x = "$not_math$"',
      '```',
      '',
      'Fórmula real: $x^2 + 1$',
    ].join('\n');

    const { bodyHtml, mathCount } = parseMarkdownWithMath(md);
    expect(mathCount).toBe(1);
    expect(bodyHtml).not.toContain('<script>');
    expect(bodyHtml).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(bodyHtml).toContain('price = &quot;$5&quot;');
    expect(bodyHtml).toContain('class="vd-code"');
    expect(bodyHtml).toContain('data-latex="x^2 + 1"');
  });

  it('parses real seed notes for Level 0 and Level 1 cleanly', () => {
    const n0 = parseMarkdownWithMath(SEED_NOTES[0]!);
    const n1 = parseMarkdownWithMath(SEED_NOTES[1]!);
    expect(n0.mathCount).toBeGreaterThanOrEqual(8);
    expect(n1.mathCount).toBeGreaterThanOrEqual(8);
    expect(n0.bodyHtml).toContain('<h1>Nivel 0');
    expect(n1.bodyHtml).toContain('<h1>Nivel 1');
  });
});
