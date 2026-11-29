import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';

// Each test starts with nothing kept in the browser, such as an unsaved Add draft.
afterEach(() => { try { localStorage.clear(); } catch { /* not a browser test */ } });
