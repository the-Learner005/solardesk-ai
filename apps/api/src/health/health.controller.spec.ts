import { HealthController } from './health.controller.js';

describe('HealthController', () => {
  it('reports that the API is running', () => {
    expect(new HealthController().check()).toEqual({ status: 'ok' });
  });
});
