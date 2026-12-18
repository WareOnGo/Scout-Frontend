import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
vi.mock('../services/warehouseService', () => ({ warehouseService: { getPresignedUrl: vi.fn() } }));
import WarehouseForm from './WarehouseForm';
import { nextButton, stepButton } from '../test/formNavigation';
import { completePptForm } from '../test/pptFormFixture';
const pptAnswers = { ...completePptForm(), ...completePptForm().warehouseData, handoverType: 'Fixed' };

const key = 'warehouseForm:draft:v1';
const required = { listing_type: 'Rent', warehouseType: 'PEB', address: 'Test locality', city: 'New Delhi', state: 'Delhi',
  contactPerson: 'Test owner', contactNumber: '9999999999', uploadedBy: 'SCOUT', totalSpaceSqft: [10000], ratePerSqft: '25',
  compliances: 'CLU confirmed', landType: 'Warehouse CLU', googleLocation: 'https://www.google.com/maps?q=12.9,77.6' };
const field = name => document.querySelector(`[data-field="${name}"]`);
// A full label scan visits every option in both country lists on every edit.
const labelled = name => {
  const control = document.querySelector(`[aria-label="${name}"]`);
  expect(control).toHaveAccessibleName(name);
  return control;
};
const change = (element, value) => {
  expect(element).toBeEnabled();
  fireEvent.change(element, { target: { value } });
};
function draft(extra = {}, step = 2) {
  localStorage.setItem(key, JSON.stringify({ version: 3, values: { ...pptAnswers, ...required, ...extra }, currentStep: step }));
}
function openDraft(values, step = 'Technical Specs') {
  const steps = { 'Owner Details': 0, 'Location Details': 1, 'Technical Specs': 2 };
  draft(values, steps[step]);
  const onSubmit = vi.fn().mockResolvedValue({});
  render(<WarehouseForm visible onSubmit={onSubmit} onCancel={vi.fn()} />);
  expect(stepButton(step)).toHaveAttribute('aria-current', 'step');
  return onSubmit;
}

// Drive the autosave debounce and the guard on entering the final step.
const controlTimers = () => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
const advance = ms => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
async function submit(onSubmit) {
  const notes = stepButton('Go to Scout Notes');
  expect(notes).toBeEnabled();
  if (!vi.isFakeTimers()) controlTimers();
  await act(async () => { fireEvent.click(notes); });
  const button = screen.getByRole('button', { name: /(?:Create|Update) Warehouse/ });
  expect(button).toBeDisabled();
  await advance(499);
  expect(button).toBeDisabled();
  await advance(1);
  expect(button).toBeEnabled();
  await act(async () => { fireEvent.click(button); });
  expect(onSubmit).toHaveBeenCalledOnce();
  return onSubmit.mock.calls[0][0];
}
afterEach(() => { vi.useRealTimers(); });

// These cases mount the whole form twice. Allow for jsdom rendering under
// coverage without extending the application's autosave or submit timers.
const remount = { timeout: 15_000 };

describe('Scout structured form', () => {
  it('cleans pasted phone formatting and submits both numbers after restoring the draft', remount, async () => {
    const user = userEvent.setup();
    draft({ contactNumber: '', alt_phone_number: '' }, 0);
    const onSubmit = vi.fn().mockResolvedValue({});
    const view = render(<WarehouseForm visible onSubmit={onSubmit} onCancel={vi.fn()} />);
    await user.click(field('contactNumber'));
    await user.paste('\u200e99800\u200b88303\u200f');
    expect(field('contactNumber')).toHaveValue('9980088303');
    await user.click(field('alt_phone_number'));
    await user.paste('\u2066+44\u00a020\u202f7946\u202f0123\u2069');
    expect(labelled('Alternate Phone Number country code')).toHaveValue('GB');
    expect(field('alt_phone_number')).toHaveValue('2079460123');
    await waitFor(() => expect(JSON.parse(localStorage.getItem(key)).values.alt_phone_number.national).toBe('2079460123'));
    view.unmount();
    render(<WarehouseForm visible onSubmit={onSubmit} onCancel={vi.fn()} />);
    expect(field('contactNumber')).toHaveValue('9980088303');
    expect(field('alt_phone_number')).toHaveValue('2079460123');
    const payload = await submit(onSubmit);
    expect(payload).toMatchObject({ contactNumber: '+919980088303', alt_phone_number: '+442079460123' });
  });

  it('shows character feedback before navigation only for the new measurement inputs', async () => {
    draft();
    await act(async () => { render(<WarehouseForm visible onSubmit={vi.fn()} onCancel={vi.fn()} />); });
    change(field('clearHeightFt'), '50x');
    expect(field('clearHeightFt')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('Use digits and at most one decimal point');
    change(field('clearHeightFt'), '50.5');
    change(labelled('Male washrooms'), 'x');
    expect(field('clearHeightFt')).toHaveAttribute('aria-invalid', 'false');
    expect(labelled('Male washrooms')).toHaveAttribute('aria-invalid', 'false');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  // Explicit examples from the form contract. Changing the app's field list or
  // reordering its units must not silently change the inputs or expected payload.
  it('submits the selected country codes and preserves the scout employee ID', async () => {
    const onSubmit = openDraft({}, 'Owner Details');
    change(labelled('Contact Number country code'), 'GB');
    change(field('contactNumber'), '02079460123');
    change(labelled('Alternate Phone Number country code'), 'US');
    change(field('alt_phone_number'), '2025550123');
    expect(await submit(onSubmit)).toMatchObject({
      contactNumber: '+442079460123', alt_phone_number: '+12025550123', uploadedBy: 'SCOUT',
    });
  });

  it('keeps historic transport text while editing highway distance and approach width', async () => {
    const onSubmit = openDraft({ nearest_transport: 'Legacy bus station' }, 'Location Details');
    expect(screen.queryByText('Nearest Bus Transport')).toBeNull();
    change(field('distance_from_highway'), '350');
    change(labelled('Distance from Highway unit'), 'metres');
    change(field('approachRoadWidth'), '12.5');
    change(labelled('Approach Road Width unit'), 'metres');
    expect(await submit(onSubmit)).toMatchObject({
      distance_from_highway: '350 metres', nearest_transport: 'Legacy bus station',
      warehouseData: { approachRoadWidth: '12.5 metres' },
    });
  });

  it.each([
    {
      group: 'parcel, built-up and zero carpet areas',
      inputs: [['Land Parcel Size', '8000', 'sq ft'], ['Built-up Area', '6200'], ['Carpet Area', '0']],
      expected: { land_parcel_size: '8000 sq ft', builtup_area: '6200 sq ft', carpet_area: '0 sq ft' },
    },
    {
      group: 'clear, centre and zero plinth heights',
      inputs: [['Clear Height', '9.5', 'metres'], ['Centre Height', '11', 'metres'], ['Plinth Height', '0', 'metres']],
      expected: { clearHeightFt: '9.5 metres', centreHeight: '11 metres', plinthHeightFt: '0 metres' },
    },
    {
      group: 'gate width and dock apron length',
      inputs: [['Compound Gate Width', '13', 'metres'], ['Dock Apron Length', '20', 'metres']],
      expected: { gateSizeFt: '13 metres', dockApronLengthFt: '20 metres' },
    },
    {
      group: 'floor load, lighting and power',
      inputs: [['Floor Strength', '6.5'], ['Lighting', '250'], ['Power', '50.5', 'HP']],
      expected: { floorStrengthPerSqm: '6.5 tonnes/sq m', lightingDetails: '250 lux', warehouseData: { powerKva: '50.5 HP' } },
    },
  ])('saves $group with the entered magnitudes and units', async ({ inputs, expected }) => {
    const onSubmit = openDraft({ powerKva: '100 kVA' });
    for (const [label, magnitude, unit] of inputs) {
      change(labelled(`${label} value`), magnitude);
      if (unit) change(labelled(`${label} unit`), unit);
    }
    const payload = await submit(onSubmit);
    expect(payload).toMatchObject(expected);
    expect(JSON.stringify(payload)).not.toContain('"kind"');
  });

  it('saves warehouse length, width and height in order with a single unit', async () => {
    const onSubmit = openDraft();
    change(labelled('Dimensions length'), '50.5');
    change(labelled('Dimensions width'), '20');
    change(labelled('Dimensions height'), '10');
    change(labelled('Dimensions unit'), 'metres');
    expect((await submit(onSubmit)).warehouseData.dimensions).toBe('50.5 x 20 x 10 metres');
  });

  it('saves the two dock dimensions and selected dock options without changing setback', async () => {
    const onSubmit = openDraft({ setbackArea: '5m on all sides' });
    change(labelled('Dock Dimension width'), '3.5');
    change(labelled('Dock Dimension height'), '4');
    change(labelled('Dock Dimension unit'), 'metres');
    change(field('canopyType'), 'Running');
    change(field('dockPlatformType'), 'Inward');
    expect(await submit(onSubmit)).toMatchObject({
      dockDimension: '3.5 x 4 metres', canopyType: 'Running', dockPlatformType: 'Inward', setbackArea: '5m on all sides',
    });
  });

  it('saves both ventilation choices, the replacement floor and an explicit zero washroom count', async () => {
    const onSubmit = openDraft({ ventilationType: '', flooringType: 'Tiles', washroom_count: '' });
    change(labelled('Male washrooms'), '0');
    change(labelled('Female washrooms'), '3');
    change(field('flooringType'), 'VDF');
    fireEvent.click(labelled('Ventilation Type options'));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Ridge' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Turbo' }));
    expect(await submit(onSubmit)).toMatchObject({
      washroom_count: 'Male: 0; Female: 3', ventilationType: 'Ridge, Turbo', flooringType: 'VDF',
    });
    expect(localStorage.getItem(key)).toBeNull();
  });

  it('restores a checked power draft and submits the existing Power string field', remount, async () => {
    controlTimers();
    draft({ powerKva: '125 HP' });
    const onSubmit = vi.fn().mockResolvedValue({});
    const view = render(<WarehouseForm visible onSubmit={onSubmit} onCancel={vi.fn()} />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'As per requirement' }));
    await advance(400);
    view.unmount();
    render(<WarehouseForm visible onSubmit={onSubmit} onCancel={vi.fn()} />);
    expect(screen.getByRole('checkbox', { name: 'As per requirement' })).toBeChecked();
    expect(field('powerKva')).toBeDisabled();
    expect(field('powerKva')).toHaveValue('125');
    expect(labelled('Power unit')).toBeDisabled();
    expect(labelled('Power unit')).toHaveValue('HP');
    const payload = await submit(onSubmit);
    expect(payload.warehouseData.powerKva).toBe('As per requirement');
    expect(JSON.stringify(payload)).not.toContain('asPerRequirement');
  });

  it('restores an unconfirmed floor-load draft and submits it through the existing field', remount, async () => {
    controlTimers();
    draft({ floorStrengthPerSqm: '5 tonnes/sq m' });
    const onSubmit = vi.fn().mockResolvedValue({});
    const view = render(<WarehouseForm visible onSubmit={onSubmit} onCancel={vi.fn()} />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'To be confirmed' }));
    await advance(400);
    view.unmount();
    render(<WarehouseForm visible onSubmit={onSubmit} onCancel={vi.fn()} />);
    expect(screen.getByRole('checkbox', { name: 'To be confirmed' })).toBeChecked();
    expect(field('floorStrengthPerSqm')).toBeDisabled();
    expect(field('floorStrengthPerSqm')).toHaveValue('5');
    const payload = await submit(onSubmit);
    expect(payload.floorStrengthPerSqm).toBe('To be confirmed');
    expect(JSON.stringify(payload)).not.toContain('toBeConfirmed');
  });

  it('blocks new submissions missing land/location and invalid partial dimensions', async () => {
    draft({ landType: '', googleLocation: '' }, 1);
    await act(async () => { render(<WarehouseForm visible onSubmit={vi.fn()} onCancel={vi.fn()} />); });
    fireEvent.click(nextButton());
    expect(screen.getByText('Land Type is required')).toBeInTheDocument();
    expect(screen.getByText('Google Location URL is required')).toBeInTheDocument();
    change(field('landType'), 'Agricultural CLU');
    change(field('googleLocation'), required.googleLocation);
    fireEvent.click(nextButton());
    change(field('dimensions'), '100');
    fireEvent.click(nextButton());
    expect(screen.getByText('Complete every dimension or clear them all.')).toBeInTheDocument();
  });

  it('preserves legacy edits without requiring previously missing location/land fields', async () => {
    const onSubmit = vi.fn().mockResolvedValue({});
    render(<WarehouseForm visible onSubmit={onSubmit} onCancel={vi.fn()} initialData={{ ...required,
      googleLocation: '', warehouseData: { landType: '', approachRoadWidth: '40-50 ft' },
      clearHeightFt: '30–40 ft', lightingDetails: 'LED', washroom_count: '5', ventilationType: 'Custom vents',
      builtup_area: '50000', carpet_area: '120 sqm', land_parcel_size: '400 m²', canopyType: 'Old canopy', uploadedBy: 'Existing scout' }} />);
    const payload = await submit(onSubmit);
    expect(payload).toMatchObject({ clearHeightFt: '30–40 ft', lightingDetails: 'LED', washroom_count: '5',
      ventilationType: 'Custom vents', builtup_area: '50000', carpet_area: '120 sqm', land_parcel_size: '400 m²', canopyType: 'Old canopy', uploadedBy: 'Existing scout',
      googleLocation: null, warehouseData: { landType: null, approachRoadWidth: '40-50 ft' } });
  });

  it('migrates a saved draft, retains uploads and restores edited split values after reload', remount, async () => {
    controlTimers();
    draft({ media: { images: ['https://example.test/photo.jpg'], videos: [], docs: [] }, clearHeightFt: '30 ft' });
    const oldDraft = JSON.parse(localStorage.getItem(key));
    localStorage.setItem(key, JSON.stringify({ ...oldDraft, version: 1 }));
    const view = render(<WarehouseForm visible onSubmit={vi.fn()} onCancel={vi.fn()} />);
    change(field('clearHeightFt'), '12.5');
    change(labelled('Clear Height unit'), 'metres');
    await advance(400);
    const saved = JSON.parse(localStorage.getItem(key));
    expect(saved.version).toBe(3);
    expect(saved.values.clearHeightFt).toMatchObject({ parts: ['12.5'], unit: 'metres', edited: true });
    expect(saved.values.media.images).toEqual(['https://example.test/photo.jpg']);
    view.unmount();
    await act(async () => { render(<WarehouseForm visible onSubmit={vi.fn()} onCancel={vi.fn()} />); });
    expect(field('clearHeightFt').value).toBe('12.5');
    expect(labelled('Clear Height unit').value).toBe('metres');
  });

  it('submits a short Maps link without checking its pin or showing a retry control', async () => {
    const googleLocation = 'https://maps.app.goo.gl/ttMpsPTNwLcrdHas5';
    draft({ googleLocation }, 1);
    const onSubmit = vi.fn().mockResolvedValue({});
    render(<WarehouseForm visible onSubmit={onSubmit} onCancel={vi.fn()} />);
    fireEvent.click(nextButton());
    const payload = await submit(onSubmit);
    expect(payload.googleLocation).toBe(googleLocation);
    expect(screen.queryByRole('button', { name: 'Retry location check' })).toBeNull();
    expect(screen.queryByText('Location verified')).toBeNull();
  });

  it('pastes international numbers into the matching country without changing Employee ID', async () => {
    const user = userEvent.setup();
    draft({ contactNumber: '', uploadedBy: 'SCOUT42' }, 0);
    render(<WarehouseForm visible onSubmit={vi.fn()} onCancel={vi.fn()} />);
    await user.click(labelled('Contact Number'));
    await user.paste('+44 20 7946 0123');
    expect(labelled('Contact Number country code').value).toBe('GB');
    expect(field('contactNumber').value).toBe('2079460123');
    expect(field('uploadedBy')).toHaveValue('SCOUT42');
  });
});
