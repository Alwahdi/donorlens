import type { ModuleCapabilities } from './types';

const modules = new Map<string, ModuleCapabilities<any>>();

export function registerModule<T>(capabilities: ModuleCapabilities<T>) {
  modules.set(capabilities.module, capabilities);
}

export function getModule<T>(name: string): ModuleCapabilities<T> | undefined {
  return modules.get(name);
}

export function getAllModules(): ModuleCapabilities<any>[] {
  return Array.from(modules.values());
}
