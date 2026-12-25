import React, { useEffect, useId, useMemo, useState } from 'react';
import { Platform, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { parseMarkdownWithMath } from '../../engine/markdownMathParser';
import { KATEX_CSS, KATEX_JS } from './katexBundle';

export interface MarkdownMathViewProps {
  markdown: string;
  minHeight?: number;
}

/**
 * Renders an entire Markdown + LaTeX document offline inside a single WebView (native)
 * or sandboxed iframe (web), using the embedded KaTeX JS/CSS + base64 woff2 font bundle.
 */
export function MarkdownMathView({ markdown, minHeight = 160 }: MarkdownMathViewProps) {
  const instanceId = useId();
  const [height, setHeight] = useState<number>(minHeight);

  const html = useMemo(() => {
    const { bodyHtml } = parseMarkdownWithMath(markdown);
    const escapedId = JSON.stringify(instanceId);

    return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <style>
    ${KATEX_CSS}
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: transparent;
      color: #E2E8F0;
      font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
      font-size: 15px;
      line-height: 1.65;
      overflow: hidden;
    }
    #doc-root {
      padding: 4px 2px 16px 2px;
    }
    h1 {
      font-size: 21px;
      line-height: 1.3;
      color: #F8FAFC;
      margin: 4px 0 12px 0;
      padding-bottom: 8px;
      border-bottom: 1px solid #1E293B;
    }
    h2 {
      font-size: 17px;
      line-height: 1.35;
      color: #38BDF8;
      margin: 22px 0 8px 0;
    }
    h3 {
      font-size: 15px;
      color: #7DD3FC;
      margin: 16px 0 6px 0;
    }
    p {
      margin: 8px 0;
      color: #CBD5E1;
    }
    strong {
      color: #F8FAFC;
    }
    em {
      color: #E2E8F0;
    }
    hr {
      border: none;
      border-top: 1px solid #1E293B;
      margin: 18px 0;
    }
    blockquote {
      margin: 12px 0;
      padding: 10px 14px;
      background: rgba(14, 165, 233, 0.1);
      border-left: 3px solid #38BDF8;
      border-radius: 0 10px 10px 0;
      color: #E0F2FE;
      font-size: 14px;
    }
    ul, ol {
      margin: 8px 0 10px 0;
      padding-left: 20px;
      color: #CBD5E1;
    }
    li {
      margin: 4px 0;
    }
    .vd-inline-code {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 12.5px;
      background: #1E293B;
      color: #7DD3FC;
      padding: 2px 6px;
      border-radius: 5px;
    }
    .vd-code {
      background: #0B1120;
      border: 1px solid #1E293B;
      border-radius: 10px;
      padding: 12px;
      overflow-x: auto;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 12.5px;
      line-height: 1.5;
      color: #E2E8F0;
      margin: 12px 0;
    }
    .vd-math-display {
      margin: 12px 0;
      padding: 10px 12px;
      background: rgba(15, 23, 42, 0.85);
      border: 1px solid #1E293B;
      border-radius: 10px;
      overflow-x: auto;
      text-align: center;
    }
    .vd-math-inline {
      display: inline-block;
      vertical-align: middle;
      margin: 0 1px;
    }
    .katex {
      color: #F8FAFC;
      font-size: 1.02em;
    }
    .katex-display {
      margin: 0;
      overflow-x: auto;
      overflow-y: hidden;
    }
  </style>
</head>
<body>
  <div id="doc-root">${bodyHtml}</div>
  <script>${KATEX_JS}</script>
  <script>
    (function () {
      var root = document.getElementById('doc-root');
      var id = ${escapedId};
      var nodes = root.querySelectorAll('[data-latex]');
      for (var i = 0; i < nodes.length; i++) {
        var el = nodes[i];
        var latex = el.getAttribute('data-latex') || '';
        var display = el.classList.contains('vd-math-display');
        try {
          window.katex.render(latex, el, {
            displayMode: display,
            throwOnError: false,
            strict: false
          });
        } catch (e) {
          el.textContent = latex;
        }
      }
      function sendHeight() {
        var h = Math.ceil(Math.max(root.scrollHeight, document.body.scrollHeight, ${minHeight}));
        if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'height', value: h }));
        }
        if (window.parent && window.parent !== window) {
          window.parent.postMessage(
            JSON.stringify({ type: 'vectordaily-md-height', id: id, value: h }),
            '*'
          );
        }
      }
      sendHeight();
      if (typeof ResizeObserver !== 'undefined') {
        var ro = new ResizeObserver(sendHeight);
        ro.observe(root);
      }
      setTimeout(sendHeight, 80);
      setTimeout(sendHeight, 300);
    })();
  </script>
</body>
</html>`;
  }, [markdown, instanceId, minHeight]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const win = globalThis as unknown as {
      addEventListener?: (event: string, listener: (e: { data?: unknown }) => void) => void;
      removeEventListener?: (event: string, listener: (e: { data?: unknown }) => void) => void;
    };
    if (!win.addEventListener || !win.removeEventListener) return;

    const onWindowMessage = (event: { data?: unknown }) => {
      if (typeof event.data !== 'string') return;
      try {
        const payload = JSON.parse(event.data) as {
          type?: string;
          id?: string;
          value?: number;
        };
        if (
          payload.type === 'vectordaily-md-height' &&
          payload.id === instanceId &&
          typeof payload.value === 'number' &&
          payload.value > 0
        ) {
          setHeight((prev) => (Math.abs(prev - payload.value!) > 2 ? payload.value! : prev));
        }
      } catch {
        // Ignore unrelated postMessage payloads
      }
    };

    win.addEventListener('message', onWindowMessage);
    return () => {
      win.removeEventListener?.('message', onWindowMessage);
    };
  }, [instanceId]);

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const payload = JSON.parse(event.nativeEvent.data) as { type?: string; value?: number };
      if (payload.type === 'height' && typeof payload.value === 'number' && payload.value > 0) {
        setHeight((prev) => (Math.abs(prev - payload.value!) > 2 ? payload.value! : prev));
      }
    } catch {
      // Ignore malformed messages
    }
  };

  if (Platform.OS === 'web') {
    return (
      <View style={{ width: '100%', height: Math.max(height, minHeight) }}>
        {React.createElement('iframe', {
          srcDoc: html,
          title: 'notes-markdown-view',
          style: {
            width: '100%',
            height: '100%',
            border: 'none',
            background: 'transparent',
            overflow: 'hidden',
          },
        })}
      </View>
    );
  }

  return (
    <View style={{ width: '100%', height: Math.max(height, minHeight) }}>
      <WebView
        originWhitelist={['*']}
        source={{ html }}
        style={{ backgroundColor: 'transparent', flex: 1 }}
        scrollEnabled={false}
        showsHorizontalScrollIndicator={false}
        showsVerticalScrollIndicator={false}
        onMessage={handleMessage}
        javaScriptEnabled
        domStorageEnabled={false}
        allowFileAccess={false}
        androidLayerType="hardware"
      />
    </View>
  );
}
