import { screen } from '@testing-library/react';
import { expect } from 'vitest';

// All steps stay mounted. Find the actual navigation buttons without computing
// accessible names and styles for every unrelated button on every interaction.
export function stepButton(name) {
  const button = document.querySelector(`button[aria-label="${name}"]`);
  expect(button).toHaveAccessibleName(name);
  return button;
}

export function nextButton() {
  return screen.getByText('Next', { selector: 'button' });
}
