import '../global.css';
import React from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DatabaseProvider, useVectorDB } from '../src/db/DatabaseProvider';

function RootNavigator() {
  const { ready, error } = useVectorDB();

  if (error) {
    return (
      <View className="flex-1 items-center justify-center bg-canvas px-6">
        <Text className="text-lg font-bold text-danger">Error de base de datos</Text>
        <Text className="mt-2 text-center text-sm text-slate-300">{error}</Text>
      </View>
    );
  }

  if (!ready) {
    return (
      <View className="flex-1 items-center justify-center bg-canvas px-6">
        <ActivityIndicator size="large" color="#38BDF8" />
        <Text className="mt-4 text-base font-semibold text-slate-100">VectorDaily</Text>
        <Text className="mt-1 text-xs text-slate-400">Cargando base local offline…</Text>
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: '#0B1120' },
        headerTintColor: '#F8FAFC',
        contentStyle: { backgroundColor: '#090D16' },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen
        name="solve"
        options={{
          title: 'Sesión de Práctica',
          presentation: 'modal',
        }}
      />
      <Stack.Screen
        name="exam"
        options={{
          title: 'Examen de Nivel',
          presentation: 'modal',
        }}
      />
      <Stack.Screen
        name="notes/[level]"
        options={{
          title: 'Apuntes del Nivel',
        }}
      />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <DatabaseProvider>
        <StatusBar style="light" />
        <RootNavigator />
      </DatabaseProvider>
    </SafeAreaProvider>
  );
}
