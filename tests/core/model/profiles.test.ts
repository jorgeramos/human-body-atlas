import { describe, expect, it } from 'vitest';
import {
  availabilityErrors,
  availabilityLabel,
  availableFor,
  BODY_PROFILES,
  DEFAULT_PROFILE,
  GLOBAL,
  isAvailable,
  onlyFor,
} from '../../../src/core/model/profiles';

describe('body profiles & availability', () => {
  it('has male and female profiles and a default', () => {
    expect(BODY_PROFILES.map((p) => p.id)).toEqual(['male', 'female']);
    expect(BODY_PROFILES.some((p) => p.id === DEFAULT_PROFILE)).toBe(true);
  });

  it('isAvailable: missing/global everywhere, profile-limited only on listed', () => {
    expect(isAvailable({}, 'male')).toBe(true);
    expect(isAvailable({ availability: GLOBAL }, 'female')).toBe(true);
    expect(isAvailable({ availability: onlyFor('female') }, 'female')).toBe(true);
    expect(isAvailable({ availability: onlyFor('female') }, 'male')).toBe(false);
  });

  it('availableFor filters a list', () => {
    const items = [{ id: 'a' }, { id: 'b', availability: onlyFor('female') }];
    expect(availableFor(items, 'male').map((i) => i.id)).toEqual(['a']);
    expect(availableFor(items, 'female')).toHaveLength(2);
  });

  it('labels availability', () => {
    expect(availabilityLabel(undefined)).toBe('All bodies');
    expect(availabilityLabel(GLOBAL)).toBe('All bodies');
    expect(availabilityLabel(onlyFor('female'))).toBe('Female only');
    expect(availabilityLabel(onlyFor('male', 'x'))).toBe('Male & x only');
  });

  it('validates availability declarations', () => {
    expect(availabilityErrors(undefined, 'w')).toEqual([]);
    expect(availabilityErrors(GLOBAL, 'w')).toEqual([]);
    expect(availabilityErrors(onlyFor('female'), 'w')).toEqual([]);
    expect(availabilityErrors({ scope: 'profiles', profiles: [] }, 'w')).toEqual(['w: profile-limited availability must list at least one profile']);
    expect(availabilityErrors(onlyFor('alien', 'male', 'male'), 'w')).toEqual(['w: unknown body profile "alien"', 'w: duplicate profiles']);
    expect(availabilityErrors(onlyFor('x'), 'w', ['x'])).toEqual([]);
  });
});
