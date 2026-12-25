import React from 'react';
import { Platform, Pressable, Text, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';

function tapHaptic() {
  if (Platform.OS !== 'web') {
    Haptics.selectionAsync().catch(() => {});
  }
}

export interface MathInputFieldProps {
  value: string;
  onChangeText: (val: string) => void;
  placeholder?: string;
  label?: string;
  status?: 'idle' | 'correct' | 'incorrect';
  editable?: boolean;
  onSubmitEditing?: () => void;
}

export function MathInputField({
  value,
  onChangeText,
  placeholder = 'Escribe tu respuesta…',
  label,
  status = 'idle',
  editable = true,
  onSubmitEditing,
}: MathInputFieldProps) {
  const borderClass =
    status === 'correct'
      ? 'border-emerald-500 bg-emerald-500/10'
      : status === 'incorrect'
        ? 'border-rose-500 bg-rose-500/10'
        : 'border-sky-500/60 bg-slate-950';

  return (
    <View className="gap-1.5">
      {label ? <Text className="text-xs font-semibold text-slate-400">{label}</Text> : null}
      <View className={`rounded-xl border px-3.5 py-2.5 ${borderClass}`}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#475569"
          editable={editable}
          showSoftInputOnFocus={false}
          autoCapitalize="none"
          autoCorrect={false}
          onSubmitEditing={onSubmitEditing}
          className="font-mono text-xl font-bold text-slate-100"
        />
      </View>
    </View>
  );
}

export interface MathKeyboardProps {
  onInsert: (token: string) => void;
  onBackspace: () => void;
  onClear: () => void;
  onSubmit: () => void;
  submitLabel?: string;
  allowVariables?: boolean;
  disabled?: boolean;
}

const KEY_ROWS: string[][] = [
  ['7', '8', '9', '/', '^'],
  ['4', '5', '6', '-', '√('],
  ['1', '2', '3', '+', '('],
  ['0', '.', ')', 'C', '⌫'],
];

const VAR_ROW = ['x', 'y', 'w', 'z'];

export function MathKeyboard({
  onInsert,
  onBackspace,
  onClear,
  onSubmit,
  submitLabel = 'Verificar',
  allowVariables = false,
  disabled = false,
}: MathKeyboardProps) {
  const handleKey = (key: string) => {
    if (disabled) return;
    tapHaptic();
    if (key === '⌫') {
      onBackspace();
    } else if (key === 'C') {
      onClear();
    } else {
      onInsert(key);
    }
  };

  return (
    <View className="gap-2 rounded-2xl border border-slate-800 bg-slate-950/90 p-2.5">
      {allowVariables ? (
        <View className="flex-row gap-2">
          {VAR_ROW.map((v) => (
            <Pressable
              key={v}
              disabled={disabled}
              onPress={() => handleKey(v)}
              className="flex-1 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 py-2.5 active:bg-slate-800"
            >
              <Text className="font-mono text-sm font-bold text-sky-300">{v}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {KEY_ROWS.map((row, rowIdx) => (
        <View key={rowIdx} className="flex-row gap-2">
          {row.map((key) => {
            const isAction = key === 'C' || key === '⌫';
            const isOp = ['/', '^', '-', '+', '√(', '(', ')'].includes(key);
            const bgClass = isAction
              ? 'border-rose-500/30 bg-rose-500/10 active:bg-rose-500/20'
              : isOp
                ? 'border-slate-700 bg-slate-800/80 active:bg-slate-700'
                : 'border-slate-800 bg-slate-900 active:bg-slate-800';
            const textClass = isAction
              ? 'text-rose-300'
              : isOp
                ? 'text-sky-300'
                : 'text-slate-100';

            return (
              <Pressable
                key={key}
                disabled={disabled}
                onPress={() => handleKey(key)}
                className={`flex-1 items-center justify-center rounded-xl border py-3 ${bgClass}`}
              >
                <Text className={`font-mono text-base font-bold ${textClass}`}>{key}</Text>
              </Pressable>
            );
          })}
        </View>
      ))}

      <Pressable
        disabled={disabled}
        onPress={() => {
          if (disabled) return;
          tapHaptic();
          onSubmit();
        }}
        className={`mt-1 items-center justify-center rounded-xl py-3.5 ${
          disabled ? 'bg-slate-800' : 'bg-accentDeep active:opacity-90'
        }`}
      >
        <Text className={`text-sm font-bold ${disabled ? 'text-slate-500' : 'text-white'}`}>
          {submitLabel}
        </Text>
      </Pressable>
    </View>
  );
}
