import AsyncStorage from '@react-native-async-storage/async-storage';
import { parseSave, type SaveData } from '../game/saveData.ts';

const KEY = 'bungeoppang.save';

export async function loadSave(): Promise<SaveData | null> {
  try {
    return parseSave(await AsyncStorage.getItem(KEY));
  } catch {
    return null;
  }
}

export async function writeSave(save: SaveData): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    // 저장 실패해도 게임은 계속 진행 (다음 정산 때 다시 저장됨)
  }
}
