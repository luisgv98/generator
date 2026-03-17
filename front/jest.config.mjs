export default {
  preset: 'jest-preset-angular',
  testEnvironment: 'jsdom',
  setupFilesAfterEnv: ['<rootDir>/setup-jest.ts'],
  moduleFileExtensions: ['ts', 'html', 'js', 'mjs'],
  transform: {
    '^.+\\.(ts|mjs|html)$': 'jest-preset-angular',
  },
  testMatch: ['**/__tests__/**/*.spec.(ts|js)', '**/?(*.)+(spec).(ts|js)'],
  testPathIgnorePatterns: ['<rootDir>/node_modules/', '<rootDir>/dist/', '<rootDir>/src/test.ts'],
};
