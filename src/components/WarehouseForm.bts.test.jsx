import { test, expect, vi } from 'vitest';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import { btsForm, btsOptionalPaths } from '../test/btsFormFixture';
import { completePptForm } from '../test/pptFormFixture';
import WarehouseForm from './WarehouseForm';
vi.mock('../services/warehouseService', () => ({ warehouseService: { getPresignedUrl: vi.fn() } }));
const input = key => key === 'compliances' ? screen.getByPlaceholderText('Please only mention conversion-related and Fire NOC-related status.')
  : document.querySelector(`[data-field="${key}"]`);
const change = (key, value) => fireEvent.change(input(key), { target: { value } });
const requiredMark = key => input(key).closest('fieldset, .form-field').querySelector('.form-required');
const go = title => fireEvent.click(screen.getByRole('button', { name: `Go to ${title}` }));
const next = () => fireEvent.click(screen.getByRole('button', { name: /^Next$/ }));
async function open(row = btsForm()) {
  const onSubmit = vi.fn().mockResolvedValue({});
  await act(async () => render(<WarehouseForm visible initialData={row ? { ...row, id: 123, WarehouseData: row.warehouseData } : null}
    onSubmit={onSubmit} onCancel={vi.fn()} />));
  return onSubmit;
}
async function save() {
  go('Scout Notes');
  const button = screen.getByRole('button', { name: /(?:Create|Update) Warehouse/ });
  await waitFor(() => expect(button).toBeEnabled());
  await act(async () => fireEvent.click(button));
}

test('a restored new BTS draft submits without building answers but still requires Employee ID', async () => {
  const row = btsForm();
  localStorage.setItem('warehouseForm:draft:v1', JSON.stringify({ version: 3, currentStep: 6,
    values: { ...row, ...row.warehouseData, handoverType: 'Variable', handoverLeadUnit: 'Months', uploadedBy: '' } }));
  const onSubmit = await open(null);
  const button = screen.getByRole('button', { name: 'Create Warehouse' });
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);
  expect(onSubmit).not.toHaveBeenCalled();
  expect(input('uploadedBy').closest('.form-field')).toHaveTextContent('Uploaded by is required');
  change('uploadedBy', 'QA1234');
  await save();
  expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ warehouseType: 'BTS', uploadedBy: 'QA1234',
    land_parcel_size: '2 acres', ratePerSqft: '', compliances: '', clearHeightFt: null,
    handoverType: 'VARIABLE', handoverLeadValue: 9, handoverLeadUnit: 'MONTHS',
    warehouseData: expect.objectContaining({ fireNocAvailable: null, powerKva: null }),
  }));
});

test('the BTS step flow permits blank building, compliance and rate answers while requiring land size', async () => {
  const onSubmit = await open({ ...btsForm(), land_parcel_size: null });
  go('Technical Specs');
  for (const path of btsOptionalPaths) expect(requiredMark(path.split('.').at(-1)), path).not.toBeInTheDocument();
  expect(input('land_parcel_size')).toHaveAttribute('aria-required', 'true');
  next();
  expect(input('land_parcel_size')).toHaveAttribute('aria-invalid', 'true');
  change('land_parcel_size', '2'); next();
  expect(screen.getByRole('button', { name: 'Compliances', exact: true })).toHaveAttribute('aria-current', 'step');
  next();
  expect(screen.getByRole('button', { name: 'Commercials', exact: true })).toHaveAttribute('aria-current', 'step');
  next();
  expect(screen.getByRole('button', { name: 'Media', exact: true })).toHaveAttribute('aria-current', 'step');
  await save();
  expect(onSubmit).toHaveBeenCalledTimes(1);
});

test('a saved BTS cannot switch to PEB with blank specifications and can switch back without stale errors', async () => {
  const onSubmit = await open();
  go('Technical Specs'); change('warehouseType', 'PEB');
  for (const path of btsOptionalPaths) expect(requiredMark(path.split('.').at(-1)), path).toBeInTheDocument();
  next();
  expect(input('clearHeightFt')).toHaveAttribute('aria-invalid', 'true');
  expect(input('land_parcel_size')).not.toHaveAttribute('aria-required', 'true');
  change('warehouseType', 'BTS');
  expect(input('clearHeightFt')).not.toHaveAttribute('aria-invalid', 'true');
  await save();
  expect(onSubmit).toHaveBeenCalledTimes(1);
});

test('BTS keeps handover mandatory and validates optional measurements when entered', async () => {
  const onSubmit = await open({ ...btsForm(), handoverLeadValue: null });
  go('Technical Specs'); change('clearHeightFt', '-1'); next();
  expect(input('clearHeightFt')).toHaveAttribute('aria-invalid', 'true');
  change('clearHeightFt', ''); go('Commercials'); next();
  expect(input('handoverLeadValue')).toHaveAttribute('aria-invalid', 'true');
  expect(requiredMark('handoverLeadValue')).toBeInTheDocument();
  change('handoverLeadValue', '9');
  await save();
  expect(onSubmit).toHaveBeenCalledTimes(1);
});

test('type switches retain existing answers and BTS permits explicit clearing', async () => {
  const onSubmit = await open({ ...completePptForm(), land_parcel_size: '2 acres' });
  go('Technical Specs'); change('warehouseType', 'BTS');
  expect(input('clearHeightFt')).toHaveValue('30');
  change('warehouseType', 'PEB');
  expect(input('clearHeightFt')).toHaveValue('30');
  change('warehouseType', 'BTS'); change('clearHeightFt', ''); change('washroom_count', '');
  go('Compliances'); change('compliances', ''); change('fireNocAvailable', '');
  go('Commercials'); change('ratePerSqft', '');
  await save();
  expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ warehouseType: 'BTS', clearHeightFt: null,
    ratePerSqft: '', compliances: '', washroom_count: 'Female: 0', warehouseData: expect.objectContaining({ fireNocAvailable: null }) }));
});
