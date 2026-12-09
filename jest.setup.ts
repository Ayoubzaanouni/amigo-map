// Mocks globaux pour Jest (modules natifs indisponibles dans Node).
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
