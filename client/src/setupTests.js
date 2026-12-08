import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

// Testing Library дописывает компоненты в общий document.body; после каждого теста его нужно очищать
afterEach(cleanup);
