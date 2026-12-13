import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { C } from '../ui/theme.ts';

export default function RootLayout() {
  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }} />
    </>
  );
}
