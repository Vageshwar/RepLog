import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { migrate } from '@/db/schema';
import { StoreProvider, useStore } from '@/db/store';

function Navigator() {
  const ready = useStore().profile !== null;
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={ready}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="exercises" options={{ presentation: 'modal' }} />
      </Stack.Protected>
      <Stack.Protected guard={!ready}>
        <Stack.Screen name="welcome" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SQLiteProvider databaseName="replog.db" onInit={migrate}>
      <StoreProvider>
        <StatusBar style="dark" />
        <Navigator />
      </StoreProvider>
    </SQLiteProvider>
  );
}
