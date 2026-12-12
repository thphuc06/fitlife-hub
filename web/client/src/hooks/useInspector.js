import { useSyncExternalStore } from 'react';
import { inspectorStore } from '../services/inspectorStore.js';

export const useInspector = () => useSyncExternalStore(inspectorStore.subscribe, inspectorStore.getSnapshot);
