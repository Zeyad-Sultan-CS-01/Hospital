import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import Table from './Table.jsx';

const columns = [
  { key: 'name', header: 'الاسم' },
  { key: 'status', header: 'الحالة', align: 'end' },
];

describe('Table', () => {
  it('renders column headers and row cells', () => {
    render(
      <Table
        columns={columns}
        rows={[{ id: 1, name: 'علي', status: 'منتظر' }]}
        getRowKey={(row) => row.id}
      />,
    );

    expect(screen.getByRole('columnheader', { name: 'الاسم' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'علي' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'منتظر' })).toBeInTheDocument();
  });

  it('applies logical alignment via data-align', () => {
    render(<Table columns={columns} rows={[{ id: 1, name: 'a', status: 'b' }]} />);
    expect(screen.getByRole('columnheader', { name: 'الحالة' })).toHaveAttribute(
      'data-align',
      'end',
    );
  });

  it('renders the empty message when there are no rows', () => {
    render(<Table columns={columns} rows={[]} emptyMessage="لا توجد مواعيد." />);
    expect(screen.getByRole('cell', { name: 'لا توجد مواعيد.' })).toBeInTheDocument();
  });

  it('renders a screen-reader caption', () => {
    render(<Table columns={columns} rows={[]} caption="جدول المواعيد" />);
    expect(screen.getByText('جدول المواعيد')).toBeInTheDocument();
  });
});
