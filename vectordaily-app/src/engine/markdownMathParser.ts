function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeAttr(raw: string): string {
  return escapeHtml(raw).replace(/\r?\n/g, '&#10;');
}

function formatInlineMarkdown(raw: string): string {
  return raw
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
}

export interface ParsedMarkdownMath {
  bodyHtml: string;
  mathCount: number;
}

/**
 * Pure, safe Markdown + LaTeX converter producing HTML with `data-latex` placeholders
 * rendered offline by KaTeX inside a single WebView/iframe.
 * - Escapes raw HTML to prevent XSS.
 * - Protects fenced and inline code spans before extracting `$...$` math.
 * - Supports multi-line `$$...$$` display math and `$...$` inline math.
 */
export function parseMarkdownWithMath(markdown: string): ParsedMarkdownMath {
  const placeholders = new Map<string, string>();
  let tokenIdx = 0;
  let mathCount = 0;

  const makeToken = (html: string): string => {
    const key = `@@VD_TOK_${tokenIdx++}@@`;
    placeholders.set(key, html);
    return key;
  };

  let text = markdown.replace(/\r\n/g, '\n');

  // 1. Protect fenced code blocks first so `$` inside code is never treated as math
  text = text.replace(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g, (_, lang: string, code: string) => {
    const langAttr = lang ? ` class="language-${escapeAttr(lang)}"` : '';
    return makeToken(`<pre class="vd-code"><code${langAttr}>${escapeHtml(code.replace(/\n$/, ''))}</code></pre>`);
  });

  // 2. Protect inline code spans
  text = text.replace(/`([^`\n]+)`/g, (_, code: string) => {
    return makeToken(`<code class="vd-inline-code">${escapeHtml(code)}</code>`);
  });

  // 3. Extract display math blocks ($$...$$), supporting multi-line LaTeX
  text = text.replace(/\$\$([\s\S]+?)\$\$/g, (_, latex: string) => {
    mathCount += 1;
    const cleaned = latex.trim();
    return `\n\n${makeToken(
      `<div class="vd-math-display" data-latex="${escapeAttr(cleaned)}"></div>`
    )}\n\n`;
  });

  // 4. Extract inline math ($...$)
  text = text.replace(/\$([^$\n]+?)\$/g, (_, latex: string) => {
    mathCount += 1;
    const cleaned = latex.trim();
    return makeToken(`<span class="vd-math-inline" data-latex="${escapeAttr(cleaned)}"></span>`);
  });

  // 5. Escape remaining raw HTML before block formatting
  text = escapeHtml(text);

  const lines = text.split('\n');
  const htmlParts: string[] = [];
  let inUl = false;
  let inOl = false;

  const closeLists = () => {
    if (inUl) {
      htmlParts.push('</ul>');
      inUl = false;
    }
    if (inOl) {
      htmlParts.push('</ol>');
      inOl = false;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (!line) {
      closeLists();
      continue;
    }

    if (/^@@VD_TOK_\d+@@$/.test(line)) {
      closeLists();
      htmlParts.push(line);
      continue;
    }

    if (/^---+$/.test(line)) {
      closeLists();
      htmlParts.push('<hr />');
      continue;
    }

    if (line.startsWith('### ')) {
      closeLists();
      htmlParts.push(`<h3>${formatInlineMarkdown(line.slice(4))}</h3>`);
      continue;
    }

    if (line.startsWith('## ')) {
      closeLists();
      htmlParts.push(`<h2>${formatInlineMarkdown(line.slice(3))}</h2>`);
      continue;
    }

    if (line.startsWith('# ')) {
      closeLists();
      htmlParts.push(`<h1>${formatInlineMarkdown(line.slice(2))}</h1>`);
      continue;
    }

    if (line.startsWith('&gt; ')) {
      closeLists();
      htmlParts.push(`<blockquote>${formatInlineMarkdown(line.slice(5))}</blockquote>`);
      continue;
    }

    if (line.startsWith('* ') || line.startsWith('- ')) {
      if (inOl) {
        htmlParts.push('</ol>');
        inOl = false;
      }
      if (!inUl) {
        htmlParts.push('<ul>');
        inUl = true;
      }
      htmlParts.push(`<li>${formatInlineMarkdown(line.slice(2))}</li>`);
      continue;
    }

    const olMatch = line.match(/^(\d+)\.\s+(.*)$/);
    if (olMatch) {
      if (inUl) {
        htmlParts.push('</ul>');
        inUl = false;
      }
      if (!inOl) {
        htmlParts.push('<ol>');
        inOl = true;
      }
      htmlParts.push(`<li>${formatInlineMarkdown(olMatch[2]!)}</li>`);
      continue;
    }

    closeLists();
    htmlParts.push(`<p>${formatInlineMarkdown(line)}</p>`);
  }

  closeLists();

  // 6. Restore placeholders (run until none left in case of nested references)
  let bodyHtml = htmlParts.join('\n');
  for (const [key, value] of placeholders.entries()) {
    bodyHtml = bodyHtml.replace(key, () => value);
  }

  return { bodyHtml, mathCount };
}
