import React from 'react';
import { ScrollView, Text, View } from 'react-native';

export interface CodeSnippetBlockProps {
  language: 'python_numpy' | 'python_pytorch';
  code: string;
}

const KEYWORDS = new Set([
  'import',
  'from',
  'as',
  'def',
  'return',
  'for',
  'in',
  'if',
  'else',
  'print',
  'True',
  'False',
  'None',
]);

const LIB_IDENTIFIERS = new Set(['np', 'numpy', 'torch', 'nn', 'F']);

function renderHighlightedLine(line: string): React.ReactNode {
  const commentIdx = line.indexOf('#');
  const codePart = commentIdx >= 0 ? line.slice(0, commentIdx) : line;
  const commentPart = commentIdx >= 0 ? line.slice(commentIdx) : '';

  const tokens = codePart.split(/(\s+|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|[()[\]{}.,=+\-*/:]+)/g);

  return (
    <>
      {tokens.map((tok, idx) => {
        if (!tok) return null;
        if (KEYWORDS.has(tok)) {
          return (
            <Text key={idx} className="text-violet-300 font-bold">
              {tok}
            </Text>
          );
        }
        if (LIB_IDENTIFIERS.has(tok)) {
          return (
            <Text key={idx} className="text-sky-300 font-semibold">
              {tok}
            </Text>
          );
        }
        if (/^['"].*['"]$/.test(tok)) {
          return (
            <Text key={idx} className="text-emerald-300">
              {tok}
            </Text>
          );
        }
        if (/^\d+(?:\.\d+)?$/.test(tok)) {
          return (
            <Text key={idx} className="text-amber-300">
              {tok}
            </Text>
          );
        }
        return (
          <Text key={idx} className="text-slate-100">
            {tok}
          </Text>
        );
      })}
      {commentPart ? <Text className="text-slate-500">{commentPart}</Text> : null}
    </>
  );
}

export function CodeSnippetBlock({ language, code }: CodeSnippetBlockProps) {
  const lines = code.replace(/\r\n/g, '\n').split('\n');
  const badgeLabel = language === 'python_pytorch' ? 'Python · PyTorch' : 'Python · NumPy';

  return (
    <View className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950">
      <View className="flex-row items-center justify-between border-b border-slate-800 bg-slate-900 px-3.5 py-2">
        <View className="flex-row items-center gap-1.5">
          <View className="h-2.5 w-2.5 rounded-full bg-rose-500/70" />
          <View className="h-2.5 w-2.5 rounded-full bg-amber-500/70" />
          <View className="h-2.5 w-2.5 rounded-full bg-emerald-500/70" />
        </View>
        <Text className="font-mono text-[11px] font-bold text-sky-300">{badgeLabel}</Text>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View className="p-3.5 gap-1">
          {lines.map((line, idx) => (
            <View key={idx} className="flex-row">
              <Text className="mr-3 w-5 text-right font-mono text-xs text-slate-600">
                {idx + 1}
              </Text>
              <Text className="font-mono text-[13px] leading-5">{renderHighlightedLine(line)}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
