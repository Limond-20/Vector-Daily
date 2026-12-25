import React, { useEffect, useId, useMemo, useState } from 'react';
import { Platform, View, type StyleProp, type ViewStyle } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { KATEX_CSS, KATEX_JS } from './katexBundle';

export interface MathViewProps {
  latex: string;
  displayMode?: boolean;
  fontSize?: number;
  textColor?: string;
  backgroundColor?: string;
  minHeight?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Offline LaTeX renderer powered by an embedded KaTeX JS/CSS + base64 woff2 font bundle.
 * Zero CDN or network calls required. Auto-sizes vertically via ResizeObserver.
 * Uses WebView on Android/iOS and a sandboxed iframe srcDoc on Web.
 */
export function MathView({
  latex,
  displayMode = true,
  fontSize = 18,
  textColor = '#F8FAFC',
  backgroundColor = 'transparent',
  minHeight = 44,
  style,
}: MathViewProps) {
  const instanceId = useId();
  const [height, setHeight] = useState<number>(minHeight);

  const html = useMemo(() => {
    const escapedLatex = JSON.stringify(latex);
    const escapedId = JSON.stringify(instanceId);
    const displayFlag = displayMode ? 'true' : 'false';

    return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <style>
    ${KATEX_CSS}
    html, body {
      margin: 0;
      padding: 0;
      background: ${backgroundColor};
      color: ${textColor};
      overflow: hidden;
      font-family: system-ui, -apple-system, sans-serif;
    }
    #math-root {
      padding: 6px 2px;
      font-size: ${fontSize}px;
      line-height: 1.45;
      color: ${textColor};
      display: flex;
      align-items: center;
      justify-content: ${displayMode ? 'center' : 'flex-start'};
      overflow-x: auto;
    }
    .katex {
      color: ${textColor};
      font-size: 1em;
    }
    .katex-display {
      margin: 0;
      overflow-x: auto;
      overflow-y: hidden;
    }
  </style>
</head>
<body>
  <div id="math-root"></div>
  <script>${KATEX_JS}</script>
  <script>
    (function () {
      var el = document.getElementById('math-root');
      var id = ${escapedId};
      function sendHeight() {
        var h = Math.ceil(Math.max(el.scrollHeight, document.body.scrollHeight, ${minHeight}));
        if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'height', value: h }));
        }
        if (window.parent && window.parent !== window) {
          window.parent.postMessage(
            JSON.stringify({ type: 'vectordaily-math-height', id: id, value: h }),
            '*'
          );
        }
      }
      try {
        window.katex.render(${escapedLatex}, el, {
          displayMode: ${displayFlag},
          throwOnError: false,
          strict: false
        });
      } catch (e) {
        el.textContent = ${escapedLatex};
      }
      sendHeight();
      if (typeof ResizeObserver !== 'undefined') {
        var ro = new ResizeObserver(sendHeight);
        ro.observe(el);
      }
      setTimeout(sendHeight, 60);
      setTimeout(sendHeight, 250);
    })();
  </script>
</body>
</html>`;
  }, [latex, instanceId, displayMode, fontSize, textColor, backgroundColor, minHeight]);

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
          payload.type === 'vectordaily-math-height' &&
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
      <View style={[{ width: '100%', height: Math.max(height, minHeight), backgroundColor }, style]}>
        {React.createElement('iframe', {
          srcDoc: html,
          title: 'math-view',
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
    <View style={[{ width: '100%', height: Math.max(height, minHeight), backgroundColor }, style]}>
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
